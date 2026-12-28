import type { JSX } from 'preact';
import { gameWithoutIt } from '../../shared/games';
import type { DexEntry } from '../pokedex/pokedex';
import { inFamilies, pokedexFor, withTypes } from '../pokedex/pokedex';
import type { Pick } from '../state/picks';
import { currentPick, game } from '../state/picks';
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
  const entries = pokedexFor(game.value);
  const matching = new Set(withTypes(entries, types));
  const families = inFamilies(entries)
    .filter((members) => members.some((entry) => matching.has(entry)))
    .map((members) => ({
      key: String(members[0]?.family),
      members: members.map((entry) => ({
        id: entry.id,
        name: entry.name,
        stage: entry.stage,
        label: `Choose ${entry.name}`,
        chosen: entry.id === species,
        onChoose: () => {
          onChoose(entry);
        },
        ...(matching.has(entry) ? {} : { look: 'dimmed' as const }),
      })),
    }));
  return (
    <Section title="Pokémon with these types">
      {families.length === 0 ? (
        <p>{`No Pokémon in ${gameWithoutIt(game.value)} has exactly these types.`}</p>
      ) : (
        <>
          <p>{`${matching.size} in ${game.value.name}, shown with their evolutions. Faded ones have other types.`}</p>
          <PokemonFamilies
            key={`${gameWithoutIt(game.value)} ${types.join('/')}`}
            label="Pokémon with these types"
            families={families}
          />
        </>
      )}
    </Section>
  );
}
