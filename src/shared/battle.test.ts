import { expect, it } from 'vitest';
import { battleSummary, rankTeam } from './battle';
import { buildOpponent, parsePokemon as P } from './pokemon';
import { names as n } from './test-support';
import { toType as T } from './types';

it('summarises the best and scariest attacks and who has the edge', () => {
  const battle = battleSummary(P('Fir'), P('Gra'));
  expect([n(battle.best.types), battle.best.multiplier]).toEqual([['Fir'], 3]);
  expect([n(battle.bestTyped.types), battle.bestTyped.multiplier]).toEqual([['Fir'], 3]);
  expect([n(battle.scariest.types), battle.scariest.multiplier]).toEqual([['Wat', 'Gro', 'Roc'], 2]);
  expect([n(battle.scariestTyped.types), battle.scariestTyped.multiplier]).toEqual([['Gra'], 0.75]);
  expect([battle.edge, battle.typedEdge]).toEqual([1.5, 4]);
});

it('compares the attacks each side has', () => {
  const battle = battleSummary(P('Fir[Fly]'), buildOpponent(T('Gra'), undefined, [T('Roc')]));
  expect([n(battle.bestUsed.types), battle.bestUsed.multiplier]).toEqual([['Fir'], 3]);
  expect([n(battle.scariestUsed.types), battle.scariestUsed.multiplier]).toEqual([['Roc'], 2]);
  expect(battle.usedEdge).toBe(1.5);
});

const ranking = (team: readonly string[], opponent: string): readonly (readonly [number, string])[] =>
  rankTeam(team.map(P), P(opponent)).map((r) => [r.rank, team[r.memberIndex] ?? '']);

it('ranks the team by damage dealt relative to damage taken', () => {
  // 0.125x, 4x, 0.25x
  expect(ranking(['Wat/Gro', 'Fir', 'Wat'], 'Gra')).toEqual([
    [1, 'Fir'],
    [2, 'Wat'],
    [3, 'Wat/Gro'],
  ]);
});

it('puts a stalemate below even and above losing', () => {
  // 0x, neither can damage the other, 0.5x, even, 4x
  expect(ranking(['Fig', 'Nor', 'Psy', 'Fir', 'Dar'], 'Gho').map(([, name]) => name)).toEqual([
    'Dar',
    'Fir',
    'Nor',
    'Psy',
    'Fig',
  ]);
});

it('separates members that cannot be damaged by the damage they deal', () => {
  expect(ranking(['Gho[Fir]', 'Gho[Fig]'], 'Nor')).toEqual([
    [1, 'Gho[Fig]'],
    [2, 'Gho[Fir]'],
  ]);
});

it('gives exact ties the same rank, in team order', () => {
  expect(ranking(['Fir', 'Wat', 'Fir'], 'Gra')).toEqual([
    [1, 'Fir'],
    [1, 'Fir'],
    [3, 'Wat'],
  ]);
});
