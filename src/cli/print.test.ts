import { expect, it } from 'vitest';
import { battleSummary } from '../shared/battle';
import { formatPercent } from '../shared/format';
import { attackGroups, DEFAULT_CUTOFFS } from '../shared/matchups';
import { parsePokemon as P } from '../shared/pokemon';
import { toType as T } from '../shared/types';
import { attackLines, battleLines, pokemonLines, teamLines, typesLines } from './print';

it('prints attack results best first', () => {
  const lines = attackLines(attackGroups(P('Fir'), [T('Fir')]), formatPercent);
  expect(lines[0]).toBe('+200% - Gra, Ice, Bug, Ste');
});

it('prints None for empty lists', () => {
  const lines = pokemonLines(P('Nor'), DEFAULT_CUTOFFS);
  expect(lines).toContain('Good Against: None');
  expect(lines).toContain('Bad Against: None');
  expect(lines).toContain('Weak: Fig');
});

it('prints resisted attacks at their true strength', () => {
  const lines = battleLines(battleSummary(P('Nor'), P('Roc/Ste')));
  expect(lines).toContain('Best Typed Attacks [-63%]: Nor');
});

it('prints team coverage and uncovered types', () => {
  const lines = teamLines([P('Fir'), P('Wat/Gro')], DEFAULT_CUTOFFS);
  expect(lines).toContain('Ste - (Fir), (Wat/Gro)');
  expect(lines).toContain('Uncovered Types: Nor, Wat, Fig, Gro, Fly, Psy, Gho, Dra, Dar, Fai');
  expect(lines.at(-1)).toMatch(/^Covers \d+ of 171 type combinations$/);
});

it('prints the type chart', () => {
  const lines = typesLines();
  expect(lines).toHaveLength(19);
  expect(lines[0]).toMatch(/^ {4}Nor Fir Wat/);
  // Each cell is four characters wide, with its symbol in the second.
  const symbolAt = (column: number): string | undefined => lines[1]?.[4 * (column + 1) + 1];
  expect(lines[1]?.startsWith('Nor')).toBe(true);
  expect([0, 12, 13, 16].map(symbolAt)).toEqual([' ', '-', '0', '-']);
});
