import type { JSX } from 'preact';
import type { AttackDetails } from '../pokedex/attacks';
import styles from './BaseStats.module.css';
import { Section } from './Results';

/** The highest base stat there is. */
const HIGHEST = 255;

export function BaseStats({ stats }: Pick<AttackDetails, 'stats'>): JSX.Element {
  return (
    <Section title="Base stats">
      <dl class={styles.stats}>
        {stats.map(({ label, value }) => (
          <div key={label} class={styles.stat}>
            <dt>{label}</dt>
            <dd>{value}</dd>
            <span class={styles.track} aria-hidden="true">
              <span class={styles.bar} style={{ width: `${(value / HIGHEST) * 100}%` }} />
            </span>
          </div>
        ))}
        <div class={styles.stat}>
          <dt>Total</dt>
          <dd>{stats.reduce((sum, { value }) => sum + value, 0)}</dd>
        </div>
      </dl>
    </Section>
  );
}
