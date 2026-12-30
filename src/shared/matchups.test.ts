import { describe, expect, it } from 'vitest';
import {
  addedCoverage,
  attackGroups,
  attackMultiplier,
  bestAttacks,
  DEFAULT_CUTOFFS,
  defences,
  matchupRatio,
  matchups,
  ratioGroups,
} from './matchups';
import { parsePokemon as P } from './pokemon';
import { names as n } from './test-support';
import { toType as T } from './types';

describe('attackMultiplier', () => {
  it('applies the same-type bonus against one or two defending types', () => {
    expect(attackMultiplier(T('Fir'), P('Fir'), P('Gra'))).toBe(3);
    expect(attackMultiplier(T('Fir'), P('Fir'), P('Gra/Nor'))).toBe(3);
  });

  it('multiplies both defending types, with no bonus for other types', () => {
    expect(attackMultiplier(T('Fir'), P('Wat'), P('Gra/Ste'))).toBe(4);
  });
});

describe('matchupRatio', () => {
  it('tells even, immune, invincible and stalemate apart', () => {
    expect(matchupRatio(1.5, 1.5)).toBe(1);
    expect(matchupRatio(0, 3)).toBe(0);
    expect(matchupRatio(3, 0)).toBe(Infinity);
    expect(matchupRatio(0, 0)).toBeNull();
  });
});

describe('matchups', () => {
  it('counts even matchups and stalemates as neither good nor bad', () => {
    expect(matchups(P('Nor'), DEFAULT_CUTOFFS)).toEqual({ good: [], bad: [] });
  });

  it('includes a ratio of exactly the good cutoff, but not of the bad one', () => {
    // Fire deals Grass 3 and takes 0.75; it deals Ground 1.5 and takes 3.
    const at = matchups(P('Fir'), { upper: 4, lower: 0.5 });
    expect(n(at.good)).toContain('Gra');
    expect(n(at.bad)).not.toContain('Gro');
    const past = matchups(P('Fir'), { upper: 4.5, lower: 0.6 });
    expect(n(past.good)).not.toContain('Gra');
    expect(n(past.bad)).toContain('Gro');
  });

  it('finds good and bad matchups for a single type', () => {
    const { good, bad } = matchups(P('Fir'), DEFAULT_CUTOFFS);
    expect(n(good)).toEqual(['Gra', 'Ice', 'Bug', 'Ste']);
    expect(n(bad)).toEqual(['Wat', 'Roc']);
  });

  it('finds good and bad matchups for two types', () => {
    const { good, bad } = matchups(P('Wat/Gro'), DEFAULT_CUTOFFS);
    expect(n(good)).toEqual(['Fir', 'Ele', 'Poi', 'Roc', 'Ste']);
    expect(n(bad)).toEqual(['Gra']);
  });

  it('counts a type you cannot damage as bad', () => {
    expect(n(matchups(P('Ele'), DEFAULT_CUTOFFS).bad)).toContain('Gro');
  });

  it('lets good win when the cutoffs overlap', () => {
    const { good, bad } = matchups(P('Fir'), { upper: 0.1, lower: 10 });
    expect(good.filter((type) => bad.includes(type))).toEqual([]);
  });
});

describe('bestAttacks', () => {
  it('reports the true multiplier when every attack is resisted', () => {
    const report = bestAttacks([T('Nor')], P('Nor'), P('Roc/Ste'));
    expect(n(report.types)).toEqual(['Nor']);
    expect(report.multiplier).toBe(0.375);
  });
});

describe('addedCoverage', () => {
  it('lists only attacks that add a good matchup', () => {
    expect(addedCoverage(P('Fir'), DEFAULT_CUTOFFS)).toEqual([]);
    const added = addedCoverage(P('Fir'), { upper: 2.5, lower: 0.5 });
    expect(added.map((c) => [c.attack.name, n(c.targets)])).toEqual([
      ['Wat', ['Fir']],
      ['Poi', ['Fai']],
      ['Gro', ['Fir']],
      ['Roc', ['Fir']],
      ['Ste', ['Fai']],
    ]);
  });
});

describe('groups', () => {
  it('orders defences from weakest to immune', () => {
    const groups = defences(P('Wat/Gro'));
    expect(groups[0]).toEqual({ value: 4, types: [T('Gra')] });
    expect(groups.at(-1)).toEqual({ value: 0, types: [T('Ele')] });
  });

  it('groups damage dealt, best first', () => {
    const groups = attackGroups(P('Fir'), [T('Fir')]);
    expect(groups.map((g) => g.value)).toEqual([3, 1.5, 0.75]);
    expect(n(groups[0]?.types)).toEqual(['Gra', 'Ice', 'Bug', 'Ste']);
  });

  it('puts matchups where neither side can do damage last', () => {
    const groups = ratioGroups(P('Nor'), [T('Nor')]);
    expect(groups.at(-1)).toEqual({ value: null, types: [T('Gho')] });
  });
});
