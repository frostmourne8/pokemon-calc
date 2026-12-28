import type { JSX } from 'preact';
import type { GapFill } from '../../shared/suggestions';
import type { SuggestionGoal } from '../state/picks';
import styles from './Suggestions.module.css';

function signed(count: number): string {
  return count < 0 ? `\u2212${-count}` : `+${count}`;
}

interface SuggestionCountsProps {
  readonly fill: GapFill;
  readonly goal: SuggestionGoal;
}

/**
 * What a suggestion adds: the count it is ranked by, then the other one. What it newly covers is just
 * what would be unique to it.
 */
export function SuggestionCounts({ fill, goal }: SuggestionCountsProps): JSX.Element {
  const unique = { count: signed(fill.filled), kind: 'unique' };
  const common = { count: signed(fill.common), kind: 'common' };
  const [first, second] = goal === 'common' ? [common, unique] : [unique, common];
  return (
    <>
      <span class={styles.main}>
        {first.count} <small>{first.kind}</small>
      </span>
      <small class={styles.other}>{`${second.count} ${second.kind}`}</small>
    </>
  );
}
