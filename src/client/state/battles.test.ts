import { beforeEach, expect, it } from 'vitest';
import { DEFAULT_GAME } from '../../shared/games';
import { loadAttacks } from '../pokedex/attacks';
import { battleRows, opponentOf } from './battles';
import type { BattleRow, Hit } from './battles';
import type { Pick, TeamMember } from './picks';
import { chosenMaxLevel, EMPTY_PICK, resetPicks, team, withMoveset } from './picks';

const GARCHOMP: TeamMember = withMoveset({ type1: 'Dra', type2: 'Gro', attacks: [], species: 445 }, [
  { type: 'Dar', name: 'Crunch' },
  { type: 'Gro', name: 'Earthquake' },
  { type: 'Fir', name: 'Fire Fang' },
  { type: 'Nor', name: 'Swords Dance', uncounted: true },
]);
const GYARADOS: Pick = { type1: 'Wat', type2: 'Fly', attacks: [], species: 130 };

beforeEach(async () => {
  await loadAttacks(DEFAULT_GAME);
  resetPicks();
});

function rowsAgainst(opponent: Pick): readonly BattleRow[] {
  const pokemon = opponentOf(opponent);
  if (!pokemon) throw new Error('No opponent');
  return battleRows(opponent, pokemon);
}
const text = (hits: readonly Hit[] = []): readonly string[] =>
  hits.map(({ name, type, multiplier }) => `${name ?? type.label} ${multiplier}`);

it('ranks the team, leaving out those without a type', () => {
  team.value = [EMPTY_PICK, { ...EMPTY_PICK, type1: 'Wat' }, { ...EMPTY_PICK, type1: 'Fir', name: 'Blaze' }];
  const rows = rowsAgainst({ ...EMPTY_PICK, type1: 'Gra' });
  expect(rows.map(({ index, label, ratio, grade }) => [index, label, ratio, grade])).toEqual([
    [2, 'Blaze', 4, 'good'],
    [1, 'Water', 0.25, 'bad'],
  ]);
});

it('names the real attacks of a member, the most effective first, without those that do not count', () => {
  team.value = [GARCHOMP];
  const [row] = rowsAgainst({ ...EMPTY_PICK, type1: 'Ste' });
  expect(text(row?.deals)).toEqual(['Earthquake 3', 'Fire Fang 2', 'Crunch 1']);
});

it('puts the stronger of equally effective attacks first', () => {
  team.value = [GARCHOMP];
  const [row] = rowsAgainst({ ...EMPTY_PICK, type1: 'Nor' });
  // 100, 80 and 65 power.
  expect(text(row?.deals)).toEqual(['Earthquake 1.5', 'Crunch 1', 'Fire Fang 1']);
});

it('goes by the types of an opponent until it has shown an attack', () => {
  team.value = [GARCHOMP];
  const [before] = rowsAgainst(GYARADOS);
  expect(text(before?.takes)).toEqual(['Water 1.5', 'Flying 1.5']);
  const [after] = rowsAgainst(withMoveset(GYARADOS, [{ type: 'Ice', name: 'Ice Fang' }]));
  expect(text(after?.takes)).toEqual(['Ice Fang 4']);
  expect(after?.ratio).toBeLessThan(before?.ratio ?? 0);
});

it('warns of attacks that it could have by leveling up, if they are worse', () => {
  team.value = [GARCHOMP];
  const [before] = rowsAgainst(GYARADOS);
  expect(text(before?.mightTake)).toEqual(['Ice Fang 4']);
  // Then there is nothing worse to come.
  const [after] = rowsAgainst(withMoveset(GYARADOS, [{ type: 'Ice', name: 'Ice Fang' }]));
  expect(after?.mightTake).toEqual([]);
  // It learns that at level 8.
  chosenMaxLevel.value = 5;
  expect(text(rowsAgainst(GYARADOS)[0]?.mightTake)).toEqual(['Twister 2']);
});

it('goes by nothing else once an opponent has shown four attacks', () => {
  const pick = withMoveset(GYARADOS, [
    { type: 'Ice', name: 'Ice Fang' },
    { type: 'Dar', name: 'Crunch' },
    { type: 'Nor', name: 'Thrash' },
    { type: 'Dra', name: 'Dragon Dance', uncounted: true },
  ]);
  expect(opponentOf(pick)?.attacks.map(({ name }) => name)).toEqual(['Ice', 'Dar', 'Nor']);
  team.value = [{ ...EMPTY_PICK, type1: 'Ele' }];
  expect(rowsAgainst(pick)[0]?.mightTake).toEqual([]);
});
