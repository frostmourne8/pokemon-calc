import type { JSX } from 'preact';
import styles from './Toggle.module.css';

interface ToggleProps<T extends string> {
  /** What is being chosen, for screen readers. */
  readonly label: string;
  readonly options: readonly { readonly value: T; readonly label: string }[];
  readonly chosen: T;
  readonly onChoose: (value: T) => void;
}

/** Joined buttons: one or the other. */
export function Toggle<T extends string>({
  label,
  options,
  chosen,
  onChoose,
}: ToggleProps<T>): JSX.Element {
  return (
    <div class={styles.toggle} role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={chosen === option.value}
          onClick={() => {
            onChoose(option.value);
          }}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
