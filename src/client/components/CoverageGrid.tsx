import type { Signal } from '@preact/signals';
import type { JSX } from 'preact';
import { useMemo, useRef } from 'preact/hooks';
import type { Cutoffs } from '../../shared/matchups';
import { isGoodMatchup, leanOf, weaknessOf } from '../../shared/matchups';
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
import { explainWeakness, leanSuffix } from '../grade-text';
import { pickToPokemon } from '../state/pick-attacks';
import { Help } from './Help';
import { LeanMark, LeanNote } from './LeanMark';
import { MatchupNote, WeakNote } from './MatchupNote';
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
  /** Not covered, but someone has an attack that would be good if it were stronger. */
  readonly weak: boolean;
  readonly highlighted: boolean;
  /** A gap that would be filled. */
  readonly filling?: boolean;
  /** It would no longer be covered. */
  readonly losing?: boolean;
}

/** Why nobody uses the attacks that would be good. */
function weakDetails(members: readonly GridMember[], enemy: Pokemon, cutoffsNow: Cutoffs): string {
  const [first] = members;
  const weakness = first && weaknessOf(first.pokemon, enemy, cutoffsNow);
  if (members.length > 1 || !weakness) {
    return `Weakly covered by ${members.map(({ label }) => label).join(', ')}: their other attacks do more`;
  }
  return `Weak: ${first.label}'s ${explainWeakness(first.pokemon, weakness)}`;
}

function toSquare(
  coverage: PairingCoverage,
  members: readonly GridMember[],
  isCommon: boolean,
  cutoffsNow: Cutoffs,
): CoverageSquare {
  const types = pokemonTypes(coverage.pairing);
  const covering = members.filter((_, index) => coverage.memberIndexes.includes(index));
  const weakly = members.filter((_, index) => coverage.weakIndexes.includes(index));
  if (covering.length === 0 && weakly.length > 0) {
    return {
      pairing: coverage.pairing,
      types,
      common: isCommon,
      summary: `weakly covered by ${weakly.map(({ label }) => label).join(', ')}`,
      details: weakDetails(weakly, coverage.pairing, cutoffsNow),
      className: weakly.some((member) => member.highlighted) ? `${styles.weak} ${styles.highlighted}` : styles.weak,
      // Keeps the mark of a highlighted square off it.
      text: ' ',
      memberIndexes: [],
      covered: false,
      weak: true,
      highlighted: false,
    };
  }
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
      weak: false,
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
    weak: false,
    highlighted,
  };
}

/** The mark of what makes a square good for one Pokémon. */
function leanText(pokemon: Pokemon, enemy: Pokemon): JSX.Element {
  return (
    <span class={styles.marks}>
      <LeanMark lean={leanOf(pokemon, enemy)} hidden />
    </span>
  );
}

/** Says why the only highlighted member is good there, in place of how many are. */
function withLean(square: CoverageSquare, pokemon: Pokemon): CoverageSquare {
  if (!square.highlighted) return square;
  return {
    ...square,
    summary: `${square.summary}${leanSuffix(leanOf(pokemon, square.pairing))}`,
    text: leanText(pokemon, square.pairing),
  };
}

/** A gap that someone would fill, and why they are good there. */
function toFilling(square: CoverageSquare, name: string, pokemon: Pokemon): CoverageSquare {
  return {
    ...square,
    summary: `${square.weak ? 'only weakly' : 'not'} covered, but would be by ${name}${leanSuffix(leanOf(pokemon, square.pairing))}`,
    className: styles.filling,
    filling: true,
    text: leanText(pokemon, square.pairing),
  };
}

/** The same square, marked if the swap would fill it or leave it open. */
function afterSwap(square: CoverageSquare, { out, into }: Swap, cutoffsNow: Cutoffs): CoverageSquare {
  const joins = isGoodMatchup(into.pokemon, square.pairing, cutoffsNow);
  if (!square.covered) return joins ? toFilling(square, into.label, into.pokemon) : square;
  if (joins || square.memberIndexes.some((index) => index !== out)) return square;
  return {
    ...square,
    summary: `${square.summary}, but not after the swap`,
    className: styles.losing,
    losing: true,
    text: '\u2212',
  };
}

function miniKind({ covered, weak, highlighted, filling, losing }: CoverageSquare, highlighting: boolean): MiniKind {
  if (filling) return 'filling';
  if (losing) return 'losing';
  if (highlighted) return 'highlighted';
  if (weak) return 'weak';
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
      <p>Point at a member or a suggestion, or press one member to highlight it, to see why it is good against each:</p>
      <LeanNote />
      <WeakNote kind="covered" />
      <p>Weak ones aren&apos;t counted, here or in the suggestions. Choose a square to see who covers it.</p>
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
      ).map((coverage) => toSquare(coverage, members, currentCommon.has(coverage.pairing), currentCutoffs)),
    [members, currentCutoffs, currentPairings, currentCommon],
  );
  const previewed = previewedMember.value ?? joiningMember.value;
  const shown = useMemo(() => {
    if (swap) return squares.map((square) => afterSwap(square, swap, currentCutoffs));
    const pokemon = previewed && pickToPokemon(previewed);
    if (!pokemon) {
      const [only, ...rest] = members.filter((member) => member.highlighted);
      return only && rest.length === 0 ? squares.map((square) => withLean(square, only.pokemon)) : squares;
    }
    const name = memberLabel(previewed);
    return squares.map((square) =>
      !square.covered && isGoodMatchup(pokemon, square.pairing, currentCutoffs)
        ? toFilling(square, name, pokemon)
        : square,
    );
  }, [squares, members, swap, previewed, currentCutoffs]);
  const covered = squares.filter((square) => square.covered);
  const highlighted = squares.filter((square) => square.highlighted);
  const weak = squares.filter((square) => square.weak).length;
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
        <strong>{`Covers ${covered.length} of ${squares.length} type combinations${maxLevel === null ? '' : ` you'd meet by level ${maxLevel}`}${weak === 0 ? '' : `, and ${weak} weakly`}.`}</strong>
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
