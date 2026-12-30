import { expect, it } from 'vitest';
import type { Cutoffs } from './matchups';
import { DEFAULT_CUTOFFS } from './matchups';
import { parsePokemon as P, pokemonTypes } from './pokemon';
import { AllPairings, pairingCoverage, teamSummary, uniqueCounts } from './team';
import { names as n } from './test-support';

it('shows who covers each type and what nobody covers', () => {
  const team = teamSummary([P('Fir'), P('Wat/Gro')], DEFAULT_CUTOFFS);
  const covering = (name: string): readonly number[] | undefined =>
    team.coverage.find((c) => c.type.name === name)?.memberIndexes;
  expect(covering('Ste')).toEqual([0, 1]);
  expect(covering('Ele')).toEqual([1]);
  expect(n(team.uncovered)).toEqual(
    ['Nor', 'Wat', 'Fig', 'Gro', 'Fly', 'Psy', 'Gho', 'Dra', 'Dar', 'Fai'],
  );
});

function coveredBy(team: readonly string[], cutoffs: Cutoffs = DEFAULT_CUTOFFS) {
  const coverage = pairingCoverage(team.map(P), cutoffs);
  return (enemy: string): readonly number[] | undefined =>
    coverage.find(({ pairing }) => n(pokemonTypes(pairing)).join('/') === enemy)?.memberIndexes;
}

it('lists every single type and every pair once', () => {
  const keys = AllPairings.map((p) => [...n(pokemonTypes(p))].sort().join('/'));
  expect(new Set(keys).size).toBe(171);
  expect(keys).toHaveLength(171);
  expect(AllPairings.filter((p) => p.type2 === undefined)).toHaveLength(18);
});

it('covers a pair when the damage dealt beats the damage taken by more than the cutoff', () => {
  const by = coveredBy(['Fir']);
  // Deals 2 x 2 x 1.5 = 6, takes 0.5 x 1.5 = 0.75.
  expect(by('Gra/Bug')).toEqual([0]);
  // Water halves the damage dealt and hits back for 3.
  expect(by('Wat/Gra')).toEqual([]);
  // Deals 3, takes 1.5 from Normal rather than 0.75 from Grass: 2x.
  expect(by('Nor/Gra')).toEqual([]);
  expect(coveredBy(['Fir'], { upper: 1.9, lower: 0.5 })('Nor/Gra')).toEqual([0]);
});

it('counts a pair at exactly the cutoff', () => {
  expect(coveredBy(['Fir'], { upper: 2, lower: 0.5 })('Nor/Gra')).toEqual([0]);
  expect(coveredBy(['Fir'], { upper: 2.5, lower: 0.5 })('Nor/Gra')).toEqual([]);
});

it('counts immunity in pairs', () => {
  // Normal and Ghost cannot damage Normal/Ghost; Dark can damage it.
  expect(coveredBy(['Nor/Gho[Dar]'])('Nor/Gho')).toEqual([0]);
  // Neither side can damage the other.
  expect(coveredBy(['Nor'])('Gho')).toEqual([]);
});

it('agrees with the single-type summary at every cutoff tried', () => {
  const team = ['Fir/Fly[Gro]', 'Wat/Gro', 'Nor', 'Gho/Ste[Fig,Ice]'].map(P);
  for (const upper of [0, 1, 2, 3, 5]) {
    const cutoffs = { upper, lower: 0.5 };
    const singles = pairingCoverage(team, cutoffs).filter((c) => c.pairing.type2 === undefined);
    expect(singles.map((c) => c.memberIndexes)).toEqual(
      teamSummary(team, cutoffs).coverage.map((c) => c.memberIndexes),
    );
  }
});

it('counts what only one member covers, which is what the team would lose without it', () => {
  const team = ['Fir', 'Wat/Gro', 'Gra/Poi'].map(P);
  const covered = (members: typeof team): number =>
    pairingCoverage(members, DEFAULT_CUTOFFS).filter((c) => c.memberIndexes.length > 0).length;
  const counts = uniqueCounts(pairingCoverage(team, DEFAULT_CUTOFFS), team.length);
  expect(counts).toEqual(
    team.map((_, index) => covered(team) - covered(team.filter((__, i) => i !== index))),
  );
  expect(Math.min(...counts)).toBeGreaterThan(0);
  // Two of the same add nothing to each other.
  expect(uniqueCounts(pairingCoverage([P('Fir'), P('Fir')], DEFAULT_CUTOFFS), 2)).toEqual([0, 0]);
});
