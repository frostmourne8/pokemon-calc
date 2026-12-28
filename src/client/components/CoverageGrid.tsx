import type { JSX } from 'preact';
import { useMemo } from 'preact/hooks';
import { isGoodMatchup } from '../../shared/matchups';
import type { Pokemon } from '../../shared/pokemon';
import { pokemonTypes } from '../../shared/pokemon';
import type { PairingCoverage } from '../../shared/team';
import { pairingCoverage } from '../../shared/team';
import {
  common,
  coverageSquare,
  cutoffs,
  memberLabel,
  pairings,
  pickToPokemon,
  previewedMember,
} from '../state/picks';
import type { GridSquare } from './TypeGrid';
import { TypeGrid } from './TypeGrid';
import styles from './TypeGrid.module.css';

export interface GridMember {
  readonly label: string;
  readonly pokemon: Pokemon;
  readonly highlighted: boolean;
}

interface CoverageSquare extends GridSquare {
  readonly pairing: Pokemon;
  readonly covered: boolean;
  readonly highlighted: boolean;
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
    text: '+',
  };
}

function countCommon(squares: readonly GridSquare[]): number {
  return squares.filter((square) => square.common).length;
}

/** Which type combinations the team covers at the current cutoff, and who covers them. */
export function CoverageGrid({ members }: { readonly members: readonly GridMember[] }): JSX.Element {
  const currentCutoffs = cutoffs.value;
  const currentPairings = pairings.value;
  const currentCommon = common.value;
  const squares = useMemo(
    () =>
      pairingCoverage(
        members.map((member) => member.pokemon),
        currentCutoffs,
        currentPairings,
      ).map((coverage) => toSquare(coverage, members, currentCommon.has(coverage.pairing))),
    [members, currentCutoffs, currentPairings, currentCommon],
  );
  const previewed = previewedMember.value;
  const shown = useMemo(() => {
    const pokemon = previewed && pickToPokemon(previewed);
    if (!pokemon) return squares;
    const name = memberLabel(previewed);
    return squares.map((square) =>
      !square.covered && isGoodMatchup(pokemon, square.pairing, currentCutoffs)
        ? toFilling(square, name)
        : square,
    );
  }, [squares, previewed, currentCutoffs]);
  const covered = squares.filter((square) => square.covered);
  const highlighted = squares.filter((square) => square.highlighted);
  const rareCount = squares.length - countCommon(squares);
  const highlighting = members.some((member) => member.highlighted);
  return (
    <div class={`${styles.coverage} ${styles.team}`}>
      <p class={styles.summary}>
        <strong>{`Covers ${covered.length} of ${squares.length} type combinations.`}</strong>{' '}
        {highlighting && <span>{`Highlighted: ${highlighted.length} (${countCommon(highlighted)} common).`}</span>}
      </p>
      <p class={styles.breakdown}>{`${countCommon(covered)} of ${countCommon(squares)} common (outlined), ${covered.length - countCommon(covered)} of ${rareCount} rare.`}</p>
      <TypeGrid
        squares={shown}
        chosen={coverageSquare}
        prompt="Choose a square to see who covers it."
        fadeOthers={highlighting}
      />
    </div>
  );
}
