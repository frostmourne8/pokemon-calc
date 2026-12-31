import { describe, expect, it } from 'vitest';
import {
  addedCoverage,
  attackGroups,
  attackMultiplier,
  bestAttacks,
  DEFAULT_CUTOFFS,
  defences,
  matchupRatio,
  isGoodMatchup,
  leanOf,
  matchups,
  ratioGroups,
  usedMatchup,
  weaknessOf,
  withStrengths,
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
    expect(n(matchups(P('Poi'), DEFAULT_CUTOFFS).bad)).toContain('Gro');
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

describe('withStrengths', () => {
  const ENEMIES = [P('Poi'), P('Fir'), P('Poi/Fir'), P('Nor')];
  /** Its own Ground attack is 3x against Poison and Fire, and 6x against both. */
  const golett = (
    mudSlap: number | null,
    takeDown: number | null,
    enemies = ENEMIES,
  ): ReturnType<typeof withStrengths> =>
    withStrengths(
      P('Gro[Gro,Nor]'),
      {
        ...(mudSlap !== null && { Gro: { name: 'Mud-Slap', strength: mudSlap } }),
        ...(takeDown !== null && { Nor: { name: 'Take Down', strength: takeDown } }),
      },
      enemies,
    );

  it('finds an attack that another one beats wherever it is super effective', () => {
    // 60 against 90 at best.
    expect(golett(10, 90).weak).toEqual({ Gro: 'Nor' });
  });

  it('finds none if it is worth using anywhere', () => {
    // 60 against 90, but 120 against 90 for Poison/Fire.
    expect(golett(20, 90).weak).toEqual({});
    expect(golett(20, 90, [P('Poi'), P('Fir')]).weak).toEqual({ Gro: 'Nor' });
  });

  it('takes at least 25% more damage', () => {
    // 72 against 90, then 75 against 90.
    expect(golett(12, 90).weak).toEqual({ Gro: 'Nor' });
    expect(golett(12.5, 90).weak).toEqual({});
  });

  it('counts different attacks that beat it in different places, and names the one that does so most', () => {
    const attacks = { Gro: { name: 'a', strength: 10 }, Wat: { name: 'b', strength: 60 }, Nor: { name: 'c', strength: 60 } };
    // Water does 60 to Electric and 15 to Dragon/Electric, where Normal does 60.
    const enemies = [P('Ele'), P('Ele/Fir'), P('Ele/Dra')];
    const pokemon = P('Nor[Gro,Wat,Nor]');
    expect(withStrengths(pokemon, attacks, enemies).weak).toMatchObject({ Gro: 'Nor' });
    expect(withStrengths(P('Psy[Gro,Wat]'), attacks, [P('Ele/Dra')]).weak).toEqual({ Gro: 'Wat' });
    expect(withStrengths(P('Psy[Gro,Wat]'), { ...attacks, Wat: { name: 'b', strength: 40 } }, enemies).weak).toEqual({});
  });

  it('finds none where a strength is not known, or that is never super effective', () => {
    expect(golett(null, 90).weak).toEqual({});
    expect(golett(10, null).weak).toEqual({});
    expect(golett(90, 1).weak).toEqual({});
  });

  it('makes what rests on a weak attack weak', () => {
    const poison = P('Poi');
    expect(weaknessOf(golett(10, 90), poison, DEFAULT_CUTOFFS)).toEqual({
      attack: T('Gro'),
      multiplier: 3,
      better: T('Nor'),
      betterMultiplier: 1,
    });
    expect(isGoodMatchup(golett(10, 90), poison, DEFAULT_CUTOFFS)).toBe(false);
    expect(usedMatchup(golett(10, 90), poison, DEFAULT_CUTOFFS)).toBeLessThan(3);
    expect(weaknessOf(golett(10, 90), P('Nor'), DEFAULT_CUTOFFS)).toBeNull();
  });

  it('lets any other attack count wherever its type is good, though another one does more there', () => {
    expect(weaknessOf(golett(20, 90), P('Poi'), DEFAULT_CUTOFFS)).toBeNull();
    expect(isGoodMatchup(golett(20, 90), P('Poi'), DEFAULT_CUTOFFS)).toBe(true);
    expect(isGoodMatchup(P('Gro[Gro,Nor]'), P('Poi'), DEFAULT_CUTOFFS)).toBe(true);
  });
});

describe('what a matchup leans on', () => {
  it.each([
    // An ordinary matchup is 1.5 each way: an attack of its own type that does normal damage.
    ['Wat', 'Fir', 'balanced'], // 3 / 0.75
    ['Fir', 'Gra', 'balanced'], // 3 / 0.75
    ['Ele', 'Wat/Fly', 'offense'], // 6 / 1.5
    ['Ste/Dra', 'Gra', 'defense'], // 1.5 / 0.375
    ['Dar', 'Psy', 'defense'], // Immune
    // Twice as far from ordinary is enough.
    ['Fir', 'Gra/Bug', 'offense'], // 6 / 0.75
    ['Ele/Ste', 'Fly', 'defense'], // 3 / 0.375
  ] as const)('%s against %s: %s', (pokemon, enemy, lean) => {
    expect(leanOf(P(pokemon), P(enemy))).toBe(lean);
  });

  it('goes by the attacks each side has', () => {
    expect(leanOf(P('Ste/Dra[Fir]'), P('Gra/Ice'))).toBe('offense'); // 6 / 0.75, and not 4 / 0.75
    expect(leanOf(P('Fir'), P('Gra[Wat]'))).toBe('offense'); // 3 / 2
  });
});
