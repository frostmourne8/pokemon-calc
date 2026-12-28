import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import type { Cutoffs } from '../../shared/matchups';
import type { Pokemon } from '../../shared/pokemon';
import type { GapFill } from '../../shared/suggestions';
import { gapFinder } from '../../shared/suggestions';
import { pairingCoverage } from '../../shared/team';
import type { Generation, Type, TypeName } from '../../shared/types';
import { chartFor } from '../../shared/types';
import type { DexEntry } from '../pokedex/pokedex';
import { inFamilies, pokedexFor } from '../pokedex/pokedex';
import { addToTeam, cutoffs, generation, MAX_TEAM, pickPokemon, pickToPokemon, team } from '../state/picks';
import type { Family } from './PokemonFamilies';
import { PokemonFamilies } from './PokemonFamilies';
import { Section } from './Results';
import styles from './SuggestedTeammates.module.css';
import { TypeList } from './TypeList';

const MAX_FAMILIES = 30;

interface Suggestion extends GapFill {
  readonly entry: DexEntry;
}

interface RankedFamily {
  readonly members: readonly Suggestion[];
  readonly best: Suggestion;
}

interface Suggestions {
  readonly gapCount: number;
  readonly families: readonly RankedFamily[];
}

/** The one that fills most gaps; of equals, the most evolved. */
function bestOf(members: readonly Suggestion[]): Suggestion | undefined {
  return [...members].sort((a, b) => b.filled - a.filled || b.entry.stage - a.entry.stage)[0];
}

function suggest(members: readonly Pokemon[], limits: Cutoffs, games: Generation): Suggestions {
  const chart = chartFor(games);
  const gaps = pairingCoverage(members, limits, chart)
    .filter(({ memberIndexes }) => memberIndexes.length === 0)
    .map(({ pairing }) => pairing);
  const fillGaps = gapFinder(gaps, limits);
  const toTypes = (names: readonly TypeName[]): readonly Type[] =>
    names.flatMap((name) => chart.find(name) ?? []);
  const families = inFamilies(pokedexFor(games))
    .flatMap((entries) => {
      const suggestions = entries.map((entry) => ({
        entry,
        ...fillGaps(toTypes(entry.types), toTypes(entry.learnable)),
      }));
      const best = bestOf(suggestions);
      return best && best.filled > 0 ? [{ members: suggestions, best }] : [];
    })
    .sort((a, b) => b.best.filled - a.best.filled)
    .slice(0, MAX_FAMILIES);
  return { gapCount: gaps.length, families };
}

function toFamily({ members, best }: RankedFamily): Family {
  return {
    members: members.map((member) => ({
      entry: member.entry,
      label: `Add ${member.entry.name}, covers ${member.filled} more`,
      note: `+${member.filled}`,
      ...(member === best ? { look: 'best' as const } : {}),
    })),
    details: (
      <div class={styles.attacks}>
        <span>{`${best.entry.name} with`}</span>
        <TypeList label={`Attacks for ${best.entry.name}`} types={best.attacks} />
      </div>
    ),
  };
}

/** Real Pokémon that would cover the most of what the team doesn't, with the attacks to do it. */
export function SuggestedTeammates(): JSX.Element {
  const [added, setAdded] = useState<string | null>(null);
  const members = team.value.flatMap((member) => pickToPokemon(member) ?? []);
  const games = generation.value;
  const limits = cutoffs.value;
  // Renaming someone makes a new team too, but changes nothing here.
  const teamKey = JSON.stringify(
    members.map(({ type1, type2, attacks }) =>
      [type1, type2, ...attacks].map((type) => type?.name ?? ''),
    ),
  );
  const { gapCount, families } = useMemo(
    () => suggest(members, limits, games),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- teamKey stands for members
    [teamKey, limits, games],
  );
  const full = team.value.length >= MAX_TEAM;

  function add(chosen: DexEntry): void {
    const suggestion = families
      .flatMap((family) => family.members)
      .find(({ entry }) => entry.id === chosen.id);
    if (!suggestion) return;
    addToTeam({
      ...pickPokemon(chosen),
      attacks: suggestion.attacks.map(({ name }) => name),
      name: chosen.name,
    });
    setAdded(chosen.name);
  }

  return (
    <Section title="Suggested teammates">
      <p>
        {full
          ? 'Your team is full. Remove someone to add one of these.'
          : 'Each number is how many more type combinations it would cover, using the best four attack types it can learn. Choose one to add it.'}
      </p>
      <p role="status" class={styles.status}>
        {added !== null && `Added ${added} to your team.`}
      </p>
      {families.length === 0 ? (
        <p>
          {gapCount === 0
            ? 'Your team already covers everything.'
            : 'No Pokémon covers any more at this cutoff.'}
        </p>
      ) : (
        <PokemonFamilies
          key={games}
          label="Suggested teammates"
          families={families.map(toFamily)}
          disabled={full}
          onChoose={add}
        />
      )}
    </Section>
  );
}
