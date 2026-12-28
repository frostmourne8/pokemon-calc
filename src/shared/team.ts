import type { Cutoffs } from './matchups';
import { isGoodMatchup, matchups } from './matchups';
import type { Pokemon } from './pokemon';
import { buildPokemon } from './pokemon';
import type { Type, TypeChart } from './types';
import { MODERN_CHART } from './types';

export interface TypeCoverage {
  readonly type: Type;
  /** Positions in the team of the Pokémon with a good matchup against this type. */
  readonly memberIndexes: readonly number[];
}

export interface TeamSummary {
  readonly coverage: readonly TypeCoverage[];
  readonly uncovered: readonly Type[];
}

export function teamSummary(
  team: readonly Pokemon[],
  cutoffs: Cutoffs,
  chart: TypeChart = MODERN_CHART,
): TeamSummary {
  const goodByMember = team.map((pokemon) => matchups(pokemon, cutoffs).good);
  const coverage = chart.types.map((type) => ({
    type,
    memberIndexes: goodByMember.flatMap((good, index) => (good.includes(type) ? [index] : [])),
  }));
  return {
    coverage,
    uncovered: coverage.filter((c) => c.memberIndexes.length === 0).map((c) => c.type),
  };
}

export interface PairingCoverage {
  /** An enemy of one or two types that attacks with those types. */
  readonly pairing: Pokemon;
  /** Positions in the team of the Pokémon with a good matchup against this enemy. */
  readonly memberIndexes: readonly number[];
}

const pairingsByChart = new Map<TypeChart, readonly Pokemon[]>();

/** An enemy of every single type and every pair of types, each pair once. */
export function pairingsIn(chart: TypeChart): readonly Pokemon[] {
  const known = pairingsByChart.get(chart);
  if (known) return known;
  const pairings = chart.types.flatMap((type1, index) =>
    chart.types.slice(index).map((type2) => buildPokemon(type1, type2, [])),
  );
  pairingsByChart.set(chart, pairings);
  return pairings;
}

export const AllPairings: readonly Pokemon[] = pairingsIn(MODERN_CHART);

export function pairingCoverage(
  team: readonly Pokemon[],
  cutoffs: Cutoffs,
  chart: TypeChart = MODERN_CHART,
): readonly PairingCoverage[] {
  return pairingsIn(chart).map((pairing) => ({
    pairing,
    memberIndexes: team.flatMap((pokemon, index) =>
      isGoodMatchup(pokemon, pairing, cutoffs) ? [index] : [],
    ),
  }));
}
