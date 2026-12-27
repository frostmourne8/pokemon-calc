import type { JSX } from 'preact';
import type { Pokemon } from '../../shared/pokemon';
import styles from './AttacksUsed.module.css';
import { TypeList } from './TypeList';

interface AttacksUsedProps {
  readonly pokemon: Pokemon | null;
}

/** The attacks that count in results: the chosen ones and any own types that count too. */
export function AttacksUsed({ pokemon }: AttacksUsedProps): JSX.Element | null {
  if (pokemon === null) return null;
  return (
    <div class={styles.used}>
      <span class={styles.label}>Attacks used</span>
      <TypeList label="Attacks used" types={pokemon.attacks} />
    </div>
  );
}
