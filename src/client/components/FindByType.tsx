import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { TypeName } from '../../shared/types';
import type { DexEntry } from '../pokedex/pokedex';
import { pokedexFor } from '../pokedex/pokedex';
import { chart, game } from '../state/picks';
import styles from './FindByType.module.css';
import { MatchingPokemon } from './MatchingPokemon';
import { TypeButtons } from './TypeButtons';

const MAX_TYPES = 2;

interface FindByTypeProps {
  /** The one shown already, if any. */
  readonly species: number | undefined;
  readonly onChoose: (entry: DexEntry) => void;
}

/** Finds the Pokémon of the game by one or both of their types. Only combinations that some Pokémon has can be picked. */
export function FindByType({ species, onChoose }: FindByTypeProps): JSX.Element {
  const [picked, setPicked] = useState<readonly TypeName[]>([]);
  // Another game may lack one.
  const chosen = picked.filter((name) => chart.value.find(name));
  const entries = pokedexFor(game.value);
  const unavailable = chart.value.types
    .map(({ name }) => name)
    .filter((name) => !entries.some(({ types }) => [...chosen, name].every((one) => types.includes(one))));
  return (
    <section class={styles.find} aria-label="Find by type">
      <TypeButtons
        legend="Types"
        about="types"
        help={<p>Choose one to see every Pokémon that has it, or two for those with both.</p>}
        types={chart.value.types}
        chosen={chosen}
        unavailable={unavailable}
        full={chosen.length >= MAX_TYPES}
        onToggle={(name) => {
          setPicked(chosen.includes(name) ? chosen.filter((one) => one !== name) : [...chosen, name]);
        }}
      />
      {chosen.length > 0 && <MatchingPokemon types={chosen} species={species} onChoose={onChoose} />}
    </section>
  );
}
