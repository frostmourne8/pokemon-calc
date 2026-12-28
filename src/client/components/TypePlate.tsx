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

/** The chosen types as one plate, split on the diagonal when there are two, or why there are none. */
export function TypePlate({ pick, emptyText = 'No type yet' }: TypePlateProps): JSX.Element {
  const { pick: current, problem } = currentPick(pick);
  const chosen = problem === null ? [current.type1, current.type2].filter((name) => name !== null) : [];
  if (chosen.length === 0) {
    return (
      <p class={`${styles.plate} ${styles.empty}`} data-testid="type-callout">
        {problem ?? emptyText}
      </p>
    );
  }
  return (
    <p class={styles.plate} data-testid="type-callout">
      {chosen.map((name) => (
        <span key={name} class={styles.half} style={typeStyle(name)}>
          {toType(name).label}
        </span>
      ))}
    </p>
  );
}
