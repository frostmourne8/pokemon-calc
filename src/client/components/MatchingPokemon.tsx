import type { JSX } from 'preact';
import type { DexEntry } from '../pokedex/pokedex';
import { inFamilies, pokedexFor, withTypes } from '../pokedex/pokedex';
import type { Pick } from '../state/picks';
import { currentPick, generation } from '../state/picks';
import { PokemonFamilies } from './PokemonFamilies';
import { Section } from './Results';

interface MatchingPokemonProps {
  readonly pick: Pick;
  readonly onChoose: (entry: DexEntry) => void;
}

/** Real Pokémon with exactly the types of the pick, each with the rest of its family. */
export function MatchingPokemon({ pick, onChoose }: MatchingPokemonProps): JSX.Element {
  const { type1, type2, species } = currentPick(pick).pick;
  const types = [type1, type2].filter((type) => type !== null);
  const entries = pokedexFor(generation.value);
  const matching = new Set(withTypes(entries, types));
  const families = inFamilies(entries)
    .filter((members) => members.some((entry) => matching.has(entry)))
    .map((members) => ({
      members: members.map((entry) => ({
        entry,
        label: `Choose ${entry.name}`,
        chosen: entry.id === species,
        ...(matching.has(entry) ? {} : { look: 'dimmed' as const }),
      })),
    }));
  return (
    <Section title="Pokémon with these types">
      {families.length === 0 ? (
        <p>{`No Pokémon in Gen ${generation.value} has exactly these types.`}</p>
      ) : (
        <>
          <p>{`${matching.size} in Gen ${generation.value}, shown with their evolutions. Faded ones have other types.`}</p>
          <PokemonFamilies
            key={`${generation.value} ${types.join('/')}`}
            label="Pokémon with these types"
            families={families}
            onChoose={onChoose}
          />
        </>
      )}
    </Section>
  );
}
