import type { JSX } from 'preact';
import type { DexEntry } from '../pokedex/pokedex';
import type { Pick } from '../state/picks';
import { chart, currentPick, toggleType } from '../state/picks';
import { AttackTypes } from './AttackTypes';
import styles from './CustomPokemon.module.css';
import { MatchingPokemon } from './MatchingPokemon';
import { TypeButtons } from './TypeButtons';

interface CustomPokemonProps {
  readonly draft: Pick;
  /** Leaves its attacks for later. */
  readonly typesOnly?: boolean;
  readonly onChange: (draft: Pick) => void;
  readonly onUse: () => void;
  readonly onCancel: () => void;
  readonly onChooseEntry: (entry: DexEntry) => void;
}

/** Picks types to find the real Pokémon that have them, or to make one up. */
export function CustomPokemon(props: CustomPokemonProps): JSX.Element {
  const { draft, typesOnly = false, onChange, onUse, onCancel, onChooseEntry } = props;
  const current = currentPick(draft).pick;
  return (
    <section class={styles.custom} aria-label="Custom Pokémon">
      <div class={styles.heading}>
        <h2>Custom Pokémon</h2>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" class={styles.use} disabled={current.type1 === null} onClick={onUse}>
          Use this Pokémon
        </button>
      </div>
      <TypeButtons
        legend="Types"
        about="types"
        help={<p>Choose one or two.</p>}
        types={chart.value.types}
        chosen={[current.type1, current.type2].filter((name) => name !== null)}
        full={current.type2 !== null}
        onToggle={(name) => {
          onChange(toggleType(current, name));
        }}
      />
      {!typesOnly && <AttackTypes pick={draft} onChange={onChange} />}
      {current.type1 !== null && <MatchingPokemon pick={draft} onChoose={onChooseEntry} />}
    </section>
  );
}
