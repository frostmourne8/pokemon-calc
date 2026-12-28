import type { JSX } from 'preact';
import type { Type } from '../../shared/types';
import { TypeChip } from './TypeChip';
import styles from './TypeList.module.css';

interface TypeListProps {
  /** What the list is, for screen readers. */
  readonly label: string;
  readonly types: readonly Type[];
  readonly outlined?: boolean;
}

export function TypeList({ label, types, outlined = false }: TypeListProps): JSX.Element {
  if (types.length === 0) return <p class={styles.none}>None</p>;
  return (
    <ul class={styles.list} aria-label={label}>
      {types.map((type) => (
        <li key={type.name}>
          <TypeChip type={type} outlined={outlined} />
        </li>
      ))}
    </ul>
  );
}
