import type { Cutoffs, Lean, Ratio, Weakness } from './matchups';
import { isBad, isGood, leanOf, matchupAgainst, weaknessOf } from './matchups';
import type { Pokemon } from './pokemon';
import { pairingsIn } from './team';
import { chartOf } from './types';

/** Weak: good only for an attack that is too weak to use. */
export type Grade = 'very-good' | 'good' | 'weak' | 'neutral' | 'bad' | 'very-bad';

export interface PairingGrade {
  /** A Pokémon of one or two types that attacks with those types. */
  readonly pairing: Pokemon;
  readonly ratio: Ratio;
  readonly grade: Grade;
  /** Only for the grade "weak". */
  readonly weakness: Weakness | null;
  /** Only for the good grades. */
  readonly lean: Lean | null;
}

export function isGoodGrade(grade: Grade): boolean {
  return grade === 'good' || grade === 'very-good';
}

/**
 * Good and bad follow the cutoffs. "Very" is more than one doubling beyond the cutoff, because ratios mostly
 * come in doublings, and more than a 2x advantage or disadvantage. That leaves out plain type advantages.
 */
const DOUBLING = 2;

export function gradeOf(ratio: Ratio, cutoffs: Cutoffs): Grade {
  if (ratio === null) return 'neutral';
  if (isGood(ratio, cutoffs)) {
    return ratio > Math.max(cutoffs.upper * DOUBLING, DOUBLING) ? 'very-good' : 'good';
  }
  if (isBad(ratio, cutoffs)) {
    return ratio < Math.min(cutoffs.lower / DOUBLING, 1 / DOUBLING) ? 'very-bad' : 'bad';
  }
  return 'neutral';
}

/** How the Pokémon does against each type combination; all of its chart's unless given. */
export function pairingGrades(
  pokemon: Pokemon,
  cutoffs: Cutoffs,
  pairings: readonly Pokemon[] = pairingsIn(chartOf(pokemon.type1)),
): readonly PairingGrade[] {
  return pairings.map((pairing) => {
    const ratio = matchupAgainst(pokemon, pairing);
    const weakness = weaknessOf(pokemon, pairing, cutoffs);
    const grade = weakness ? 'weak' : gradeOf(ratio, cutoffs);
    return { pairing, ratio, grade, weakness, lean: isGoodGrade(grade) ? leanOf(pokemon, pairing) : null };
  });
}
