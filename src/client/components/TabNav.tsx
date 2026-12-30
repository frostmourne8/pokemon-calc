import type { JSX } from 'preact';
import { useLocation } from 'preact-iso';
import styles from './TabNav.module.css';

const TABS = [
  { path: '/', label: 'Pokémon' },
  { path: '/battle', label: 'Battle' },
  { path: '/team', label: 'Team' },
  { path: '/caught', label: 'Caught' },
  { path: '/chart', label: 'Type chart' },
] as const;

export function TabNav(): JSX.Element {
  const { path } = useLocation();
  return (
    <nav class={styles.nav} aria-label="Main">
      {TABS.map((tab) => (
        <a
          key={tab.path}
          class={styles.tab}
          href={tab.path}
          data-label={tab.label}
          aria-current={path === tab.path ? 'page' : undefined}
        >
          {tab.label}
        </a>
      ))}
    </nav>
  );
}
