import type { JSX } from 'preact';
import { chosenMaxLevel, MAX_LEVEL } from '../state/picks';
import styles from './Settings.module.css';

/** How far you are, for every tab. Leaving it blank allows any level. */
export function MaxLevel(): JSX.Element {
  return (
    <label class={styles.level}>
      Max level
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_LEVEL}
        placeholder="Any"
        value={chosenMaxLevel.value ?? ''}
        onInput={({ currentTarget }) => {
          const typed = Math.min(Math.trunc(Number(currentTarget.value)), MAX_LEVEL);
          chosenMaxLevel.value = typed >= 1 ? typed : null;
          // The level may be the same as before though the text isn't.
          currentTarget.value = String(chosenMaxLevel.value ?? '');
        }}
      />
    </label>
  );
}
