import type { JSX } from 'preact';
import { useId } from 'preact/hooks';
import { formatTimes } from '../../shared/format';
import type { Cutoffs } from '../../shared/matchups';
import { cutoffs, MAX_CUTOFF, stepCutoff } from '../state/picks';
import styles from './CutoffControls.module.css';

interface StepperProps {
  readonly name: string;
  /** Says whether the value itself counts: "at" when it does. */
  readonly limit: 'at' | 'below';
  readonly which: keyof Cutoffs;
}

function Stepper({ name, limit, which }: StepperProps): JSX.Element {
  const labelId = useId();
  const value = cutoffs.value[which];
  const cutoff = `${name.toLowerCase()} cutoff`;
  return (
    <div class={styles.stepper}>
      <span id={labelId} class={styles.label}>
        {`${name} ${limit}`}
      </span>
      <div class={styles.buttons}>
        <button
          type="button"
          aria-label={`Lower ${cutoff}`}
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
          aria-label={`Raise ${cutoff}`}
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
      <Stepper name="Good" limit="at" which="upper" />
      <Stepper name="Bad" limit="below" which="lower" />
    </div>
  );
}
