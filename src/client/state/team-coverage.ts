import type { Pokemon } from '../../shared/pokemon';
import { pairingCoverage } from '../../shared/team';
import type { TeamMember } from './picks';
import { cutoffs, memberLabel, team, common, pairings } from './picks';
import { pickToPokemon } from './pick-attacks';

export interface ScoredMember {
  /** Its place in the team. */
  readonly index: number;
  readonly label: string;
  readonly pokemon: Pokemon;
}

/** The members that can be scored: those with a type that are in the chosen game. */
export function scoredTeam(picks: readonly TeamMember[]): readonly ScoredMember[] {
  return picks.flatMap((pick, index) => {
    const pokemon = pickToPokemon(pick);
    return pokemon ? [{ index, label: memberLabel(pick), pokemon }] : [];
  });
}

/** How many more type combinations are covered, or fewer when negative. */
export interface CoverageChange {
  readonly all: number;
  readonly common: number;
}

function countCovered(members: readonly Pokemon[]): CoverageChange {
  const covered = pairingCoverage(members, cutoffs.value, pairings.value).filter(
    ({ memberIndexes }) => memberIndexes.length > 0,
  );
  return {
    all: covered.length,
    common: covered.filter(({ pairing }) => common.value.has(pairing)).length,
  };
}

/** For each place in the team, what the team would gain or lose if this Pokémon took it. */
export function swapChanges(next: Pokemon): readonly CoverageChange[] {
  const scored = scoredTeam(team.value);
  const now = countCovered(scored.map(({ pokemon }) => pokemon));
  return team.value.map((_, place) => {
    const others = scored.filter(({ index }) => index !== place).map(({ pokemon }) => pokemon);
    const after = countCovered([...others, next]);
    return { all: after.all - now.all, common: after.common - now.common };
  });
}
