import type { JSX } from 'preact';
import { useMemo, useRef, useState } from 'preact/hooks';
import type { Type } from '../../shared/types';
import { chart } from '../state/picks';
import { typeStyle } from '../type-colors';
import { TypeChip } from './TypeChip';
import styles from './TypeGrid.module.css';

/** How one type combination looks and reads in the grid. */
export interface GridSquare {
  readonly types: readonly Type[];
  /** Added to the types to name the square for screen readers. */
  readonly summary: string;
  /** Shown under the grid when the square is chosen. */
  readonly details: string;
  readonly className: string | undefined;
  readonly text?: string;
}

interface Position {
  readonly row: number;
  readonly column: number;
}

/** The same key whichever way round the pair is given. */
function pairingKey(types: readonly Type[]): string {
  return [...new Set(types.map((type) => type.name))].sort().join('/');
}

function moveFrom({ row, column }: Position, key: string, last: number): Position | null {
  switch (key) {
    case 'ArrowUp':
      return { row: Math.max(row - 1, 0), column };
    case 'ArrowDown':
      return { row: Math.min(row + 1, last), column };
    case 'ArrowLeft':
      return { row, column: Math.max(column - 1, 0) };
    case 'ArrowRight':
      return { row, column: Math.min(column + 1, last) };
    case 'Home':
      return { row, column: 0 };
    case 'End':
      return { row, column: last };
    default:
      return null;
  }
}

function typeNames(types: readonly Type[]): string {
  return types.map((type) => type.label).join('/');
}

function Details({ square, prompt }: { readonly square: GridSquare | undefined; readonly prompt: string }): JSX.Element {
  return (
    <div class={styles.details} role="status">
      {square ? (
        <>
          <span class={styles.chips}>
            {square.types.map((type) => (
              <TypeChip key={type.name} type={type} />
            ))}
          </span>
          <span>{square.details}</span>
        </>
      ) : (
        prompt
      )}
    </div>
  );
}

interface TypeGridProps {
  /** One for every type combination. */
  readonly squares: readonly GridSquare[];
  /** Shown until a square is chosen. */
  readonly prompt: string;
  /** Some squares are highlighted, so the other covered ones step back. */
  readonly fadeOthers?: boolean;
}

/** A square for every one- and two-type enemy; single types run down the diagonal. */
export function TypeGrid({ squares, prompt, fadeOthers = false }: TypeGridProps): JSX.Element {
  const { types } = chart.value;
  const last = types.length - 1;
  const [focused, setFocusable] = useState<Position>({ row: 0, column: 0 });
  // Older generations have fewer types.
  const focusable = { row: Math.min(focused.row, last), column: Math.min(focused.column, last) };
  const [chosenKey, setChosenKey] = useState<string | null>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const byKey = useMemo(
    () => new Map(squares.map((square) => [pairingKey(square.types), square] as const)),
    [squares],
  );

  function onKeyDown(event: KeyboardEvent, from: Position): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const to = moveFrom(from, event.key, last);
    if (to === null) return;
    event.preventDefault();
    setFocusable(to);
    tableRef.current
      ?.querySelector<HTMLElement>(`[data-square="${to.row}-${to.column}"]`)
      ?.focus();
  }

  function renderSquare(rowType: Type, columnType: Type, position: Position): JSX.Element | null {
    const key = pairingKey([rowType, columnType]);
    const square = byKey.get(key);
    if (!square) return null;
    const { row, column } = position;
    const label = `${typeNames(square.types)}: ${square.summary}`;
    return (
      <td key={columnType.name}>
        <button
          type="button"
          class={`${styles.square} ${square.className ?? ''}`}
          data-square={`${row}-${column}`}
          tabIndex={row === focusable.row && column === focusable.column ? 0 : -1}
          aria-label={label}
          title={label}
          aria-pressed={key === chosenKey}
          onClick={() => {
            setFocusable(position);
            setChosenKey(key);
          }}
          onKeyDown={(event) => {
            onKeyDown(event, position);
          }}
        >
          {square.text}
        </button>
      </td>
    );
  }

  return (
    <>
      <div class={styles.scroller}>
        <table
          ref={tableRef}
          role="grid"
          aria-label="Type combinations"
          class={`${styles.grid} ${fadeOthers ? styles.highlighting : ''}`}
        >
          <thead>
            <tr>
              <td />
              {types.map((type) => (
                <th key={type.name} scope="col" style={typeStyle(type.name)}>
                  <span class={styles.vertical}>{type.label}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {types.map((rowType, row) => (
              <tr key={rowType.name}>
                <th scope="row" style={typeStyle(rowType.name)}>
                  {rowType.label}
                </th>
                {types.map((columnType, column) =>
                  renderSquare(rowType, columnType, { row, column }),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Details
        square={chosenKey === null ? undefined : byKey.get(chosenKey)}
        prompt={prompt}
      />
    </>
  );
}
