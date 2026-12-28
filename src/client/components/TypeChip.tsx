import type { JSX } from 'preact';
import type { Type } from '../../shared/types';
import { TYPE_COLORS, typeStyle } from '../type-colors';
import styles from './TypeChip.module.css';

interface TypeChipProps {
  readonly type: Type;
  /** Only an outline in the type's colour, for something added to what a Pokémon is. */
  readonly outlined?: boolean;
}

export function TypeChip({ type, outlined = false }: TypeChipProps): JSX.Element {
  return (
    <span
      class={outlined ? `${styles.chip} ${styles.outlined}` : styles.chip}
      style={
        outlined ? { borderColor: TYPE_COLORS[type.name].background } : typeStyle(type.name)
      }
    >
      {type.label}
    </span>
  );
}
