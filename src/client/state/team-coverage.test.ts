import { beforeEach, expect, it } from 'vitest';
import { parsePokemon as P } from '../../shared/pokemon';
import { pairingCoverage } from '../../shared/team';
import type { TeamMember } from './picks';
import { pickToPokemon } from './pick-attacks';
import { cutoffs, resetPicks, team, common, pairings } from './picks';
import { scoredTeam, swapChanges } from './team-coverage';

beforeEach(resetPicks);

const FIRE: TeamMember = { type1: 'Fir', type2: null, attacks: [], name: 'Blaze' };
const WATER: TeamMember = { type1: 'Wat', type2: null, attacks: [] };
const EMPTY: TeamMember = { type1: null, type2: null, attacks: [] };

function count(picks: readonly TeamMember[], onlyCommon: boolean): number {
  const members = picks.flatMap((pick) => pickToPokemon(pick) ?? []);
  return pairingCoverage(members, cutoffs.value, pairings.value).filter(
    ({ pairing, memberIndexes }) => memberIndexes.length > 0 && (!onlyCommon || common.value.has(pairing)),
  ).length;
}

it('says what the team would gain or lose by each swap', () => {
  team.value = [FIRE, WATER, EMPTY];
  const next: TeamMember = { type1: 'Dra', type2: 'Gro', attacks: [] };
  const changes = swapChanges(P('Dra/Gro'));
  expect(changes).toHaveLength(3);
  for (const [index, change] of changes.entries()) {
    const after = team.value.map((member, i) => (i === index ? next : member));
    expect(change).toEqual({
      all: count(after, false) - count(team.value, false),
      common: count(after, true) - count(team.value, true),
    });
  }
});

it('changes nothing when one takes the place of its like', () => {
  team.value = [FIRE, WATER];
  expect(swapChanges(P('Fir'))[0]).toEqual({ all: 0, common: 0 });
});

it('leaves out members without a type, keeping the places of the others', () => {
  expect(scoredTeam([EMPTY, FIRE]).map(({ index, label }) => [index, label])).toEqual([[1, 'Blaze']]);
});
