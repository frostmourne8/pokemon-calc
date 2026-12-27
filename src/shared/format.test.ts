import { expect, it } from 'vitest';
import {
  formatPercent,
  formatPokemon,
  formatRatioPercent,
  formatRatioTimes,
  formatTimes,
} from './format';
import { parsePokemon } from './pokemon';

it('formats percentages for the CLI', () => {
  expect([3, 0.5, 0.375, 0].map(formatPercent)).toEqual(['+200%', '-50%', '-63%', 'Immune']);
});

it('names the special ratios', () => {
  const special = ['Even', 'Immune', 'Invincible', 'Impossible'];
  expect([1, 0, Infinity, null].map(formatRatioPercent)).toEqual(special);
  expect([1, 0, Infinity, null].map(formatRatioTimes)).toEqual(special);
  expect(formatRatioPercent(4)).toBe('+300%');
  expect(formatRatioTimes(4)).toBe('4×');
});

it('formats multipliers with at most three decimals', () => {
  expect([0.375, 3, 4 / 3].map(formatTimes)).toEqual(['0.375×', '3×', '1.333×']);
});

it('writes a Pokémon the way the CLI reads it', () => {
  expect(formatPokemon(parsePokemon('Poi/Dra[Ele]'))).toBe('Poi/Dra[Ele]');
  expect(formatPokemon(parsePokemon('Fir[Fir]'))).toBe('Fir');
});
