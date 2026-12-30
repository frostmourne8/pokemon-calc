import type { Signal } from '@preact/signals';
import type { JSX } from 'preact';
import { useMemo, useRef } from 'preact/hooks';
import type { Cutoffs } from '../../shared/matchups';
import { isGoodMatchup } from '../../shared/matchups';
import type { Pokemon } from '../../shared/pokemon';
import { pokemonTypes } from '../../shared/pokemon';
import type { PairingCoverage } from '../../shared/team';
import { pairingCoverage, pairingKey } from '../../shared/team';
import {
  coverageSquare,
  cutoffs,
  memberLabel,
  joiningMember,
  previewedMember,
  common,
  chosenMaxLevel,
  pairings,
} from '../state/picks';
import { pickToPokemon } from '../state/pick-attacks';
import { Help } from './Help';
import { MatchupNote } from './MatchupNote';
import type { MiniKind } from './MiniGrid';
import { MiniGrid } from './MiniGrid';
import type { GridSquare } from './TypeGrid';
import { TypeGrid } from './TypeGrid';
import styles from './TypeGrid.module.css';

export interface GridMember {
  readonly label: string;
  readonly pokemon: Pokemon;
  readonly highlighted: boolean;
}

/** One member making way for another Pokémon. */
export interface Swap {
  /** Who leaves, by place among the members given; -1 for one that isn't among them. */
  readonly out: number;
  readonly into: { readonly label: string; readonly pokemon: Pokemon };
}

interface CoverageSquare extends GridSquare {
  readonly pairing: Pokemon;
  /** Places of the members that cover it. */
  readonly memberIndexes: readonly number[];
  readonly covered: boolean;
  readonly highlighted: boolean;
  /** A gap that would be filled. */
  readonly filling?: boolean;
}

function toSquare(
  coverage: PairingCoverage,
  members: readonly GridMember[],
  isCommon: boolean,
): CoverageSquare {
  const types = pokemonTypes(coverage.pairing);
  const covering = members.filter((_, index) => coverage.memberIndexes.includes(index));
  if (covering.length === 0) {
    return {
      pairing: coverage.pairing,
      types,
      common: isCommon,
      summary: 'not covered',
      details: 'Not covered',
      className: undefined,
      memberIndexes: [],
      covered: false,
      highlighted: false,
    };
  }
  const names = covering.map((member) => member.label).join(', ');
  const highlighted = covering.some((member) => member.highlighted);
  return {
    pairing: coverage.pairing,
    types,
    common: isCommon,
    summary: `covered by ${names}${highlighted ? ', highlighted' : ''}`,
    details: `Covered by ${names}`,
    className: highlighted ? styles.highlighted : styles.covered,
    // How many cover the square, shown only where they overlap.
    text: covering.length > 1 ? String(covering.length) : '',
    memberIndexes: coverage.memberIndexes,
    covered: true,
    highlighted,
  };
}

/** A gap that the suggestion being pointed at would fill. */
function toFilling(square: CoverageSquare, name: string): CoverageSquare {
  return {
    ...square,
    summary: `not covered, but would be by ${name}`,
    className: styles.filling,
    filling: true,
    text: '+',
  };
}

/** The same square, marked if the swap would fill it or leave it open. */
function afterSwap(square: CoverageSquare, { out, into }: Swap, cutoffsNow: Cutoffs): CoverageSquare {
  const joins = isGoodMatchup(into.pokemon, square.pairing, cutoffsNow);
  if (!square.covered) return joins ? toFilling(square, into.label) : square;
  if (joins || square.memberIndexes.some((index) => index !== out)) return square;
  return {
    ...square,
    summary: `${square.summary}, but not after the swap`,
    className: styles.losing,
    text: '\u2212',
  };
}

function miniKind({ covered, highlighted, filling }: CoverageSquare, highlighting: boolean): MiniKind {
  if (filling) return 'filling';
  if (highlighted) return 'highlighted';
  if (!covered) return 'open';
  return highlighting ? 'faded' : 'covered';
}

interface CoverageGridProps {
  readonly members: readonly GridMember[];
  /** Marks what this would change. */
  readonly swap?: Swap | null;
  /** The chosen square, which is the one that narrows the suggestions unless another is given. */
  readonly chosen?: Signal<string | null>;
  /** Keeps a small copy in the corner while the grid is out of view. */
  readonly mini?: boolean;
}

/** How to read the grid. */
export function CoverageHelp(): JSX.Element {
  return (
    <Help about="coverage">
      <p>
        Green squares are type combinations that someone on your team is good against, by the cutoffs in the
        settings. Those are covered. A number is how many cover it.
      </p>
      <p>
        {`Common ones are outlined. Striped ones ${chosenMaxLevel.value === null ? "don't exist" : "don't come up by the max level"}.`}
      </p>
      <p>Choose a square to see who covers it.</p>
      <MatchupNote />
    </Help>
  );
}

/** Which type combinations the team covers at the current cutoff, and who covers them. */
export function CoverageGrid(props: CoverageGridProps): JSX.Element {
  const { members, swap = null, chosen = coverageSquare, mini = false } = props;
  const gridRef = useRef<HTMLDivElement>(null);
  const currentCutoffs = cutoffs.value;
  const currentPairings = pairings.value;
  const currentCommon = common.value;
  const maxLevel = chosenMaxLevel.value;
  const squares = useMemo(
    () =>
      pairingCoverage(
        members.map((member) => member.pokemon),
        currentCutoffs,
        currentPairings,
      ).map((coverage) => toSquare(coverage, members, currentCommon.has(coverage.pairing))),
    [members, currentCutoffs, currentPairings, currentCommon],
  );
  const previewed = previewedMember.value ?? joiningMember.value;
  const shown = useMemo(() => {
    if (swap) return squares.map((square) => afterSwap(square, swap, currentCutoffs));
    const pokemon = previewed && pickToPokemon(previewed);
    if (!pokemon) return squares;
    const name = memberLabel(previewed);
    return squares.map((square) =>
      !square.covered && isGoodMatchup(pokemon, square.pairing, currentCutoffs)
        ? toFilling(square, name)
        : square,
    );
  }, [squares, swap, previewed, currentCutoffs]);
  const covered = squares.filter((square) => square.covered);
  const highlighted = squares.filter((square) => square.highlighted);
  const highlighting = members.some((member) => member.highlighted);
  /** Highlighted ones are added to the same line, so that nothing moves for them. */
  function countLine(name: string, isCommon: boolean): string {
    const count = (list: readonly GridSquare[]): number => list.filter(({ common }) => common === isCommon).length;
    const suffix = highlighting ? `, ${count(highlighted)} highlighted` : '';
    return `${count(covered)} of ${count(squares)} ${name}${suffix}`;
  }
  const kinds = useMemo(
    () => new Map(shown.map((square) => [pairingKey(square.types), miniKind(square, highlighting)] as const)),
    [shown, highlighting],
  );
  return (
    <div class={`${styles.coverage} ${styles.team}`}>
      <p class={styles.summary}>
        <strong>{`Covers ${covered.length} of ${squares.length} type combinations${maxLevel === null ? '' : ` you'd meet by level ${maxLevel}`}.`}</strong>
      </p>
      <TypeGrid
        squares={shown}
        chosen={chosen}
        fadeOthers={highlighting}
        maxLevel={maxLevel}
        boxRef={gridRef}
        unchosen={
          <>
            <p>{countLine('common', true)}</p>
            <p>{countLine('rare', false)}</p>
          </>
        }
      />
      {mini && <MiniGrid grid={gridRef} kinds={kinds} />}
    </div>
  );
}
