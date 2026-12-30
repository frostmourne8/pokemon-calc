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
  /** For the one Pokémon that a page is about. */
  readonly large?: boolean;
}

/** With more letters than this, a word at the full large size could break in the narrowest panel. */
const LONG_WORD = 9;

/**
 * A Pokémon's name on the colours of its types, like the team pills on the Battle tab. The types are
 * named for screen readers and on hover, since colours alone don't tell everyone.
 */
export function NamePill({ name, types, header = false, large = false }: NamePillProps): JSX.Element {
  const [type1, type2] = types;
  const label = typeNames(types, '/');
  const isLong = name.split(' ').some((word) => word.length > LONG_WORD);
  const size = header ? styles.header : large ? `${styles.large} ${isLong ? styles.long : ''}` : '';
  return (
    <span
      class={`${styles.pill} ${size}`}
      style={type1 && typeStyle(type1.name)}
      title={label}
      data-testid="name-pill"
    >
      <span class={styles.name}>{name}</span>
      <span class={styles.types}>{` (${label})`}</span>
      {type2 && (
        <span data-tail class={styles.tail} style={{ background: TYPE_COLORS[type2.name].background }} />
      )}
    </span>
  );
}
