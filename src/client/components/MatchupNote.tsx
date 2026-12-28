import type { JSX } from 'preact';
import styles from './MatchupNote.module.css';

/** What the numbers that the cutoffs are compared with mean. */
export function MatchupNote(): JSX.Element {
  return (
    <p class={styles.note}>
      Each matchup compares the damage you deal with the damage you take. At 2× you hit twice as hard
      as you get hit.
    </p>
  );
}
