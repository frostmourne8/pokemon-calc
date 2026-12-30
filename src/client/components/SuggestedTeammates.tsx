import { batch } from '@preact/signals';
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { gameWithoutIt } from '../../shared/games';
import { pokemonTypes } from '../../shared/pokemon';
import { startersOf } from '../pokedex/starters';
import type { SuggestedLine, Suggestion, SuggestOptions, Taken } from '../pokedex/teammates';
import { isCaught, suggester, suggestTeammates } from '../pokedex/teammates';
import { caughtHere } from '../state/caught';
import type { TeamMember } from '../state/picks';
import {
  addToTeam,
  coverageSquare,
  givenName,
  MAX_TEAM,
  previewedMember,
  suggestCaught,
  suggestExtras,
  team,
} from '../state/picks';
import { gameAttacks, pickToPokemon, suggestedAttacks } from '../state/pick-attacks';
import { kindOf, noGaps, pairingName } from '../suggestion-text';
import { HardToGetMarks } from './HardToGet';
import type { Family, FamilyMember } from './PokemonFamilies';
import { PokemonFamilies } from './PokemonFamilies';
import { ListHeading } from './ListHeading';
import { Starters } from './Starters';
import type { Loser } from './SuggestionDetails';
import { SuggestionDetails } from './SuggestionDetails';
import { SuggestionCounts } from './SuggestionCounts';

interface SuggestedTeammatesProps {
  readonly options: SuggestOptions;
  /** Changes when the members in `options` do. */
  readonly teamKey: string;
}

/** Real Pokémon that would cover the most of what the team doesn't, with the best attacks for that they can have. */
export function SuggestedTeammates({ options, teamKey }: SuggestedTeammatesProps): JSX.Element {
  const [added, setAdded] = useState<string | null>(null);
  const { cutoffs, game, goal, maxLevel, required } = options;
  const useExtras = suggestExtras.value;
  const caught = suggestCaught.value ? caughtHere.value : null;
  const limits = { caught, maxLevel };
  const attacks = gameAttacks.value;
  const source = suggestedAttacks(useExtras);
  const { gapCount, canCover, lines } = useMemo(
    () => suggestTeammates(options, source, limits),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- teamKey stands for members
    [teamKey, cutoffs, game, goal, required, useExtras, caught, maxLevel, attacks],
  );
  const empty = team.value.length === 0;
  const starters = useMemo(
    () =>
      empty
        ? {
            sets: startersOf(game),
            // The chosen square is a filter, which these are left out of.
            suggest: suggester({ ...options, required: undefined }, source),
          }
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nobody is on the team
    [empty, cutoffs, game, goal, useExtras, maxLevel, attacks],
  );
  useEffect(
    () => () => {
      previewedMember.value = null;
    },
    [],
  );
  const full = team.value.length >= MAX_TEAM;
  const kind = kindOf(goal);

  /** Why there is nobody to suggest. */
  function emptyText(): ComponentChildren {
    if (caught?.size === 0) {
      return (
        <>
          {`You haven't checked off any Pokémon in ${game.name}. Do that on the `}
          <a href="/caught">Caught</a> tab.
        </>
      );
    }
    const byLevel = maxLevel === null ? '' : ` ${caught ? 'and' : 'you'} can have by level ${maxLevel}`;
    const nobody = `No Pokémon${caught ? " you've caught" : ''}${byLevel}`;
    const limit = useExtras ? 'at this cutoff' : 'without extra attacks';
    if (gapCount === 0) return noGaps(options);
    if (!required) return `${nobody} adds any ${kind}coverage ${limit}.`;
    return canCover
      ? `${nobody} that covers ${pairingName(required)} adds any ${kind}coverage.`
      : `${nobody} covers ${pairingName(required)} ${limit}.`;
  }

  function toMember(suggestion: Suggestion, best?: Suggestion): FamilyMember {
    const { entry, pick, types, filled, common, coversRequired, adds, available } = suggestion;
    const { level } = entry;
    const caveat =
      required && !coversRequired ? `, but doesn't cover ${pairingName(required)}` : '';
    const member: TeamMember = { ...pick, name: entry.name };
    return {
      id: entry.id,
      name: entry.name,
      types,
      stage: entry.stage,
      label: `Add ${entry.name}, covers ${filled} more, ${common} common${caveat}${level === null ? '' : `, from level ${level}`}${isCaught(entry, limits) ? '' : ', not caught'}${entry.hardToGet.map(({ text }) => `, ${text.charAt(0).toLowerCase()}${text.slice(1)}`).join('')}`,
      note: <SuggestionCounts fill={suggestion} goal={goal} />,
      corner: level === null ? undefined : `Lv. ${level}`,
      marks: <HardToGetMarks reasons={entry.hardToGet} />,
      disabled: full,
      ...(suggestion === best ? { look: 'best' as const } : {}),
      ...(coversRequired && adds && available ? {} : { look: 'dimmed' as const }),
      onChoose: () => {
        batch(() => {
          previewedMember.value = null;
          // The square has served its purpose, so go back to showing everyone.
          coverageSquare.value = null;
          addToTeam(member);
        });
        setAdded(entry.name);
      },
      onPreview: (active) => {
        previewedMember.value = active ? member : null;
      },
    };
  }

  /** You can always have these, so they never fade, whatever the list is narrowed to. */
  function toStarter(suggestion: Suggestion): FamilyMember {
    return toMember({ ...suggestion, adds: true, available: true });
  }

  function toLoser({ index, count }: Taken): readonly Loser[] {
    const member = team.value[index];
    const pokemon = member && pickToPokemon(member);
    if (!pokemon) return [];
    const name = givenName(member) ?? `Pokémon ${index + 1}`;
    return [{ index, name, types: pokemonTypes(pokemon), species: member.species, count }];
  }

  function toFamily({ members, best, newCommons, covers, taken }: SuggestedLine): Family {
    return {
      key: String(best.entry.family),
      members: members.map((member) => toMember(member, best)),
      details: (
        <SuggestionDetails
          name={best.entry.name}
          extras={best.attacks.filter((attack) => !best.types.includes(attack))}
          newCommons={newCommons}
          covers={covers}
          losers={taken.flatMap(toLoser)}
        />
      ),
    };
  }

  return (
    <>
      {starters && <Starters sets={starters.sets} toMember={(entry) => toStarter(starters.suggest(entry))} />}
      <ListHeading required={required} status={added !== null && `Added ${added}.`} />
      {full && <p>Your team is full. Remove someone to add one of these, or see the suggested attacks.</p>}
      {lines.length === 0 ? (
        <p>{emptyText()}</p>
      ) : (
        <PokemonFamilies
          key={`${gameWithoutIt(game)} ${goal} ${useExtras} ${caught !== null} ${maxLevel ?? ''} ${required ? pairingName(required) : ''}`}
          label="Suggested teammates"
          families={lines.map(toFamily)}
        />
      )}
    </>
  );
}
