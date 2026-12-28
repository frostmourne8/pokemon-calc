import type { JSX } from 'preact';
import type { Type } from '../../shared/types';
import { typeNames } from '../suggestion-text';
import { TYPE_COLORS, typeStyle } from '../type-colors';
import styles from './NamePill.module.css';

interface NamePillProps {
  readonly name: string;
  readonly types: readonly Type[];
  /** Fills the top of a card instead of standing alone as a pill. */
  readonly header?: boolean;
}

/**
 * A Pokémon's name on the colours of its types, like the team pills on the Battle tab. The types are
 * named for screen readers and on hover, since colours alone don't tell everyone.
 */
export function NamePill({ name, types, header = false }: NamePillProps): JSX.Element {
  const [type1, type2] = types;
  const label = typeNames(types, '/');
  return (
    <span
      class={header ? `${styles.pill} ${styles.header}` : styles.pill}
      style={type1 && typeStyle(type1.name)}
      title={label}
      data-testid="name-pill"
    >
      <span class={styles.name}>{name}</span>
      <span class={styles.types}>{` (${label})`}</span>
      {type2 && (
        <span class={styles.tail} style={{ background: TYPE_COLORS[type2.name].background }} />
      )}
    </span>
  );
}
