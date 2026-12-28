import type { JSX } from 'preact';
import { toType } from '../../shared/types';
import type { Pick } from '../state/picks';
import { currentPick } from '../state/picks';
import { typeStyle } from '../type-colors';
import styles from './TypePlate.module.css';

interface TypePlateProps {
  readonly pick: Pick;
  readonly emptyText?: string;
}

/**
 * The chosen types as one plate, split on the diagonal when there are two, or why there are none.
 * Only spans, so that it can go in a button.
 */
export function TypePlate({ pick, emptyText = 'No type yet' }: TypePlateProps): JSX.Element {
  const { pick: current, problem } = currentPick(pick);
  const chosen = problem === null ? [current.type1, current.type2].filter((name) => name !== null) : [];
  if (chosen.length === 0) {
    return (
      <span class={`${styles.plate} ${styles.empty}`} data-testid="type-callout">
        {problem ?? emptyText}
      </span>
    );
  }
  return (
    <span class={styles.plate} data-testid="type-callout">
      {chosen.map((name) => (
        <span key={name} class={styles.half} style={typeStyle(name)}>
          {toType(name).label}
        </span>
      ))}
    </span>
  );
}
