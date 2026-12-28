import type { JSX } from 'preact';
import { useMemo } from 'preact/hooks';
import type { Pokemon } from '../../shared/pokemon';
import { pokemonTypes } from '../../shared/pokemon';
import type { PairingCoverage } from '../../shared/team';
import { pairingCoverage } from '../../shared/team';
import { chart, cutoffs } from '../state/picks';
import type { GridSquare } from './TypeGrid';
import { TypeGrid } from './TypeGrid';
import styles from './TypeGrid.module.css';

export interface GridMember {
  readonly label: string;
  readonly pokemon: Pokemon;
  readonly highlighted: boolean;
}

interface CoverageSquare extends GridSquare {
  readonly covered: boolean;
  readonly highlighted: boolean;
}

function toSquare(coverage: PairingCoverage, members: readonly GridMember[]): CoverageSquare {
  const types = pokemonTypes(coverage.pairing);
  const covering = members.filter((_, index) => coverage.memberIndexes.includes(index));
  if (covering.length === 0) {
    return {
      types,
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
    types,
    summary: `covered by ${names}${highlighted ? ', highlighted' : ''}`,
    details: `Covered by ${names}`,
    className: highlighted ? styles.highlighted : styles.covered,
    // How many cover the square, shown only where they overlap.
    text: covering.length > 1 ? String(covering.length) : '',
    covered: true,
    highlighted,
  };
}

/** Which type combinations the team covers at the current cutoff, and who covers them. */
export function CoverageGrid({ members }: { readonly members: readonly GridMember[] }): JSX.Element {
  const currentCutoffs = cutoffs.value;
  const currentChart = chart.value;
  const squares = useMemo(
    () =>
      pairingCoverage(
        members.map((member) => member.pokemon),
        currentCutoffs,
        currentChart,
      ).map((coverage) => toSquare(coverage, members)),
    [members, currentCutoffs, currentChart],
  );
  const covered = squares.filter((square) => square.covered).length;
  const highlighted = squares.filter((square) => square.highlighted).length;
  const highlighting = members.some((member) => member.highlighted);
  return (
    <div class={styles.coverage}>
      <p class={styles.summary}>
        <strong>{`Covers ${covered} of ${squares.length} type combinations.`}</strong>{' '}
        {highlighting && <span>{`Highlighted Pokémon cover ${highlighted}.`}</span>}
      </p>
      <TypeGrid
        squares={squares}
        prompt="Choose a square to see who covers it."
        fadeOthers={highlighting}
      />
    </div>
  );
}
