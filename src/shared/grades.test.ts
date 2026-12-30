import { expect, it } from 'vitest';
import type { Grade } from './grades';
import { gradeOf, pairingGrades } from './grades';
import type { Cutoffs } from './matchups';
import { DEFAULT_CUTOFFS, matchups } from './matchups';
import { parsePokemon as P, pokemonTypes } from './pokemon';
import { pairingCoverage } from './team';
import { names } from './test-support';

it.each([
  [Infinity, 'very-good'],
  [8, 'very-good'],
  [6, 'good'],
  [4, 'good'],
  [3, 'good'],
  [2, 'neutral'],
  [1, 'neutral'],
  [null, 'neutral'],
  [0.5, 'neutral'],
  [0.375, 'bad'],
  [0.25, 'bad'],
  [0.125, 'very-bad'],
  [0, 'very-bad'],
] as const)('grades a ratio of %s as %s at the default cutoffs', (ratio, grade) => {
  expect(gradeOf(ratio, DEFAULT_CUTOFFS)).toBe(grade);
});

it.each([
  // The breakpoints move with the cutoffs, to one doubling beyond each.
  [4, { upper: 1.5, lower: 0.5 }, 'very-good'],
  [1.5, { upper: 1.5, lower: 0.5 }, 'good'],
  [2, { upper: 1.5, lower: 0.5 }, 'good'],
  [0.25, { upper: 3, lower: 1 }, 'very-bad'],
  [0.5, { upper: 3, lower: 1 }, 'bad'],
  [1, { upper: 3, lower: 1 }, 'neutral'],
  // However lenient a cutoff is, "very" still takes a real advantage.
  [1, { upper: 0, lower: 0 }, 'good'],
  [1, { upper: 10, lower: 4 }, 'bad'],
  // Good wins when the cutoffs overlap, as in the lists.
  [1.5, { upper: 1, lower: 4 }, 'good'],
  // Nothing is below a cutoff of 0, and what you can't damage is never good.
  [0, { upper: 3, lower: 0 }, 'neutral'],
  [0, { upper: 0, lower: 0 }, 'neutral'],
] as const)('grades %s with cutoffs %o as %s', (ratio, cutoffs, grade) => {
  expect(gradeOf(ratio, cutoffs)).toBe(grade);
});

it('weighs both damage dealt and damage taken', () => {
  const grades = pairingGrades(P('Fir'), DEFAULT_CUTOFFS);
  const against = (enemy: string): Grade | undefined =>
    grades.find(({ pairing }) => names(pokemonTypes(pairing)).join('/') === enemy)?.grade;
  expect(grades).toHaveLength(171);
  expect(against('Gra/Bug')).toBe('very-good'); // 6 / 0.75
  expect(against('Gra')).toBe('good'); // 3 / 0.75
  expect(against('Nor/Gra')).toBe('neutral'); // Super effective, but 3 / 1.5
  expect(against('Wat')).toBe('bad'); // 0.75 / 3
  expect(against('Wat/Roc')).toBe('very-bad'); // 0.375 / 3
});

it('agrees with the good and bad lists and with team coverage at every cutoff tried', () => {
  const isGood = (grade: Grade): boolean => grade === 'good' || grade === 'very-good';
  const isBad = (grade: Grade): boolean => grade === 'bad' || grade === 'very-bad';
  const cutoffPairs: readonly Cutoffs[] = [
    DEFAULT_CUTOFFS,
    { upper: 2, lower: 0.5 },
    { upper: 1, lower: 1 },
    { upper: 0, lower: 0 },
    { upper: 1, lower: 4 },
  ];
  for (const pokemon of ['Fir/Fly[Ele]', 'Wat/Gro', 'Nor', 'Gho/Ste[Fig,Ice]'].map(P)) {
    for (const cutoffs of cutoffPairs) {
      const grades = pairingGrades(pokemon, cutoffs);
      const singles = grades.filter(({ pairing }) => pairing.type2 === undefined);
      const typesGraded = (matches: (grade: Grade) => boolean): readonly string[] =>
        singles.filter(({ grade }) => matches(grade)).map(({ pairing }) => pairing.type1.name);
      const lists = matchups(pokemon, cutoffs);
      expect(typesGraded(isGood)).toEqual(names(lists.good));
      expect(typesGraded(isBad)).toEqual(names(lists.bad));
      expect(grades.map(({ grade }) => isGood(grade))).toEqual(
        pairingCoverage([pokemon], cutoffs).map(({ memberIndexes }) => memberIndexes.length > 0),
      );
    }
  }
});
