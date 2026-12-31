import type { JSX } from 'preact';
import type { GapFill } from '../../shared/suggestions';
import type { SuggestionGoal } from '../state/picks';
import styles from './Suggestions.module.css';

/** "+6", "−1" or "+0". */
export function signed(count: number): string {
  return count < 0 ? `\u2212${-count}` : `+${count}`;
}

interface SuggestionCountsProps {
  readonly fill: GapFill;
  readonly goal: SuggestionGoal;
  /** What all of them are called, besides those that are common. */
  readonly counts?: 'unique' | 'total';
}

/**
 * What a suggestion adds: the count it is ranked by, then the other one. What it newly covers is just
 * what would be unique to it, unless it takes someone's place: then it is what the whole team gains.
 */
export function SuggestionCounts({ fill, goal, counts = 'unique' }: SuggestionCountsProps): JSX.Element {
  const all = { count: signed(fill.filled), kind: counts };
  const common = { count: signed(fill.common), kind: 'common' };
  const [first, second] = goal === 'common' ? [common, all] : [all, common];
  return (
    <>
      <span class={styles.main}>
        {first.count} <small>{first.kind}</small>
      </span>
      <small class={styles.other}>{`${second.count} ${second.kind}`}</small>
    </>
  );
}
