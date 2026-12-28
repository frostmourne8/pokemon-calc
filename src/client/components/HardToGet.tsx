import type { JSX } from 'preact';
import type { HardToGet } from '../pokedex/pokedex';
import styles from './HardToGet.module.css';

type Kind = HardToGet['kind'];

/** Drawn on a 16 by 16 grid: a star, arrows both ways, a half-filled circle, and a flag. */
const SHAPES: Readonly<Record<Kind, JSX.Element>> = {
  legendary: (
    <path d="M8 1.5l2 4.3 4.6.6-3.4 3.2.9 4.7L8 12l-4.1 2.3.9-4.7L1.4 6.4 6 5.8z" fill="currentColor" />
  ),
  trade: (
    <path
      d="M2 5.5h11M10 2.5l3 3-3 3M14 10.5H3M6 7.5l-3 3 3 3"
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
    />
  ),
  version: (
    <>
      <circle cx="8" cy="8" r="5.75" fill="none" stroke="currentColor" stroke-width="1.75" />
      <path d="M8 2.25a5.75 5.75 0 0 0 0 11.5z" fill="currentColor" />
    </>
  ),
  endgame: (
    <>
      <path d="M3.5 1.5v13" fill="none" stroke="currentColor" stroke-width="1.75" />
      <path d="M3.5 2h10l-2.75 3.5L13.5 9h-10z" fill="currentColor" />
    </>
  ),
};

function Icon({ kind }: { readonly kind: Kind }): JSX.Element {
  return (
    <svg class={styles.icon} viewBox="0 0 16 16" aria-hidden="true">
      {SHAPES[kind]}
    </svg>
  );
}

interface HardToGetProps {
  readonly reasons: readonly HardToGet[];
}

/** For the corner of a Pokémon's box. The box's own label should say the same in words. */
export function HardToGetMarks({ reasons }: HardToGetProps): JSX.Element | null {
  if (reasons.length === 0) return null;
  return (
    <span class={styles.marks}>
      {reasons.map(({ kind, text }) => (
        <span key={kind} title={text}>
          <Icon kind={kind} />
        </span>
      ))}
    </span>
  );
}
