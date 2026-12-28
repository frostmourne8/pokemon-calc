import type { JSX } from 'preact';
import { useId } from 'preact/hooks';
import { formatTimes } from '../../shared/format';
import type { Cutoffs } from '../../shared/matchups';
import { cutoffs, MAX_CUTOFF, stepCutoff } from '../state/picks';
import styles from './CutoffControls.module.css';

interface StepperProps {
  readonly label: string;
  readonly which: keyof Cutoffs;
}

function Stepper({ label, which }: StepperProps): JSX.Element {
  const labelId = useId();
  const value = cutoffs.value[which];
  const action = label.toLowerCase();
  return (
    <div class={styles.stepper}>
      <span id={labelId} class={styles.label}>
        {label}
      </span>
      <div class={styles.buttons}>
        <button
          type="button"
          aria-label={`Lower ${action}`}
          disabled={value <= 0}
          onClick={() => {
            stepCutoff(which, 'down');
          }}
        >
          −
        </button>
        <output class={styles.value} aria-labelledby={labelId}>
          {formatTimes(value)}
        </output>
        <button
          type="button"
          aria-label={`Raise ${action}`}
          disabled={value >= MAX_CUTOFF}
          onClick={() => {
            stepCutoff(which, 'up');
          }}
        >
          +
        </button>
      </div>
    </div>
  );
}

/** What counts as a good or bad matchup, on every tab. */
export function CutoffControls(): JSX.Element {
  return (
    <div class={styles.controls} role="group" aria-label="Cutoffs">
      <Stepper label="Good above" which="upper" />
      <Stepper label="Bad below" which="lower" />
    </div>
  );
}
