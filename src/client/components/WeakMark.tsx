import type { JSX } from 'preact';
import styles from './WeakMark.module.css';

/** One bar of three, on the pill of an attack that is weak: see `withStrengths`. */
export function WeakMark(): JSX.Element {
  return (
    <svg class={styles.mark} viewBox="0 0 12 12" role="img" aria-label="weak">
      <rect x="1" y="8" width="2.5" height="3" />
      <rect class={styles.missing} x="4.75" y="5" width="2.5" height="6" />
      <rect class={styles.missing} x="8.5" y="1" width="2.5" height="10" />
    </svg>
  );
}
