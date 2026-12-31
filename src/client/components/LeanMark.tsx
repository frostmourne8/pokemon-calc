import type { JSX } from 'preact';
import type { Lean } from '../../shared/matchups';
import { LEAN_NAMES } from '../grade-text';
import styles from './LeanMark.module.css';

const SHAPES: Readonly<Record<Lean, JSX.Element>> = {
  // A sword.
  offense: (
    <>
      <path d="M15 1v3.5L7.5 12 4 8.5 11.5 1z" />
      <path class={styles.line} d="M2.5 7.5l6 6M5 11l-3.25 3.25" />
    </>
  ),
  // A shield.
  defense: <path d="M8 .75l6.25 2.1v4.9c0 3.7-2.6 6.2-6.25 7.5-3.65-1.3-6.25-3.8-6.25-7.5v-4.9z" />,
  // A pair of scales.
  balanced: (
    <>
      <path class={styles.line} d="M8 1.5v12.5M4.5 14.25h7M3 4h10" />
      <path d="M3 4l3 6a3 3 0 0 1-6 0zM13 4l3 6a3 3 0 0 1-6 0z" />
    </>
  ),
};

interface LeanMarkProps {
  readonly lean: Lean;
  /** Where the words are given another way. */
  readonly hidden?: boolean;
}

/** A sword, a shield or scales: why a matchup is good. */
export function LeanMark({ lean, hidden = false }: LeanMarkProps): JSX.Element {
  return (
    <svg
      class={styles.mark}
      viewBox="0 0 16 16"
      data-mark={lean}
      {...(hidden ? { 'aria-hidden': 'true' } : { role: 'img', 'aria-label': LEAN_NAMES[lean] })}
    >
      {SHAPES[lean]}
    </svg>
  );
}

/** What the marks mean, for the help of whatever shows them. */
export function LeanNote(): JSX.Element {
  return (
    <ul class={styles.note}>
      <li>
        <LeanMark lean="offense" hidden /> Offensive: good mostly because it hits hard.
      </li>
      <li>
        <LeanMark lean="defense" hidden /> Defensive: good mostly because it takes little damage, or none.
      </li>
      <li>
        <LeanMark lean="balanced" hidden /> Balanced: good for a bit of both.
      </li>
    </ul>
  );
}
