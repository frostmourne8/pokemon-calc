import type { JSX, RefObject } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { pairingKey } from '../../shared/team';
import { chart } from '../state/picks';
import { TYPE_COLORS } from '../type-colors';
import styles from './MiniGrid.module.css';

/** `covered` steps back to `faded` while something is highlighted. */
export type MiniKind = 'open' | 'weak' | 'covered' | 'faded' | 'highlighted' | 'filling' | 'losing';

interface MiniGridProps {
  /** The real one, which this stands in for while it is out of view. */
  readonly grid: RefObject<HTMLElement | null>;
  /** By `pairingKey`. Combinations that aren't met are left out. */
  readonly kinds: ReadonlyMap<string, MiniKind>;
}

/** With less than this much of it in view, the real grid is of little use. */
const ENOUGH = 0.25;

/** Whether an element is scrolled out of view, by the page or by a column that it is in. */
function useAway(ref: RefObject<HTMLElement | null>): boolean {
  const [away, setAway] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || !('IntersectionObserver' in window)) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const latest = entries.at(-1);
        if (latest) setAway(!latest.isIntersecting || latest.intersectionRatio < ENOUGH);
      },
      { threshold: [0, ENOUGH] },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [ref]);
  return away;
}

function Squares({ kinds }: Pick<MiniGridProps, 'kinds'>): JSX.Element {
  const { types } = chart.value;
  return useMemo(
    () => (
      <svg viewBox={`0 0 ${types.length + 1} ${types.length + 1}`} aria-hidden="true">
        {types.map(({ name }, index) => (
          <g key={name} fill={TYPE_COLORS[name].background}>
            <rect x={index + 1} width="1" height="0.9" />
            <rect y={index + 1} width="0.9" height="1" />
          </g>
        ))}
        {types.map((rowType, row) =>
          types.map((columnType, column) => (
            <rect
              key={`${rowType.name} ${columnType.name}`}
              x={column + 1.05}
              y={row + 1.05}
              width="0.9"
              height="0.9"
              data-kind={kinds.get(pairingKey([rowType, columnType])) ?? 'blank'}
            />
          )),
        )}
      </svg>
    ),
    [types, kinds],
  );
}

/** A small copy of the grid in the corner while the real one is out of view. Pressing it goes there. */
export function MiniGrid({ grid, kinds }: MiniGridProps): JSX.Element | null {
  const away = useAway(grid);
  if (!away || [...kinds.values()].every((kind) => kind === 'open' || kind === 'weak')) return null;
  return (
    <button
      type="button"
      class={styles.mini}
      data-testid="mini-grid"
      aria-label="Go to the coverage grid"
      onClick={() => {
        // This button goes away, so the grid takes the focus.
        grid.current?.focus({ preventScroll: true });
        grid.current?.scrollIntoView({ block: 'center' });
      }}
    >
      <Squares kinds={kinds} />
    </button>
  );
}
