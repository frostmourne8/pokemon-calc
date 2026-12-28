import { batch } from '@preact/signals';
import type { JSX } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { gameWithoutIt } from '../../shared/games';
import { pokemonTypes } from '../../shared/pokemon';
import type { SuggestedLine, Suggestion, SuggestOptions, Taken } from '../pokedex/teammates';
import { suggestTeammates } from '../pokedex/teammates';
import type { TeamMember } from '../state/picks';
import {
  addToTeam,
  coverageSquare,
  givenName,
  MAX_TEAM,
  pickPokemon,
  pickToPokemon,
  previewedMember,
  suggestExtras,
  team,
} from '../state/picks';
import { alreadyCovered, kindOf, pairingName } from '../suggestion-text';
import { HardToGetMarks } from './HardToGet';
import type { Family, FamilyMember } from './PokemonFamilies';
import { PokemonFamilies } from './PokemonFamilies';
import type { Loser } from './SuggestionDetails';
import { SuggestionDetails } from './SuggestionDetails';
import { SuggestionCounts } from './SuggestionCounts';
import styles from './Suggestions.module.css';

interface SuggestedTeammatesProps {
  readonly options: SuggestOptions;
  /** Changes when the members in `options` do. */
  readonly teamKey: string;
}

/** Real Pokémon that would cover the most of what the team doesn't, with the attacks to do it. */
export function SuggestedTeammates({ options, teamKey }: SuggestedTeammatesProps): JSX.Element {
  const [added, setAdded] = useState<string | null>(null);
  const { cutoffs, game, goal, required } = options;
  const useExtras = suggestExtras.value;
  const { gapCount, canCover, lines } = useMemo(
    () => suggestTeammates(options, useExtras),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- teamKey stands for members
    [teamKey, cutoffs, game, goal, required, useExtras],
  );
  useEffect(
    () => () => {
      previewedMember.value = null;
    },
    [],
  );
  const full = team.value.length >= MAX_TEAM;
  const everyone = lines.flatMap(({ members }) => members);
  const fadedReasons = [
    ...(everyone.some(({ adds }) => !adds) ? ['add nothing'] : []),
    ...(everyone.some(({ coversRequired }) => !coversRequired) ? ["don't cover the chosen square"] : []),
  ];
  const kind = kindOf(goal);

  function introText(): string {
    if (full) return 'Your team is full. Remove someone to add one of these, or see the suggested attacks.';
    const attacks = useExtras ? 'the best four attack types it can learn' : 'only its own types';
    return `Each number is how many more ${kind}type combinations it would cover, using ${attacks}. Choose one to add it.`;
  }

  /** Why there is nobody to suggest. */
  function emptyText(): string {
    const limit = useExtras ? 'at this cutoff' : 'with only its own types';
    if (gapCount === 0) return alreadyCovered(goal);
    if (!required) return `No Pokémon adds any ${kind}coverage ${limit}.`;
    return canCover
      ? `No Pokémon that covers ${pairingName(required)} adds any ${kind}coverage.`
      : `No Pokémon covers ${pairingName(required)} ${limit}.`;
  }

  function toMember(suggestion: Suggestion, best: Suggestion): FamilyMember {
    const { entry, types, attacks, filled, common, coversRequired, adds } = suggestion;
    const caveat =
      required && !coversRequired ? `, but doesn't cover ${pairingName(required)}` : '';
    const member: TeamMember = {
      ...pickPokemon(entry),
      attacks: attacks.map(({ name }) => name),
      name: entry.name,
    };
    return {
      id: entry.id,
      name: entry.name,
      types,
      stage: entry.stage,
      label: `Add ${entry.name}, covers ${filled} more, ${common} common${caveat}${entry.hardToGet.map(({ text }) => `, ${text.charAt(0).toLowerCase()}${text.slice(1)}`).join('')}`,
      note: <SuggestionCounts fill={suggestion} goal={goal} />,
      marks: <HardToGetMarks reasons={entry.hardToGet} />,
      disabled: full,
      ...(suggestion === best ? { look: 'best' as const } : {}),
      ...(coversRequired && adds ? {} : { look: 'dimmed' as const }),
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
      <p>
        {introText()}
        {fadedReasons.length > 0 && ` Faded ones ${fadedReasons.join(' or ')}.`}
      </p>
      <p role="status" class={styles.status}>
        {added !== null && `Added ${added} to your team.`}
      </p>
      {lines.length === 0 ? (
        <p>{emptyText()}</p>
      ) : (
        <PokemonFamilies
          key={`${gameWithoutIt(game)} ${goal} ${useExtras} ${required ? pairingName(required) : ''}`}
          label="Suggested teammates"
          families={lines.map(toFamily)}
        />
      )}
    </>
  );
}
