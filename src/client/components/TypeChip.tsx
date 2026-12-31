import type { JSX } from 'preact';
import type { Type } from '../../shared/types';
import { TYPE_COLORS, typeStyle } from '../type-colors';
import styles from './TypeChip.module.css';
import { WeakMark } from './WeakMark';

interface TypeChipProps {
  readonly type: Type;
  /** Only an outline in the type's colour, for something added to what a Pokémon is. */
  readonly outlined?: boolean;
  /** What to say in place of the type, such as an attack of it. */
  readonly text?: string;
  /** The type is said some other way. */
  readonly untitled?: boolean;
  /** Marks an attack that is weak: see `withStrengths`. */
  readonly weak?: boolean;
}

export function TypeChip({ type, outlined = false, text, untitled = false, weak = false }: TypeChipProps): JSX.Element {
  return (
    <span
      title={text === undefined || untitled ? undefined : type.label}
      class={outlined ? `${styles.chip} ${styles.outlined}` : styles.chip}
      style={
        outlined ? { borderColor: TYPE_COLORS[type.name].background } : typeStyle(type.name)
      }
    >
      {text ?? type.label}
      {weak && <WeakMark />}
    </span>
  );
}
