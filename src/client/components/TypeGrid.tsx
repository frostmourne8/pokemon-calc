import type { Signal } from '@preact/signals';
import type { ComponentChildren, JSX, RefObject } from 'preact';
import { useMemo, useRef, useState } from 'preact/hooks';
import { pairingKey } from '../../shared/team';
import type { Type } from '../../shared/types';
import { linesWith } from '../pokedex/pokedex';
import { chart, game } from '../state/picks';
import { typeStyle } from '../type-colors';
import { TypeChip } from './TypeChip';
import styles from './TypeGrid.module.css';

/** How one type combination looks and reads in the grid. */
export interface GridSquare {
  readonly types: readonly Type[];
  /** Many Pokémon have these types, so the square is outlined. */
  readonly common: boolean;
  /** Added to the types to name the square for screen readers. */
  readonly summary: string;
  /** Shown under the grid when the square is chosen. */
  readonly details: string;
  readonly className: string | undefined;
  readonly text?: ComponentChildren;
}

/** A type combination that isn't met, but still has something to show. */
export interface GridBlank {
  readonly types: readonly Type[];
  /** Added to the types, on hover and for screen readers. */
  readonly summary: string;
  readonly className: string | undefined;
}

interface Position {
  readonly row: number;
  readonly column: number;
}

/** Where a key leads, passing over blanks; the same place if there is nothing further that way. */
function moveFrom(
  from: Position,
  key: string,
  last: number,
  hasSquare: (position: Position) => boolean,
): Position | null {
  const { row, column } = from;
  const indexes = Array.from({ length: last + 1 }, (_, index) => index);
  const inRow = indexes.map((index) => ({ row, column: index })).filter(hasSquare);
  const inColumn = indexes.map((index) => ({ row: index, column })).filter(hasSquare);
  switch (key) {
    case 'ArrowUp':
      return inColumn.findLast((position) => position.row < row) ?? from;
    case 'ArrowDown':
      return inColumn.find((position) => position.row > row) ?? from;
    case 'ArrowLeft':
      return inRow.findLast((position) => position.column < column) ?? from;
    case 'ArrowRight':
      return inRow.find((position) => position.column > column) ?? from;
    case 'Home':
      return inRow[0] ?? from;
    case 'End':
      return inRow.at(-1) ?? from;
    default:
      return null;
  }
}

function typeNames(types: readonly Type[]): string {
  return types.map((type) => type.label).join('/');
}

interface RarityProps {
  readonly square: GridSquare;
  readonly maxLevel: number | null;
}

/** How common the combination is, with the number behind it. */
function Rarity({ square: { types, common }, maxLevel }: RarityProps): JSX.Element {
  const lines = linesWith(types.map(({ name }) => name), game.value, maxLevel);
  return (
    <span class={styles.rarity}>
      {`${common ? 'Common' : 'Rare'}: ${lines} `}
      <span class={styles.long}>evolution </span>
      {lines === 1 ? 'line' : 'lines'}
    </span>
  );
}

interface DetailsProps {
  readonly square: GridSquare | undefined;
  readonly maxLevel: number | null;
  readonly unchosen: ComponentChildren;
}

function Details({ square, maxLevel, unchosen }: DetailsProps): JSX.Element {
  return (
    <div class={unchosen === undefined ? `${styles.details} ${styles.empty}` : styles.details}>
      <div role="status">
        {square && (
          <>
            <p class={styles.which}>
              {square.types.map((type) => (
                <TypeChip key={type.name} type={type} />
              ))}
              <Rarity square={square} maxLevel={maxLevel} />
            </p>
            <p>{square.details}</p>
          </>
        )}
      </div>
      {!square && unchosen}
    </div>
  );
}

interface TypeGridProps {
  /** One for each type combination to show; the rest are left blank. */
  readonly squares: readonly GridSquare[];
  /** What to show in the blanks; the rest have nothing. */
  readonly blanks?: readonly GridBlank[];
  /** The `pairingKey` of the chosen square, or null. */
  readonly chosen: Signal<string | null>;
  /** Some squares are highlighted, so the other covered ones step back. */
  readonly fadeOthers?: boolean;
  /** The squares are for what is met by this level; null for any. */
  readonly maxLevel?: number | null;
  /** Two lines at most, in the place of the details while no square is chosen. */
  readonly unchosen?: ComponentChildren;
  /** For the box around the table. */
  readonly boxRef?: RefObject<HTMLDivElement | null>;
}

const NO_BLANKS: readonly GridBlank[] = [];

/** A square for each one- and two-type enemy given; single types run down the diagonal. */
export function TypeGrid(props: TypeGridProps): JSX.Element {
  const { squares, blanks = NO_BLANKS, chosen, fadeOthers = false, maxLevel = null, boxRef, unchosen } = props;
  const { types } = chart.value;
  const last = types.length - 1;
  const [focused, setFocusable] = useState<Position>({ row: 0, column: 0 });
  const chosenKey = chosen.value;
  const tableRef = useRef<HTMLTableElement>(null);
  const byKey = useMemo(
    () => new Map(squares.map((square) => [pairingKey(square.types), square] as const)),
    [squares],
  );
  const blankByKey = useMemo(
    () => new Map(blanks.map((blank) => [pairingKey(blank.types), blank] as const)),
    [blanks],
  );

  function hasSquare({ row, column }: Position): boolean {
    const rowType = types[row];
    const columnType = types[column];
    return Boolean(rowType && columnType && byKey.has(pairingKey([rowType, columnType])));
  }

  /** The last square used may be missing in another game. */
  function firstSquare(): Position | undefined {
    return types
      .flatMap((_, row) => types.map((__, column) => ({ row, column })))
      .find(hasSquare);
  }

  const focusable = hasSquare(focused) ? focused : firstSquare();

  function onKeyDown(event: KeyboardEvent, from: Position): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const to = moveFrom(from, event.key, last, hasSquare);
    if (to === null) return;
    event.preventDefault();
    setFocusable(to);
    tableRef.current
      ?.querySelector<HTMLElement>(`[data-square="${to.row}-${to.column}"]`)
      ?.focus();
  }

  function renderSquare(rowType: Type, columnType: Type, position: Position): JSX.Element {
    const key = pairingKey([rowType, columnType]);
    const square = byKey.get(key);
    if (!square) {
      const blank = blankByKey.get(key);
      const text = blank && `${typeNames(blank.types)}: ${blank.summary}`;
      return (
        <td key={columnType.name}>
          <div
            class={`${styles.blank} ${blank?.className ?? ''}`}
            {...(text !== undefined && { role: 'img', 'aria-label': text, title: text })}
          />
        </td>
      );
    }
    const { row, column } = position;
    const label = `${typeNames(square.types)}: ${square.summary}`;
    return (
      <td key={columnType.name}>
        <button
          type="button"
          class={`${styles.square} ${square.className ?? ''} ${square.common ? styles.common : ''}`}
          data-square={`${row}-${column}`}
          tabIndex={row === focusable?.row && column === focusable.column ? 0 : -1}
          aria-label={label}
          aria-description={square.common ? 'Common' : undefined}
          title={label}
          aria-pressed={key === chosenKey}
          onClick={() => {
            setFocusable(position);
            chosen.value = key === chosenKey ? null : key;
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
      <div class={styles.scroller} {...(boxRef && { ref: boxRef, tabIndex: -1 })}>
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
        maxLevel={maxLevel}
        unchosen={unchosen}
      />
    </>
  );
}
