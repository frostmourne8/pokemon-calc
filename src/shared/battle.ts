import type { AttackReport, Cutoffs, Ratio } from './matchups';
import { bestAttacks, DEFAULT_CUTOFFS, matchupRatio, possibleAttacks, usedMatchup } from './matchups';
import type { Pokemon } from './pokemon';
import { pokemonTypes } from './pokemon';

/**
 * Compares three sets of attacks: every type it could have ("best", "scariest"), each side's own types ("typed"),
 * and the attacks each side has ("used").
 */
export interface BattleSummary {
  readonly best: AttackReport;
  readonly bestTyped: AttackReport;
  readonly bestUsed: AttackReport;
  readonly scariest: AttackReport;
  readonly scariestTyped: AttackReport;
  readonly scariestUsed: AttackReport;
  readonly edge: Ratio;
  readonly typedEdge: Ratio;
  readonly usedEdge: Ratio;
}

export function battleSummary(p1: Pokemon, p2: Pokemon): BattleSummary {
  const best = bestAttacks(possibleAttacks(p1), p1, p2);
  const bestTyped = bestAttacks(pokemonTypes(p1), p1, p2);
  const scariest = bestAttacks(possibleAttacks(p2), p2, p1);
  const scariestTyped = bestAttacks(pokemonTypes(p2), p2, p1);
  const bestUsed = bestAttacks(p1.attacks, p1, p2);
  const scariestUsed = bestAttacks(p2.attacks, p2, p1);
  return {
    best,
    bestTyped,
    bestUsed,
    scariest,
    scariestTyped,
    scariestUsed,
    edge: matchupRatio(best.multiplier, scariest.multiplier),
    typedEdge: matchupRatio(bestTyped.multiplier, scariestTyped.multiplier),
    usedEdge: matchupRatio(bestUsed.multiplier, scariestUsed.multiplier),
  };
}

export interface RankedMember {
  readonly memberIndex: number;
  /** 1 is best; exact ties share a rank. */
  readonly rank: number;
  readonly summary: BattleSummary;
  /** The used edge, unless it is good only for an attack that is too weak to use. */
  readonly edge: Ratio;
}

/** Best edge first, then most damage dealt. A stalemate counts as an even edge. */
function compareBattles(a: Omit<RankedMember, 'rank'>, b: Omit<RankedMember, 'rank'>): number {
  const edgeA = a.edge ?? 1;
  const edgeB = b.edge ?? 1;
  if (edgeA !== edgeB) return edgeB > edgeA ? 1 : -1;
  return b.summary.bestUsed.multiplier - a.summary.bestUsed.multiplier;
}

/** The team ordered by how well each does against the opponent with the attacks it has. */
export function rankTeam(
  team: readonly Pokemon[],
  opponent: Pokemon,
  cutoffs: Cutoffs = DEFAULT_CUTOFFS,
): readonly RankedMember[] {
  const battles = team.map((pokemon, memberIndex) => ({
    memberIndex,
    summary: battleSummary(pokemon, opponent),
    edge: usedMatchup(pokemon, opponent, cutoffs),
  }));
  return battles
    .map((battle) => ({
      ...battle,
      rank: 1 + battles.filter((other) => compareBattles(other, battle) < 0).length,
    }))
    .sort((a, b) => a.rank - b.rank);
}
