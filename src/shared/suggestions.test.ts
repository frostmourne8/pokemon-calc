import { describe, expect, it } from 'vitest';
import { DEFAULT_CUTOFFS, isGoodMatchup } from './matchups';
import type { Pokemon } from './pokemon';
import { buildPokemon } from './pokemon';
import { gapFinder, gapFinders, moreAttacks } from './suggestions';
import { AllPairings, pairingCoverage } from './team';
import { names } from './test-support';
import type { Type } from './types';
import { AllTypes, toType } from './types';

const types = (...list: readonly string[]): readonly Type[] => list.map(toType);

const LOW_CUTOFFS = { upper: 1.5, lower: 0.5 };

describe('gapFinder', () => {
  it('finds the same for several lists at once as for each alone', () => {
    const lists = [AllPairings.slice(0, 60), AllPairings.slice(40), []];
    const strengths = Object.fromEntries(AllTypes.map(({ name }, i) => [name, { name, strength: 20 + ((i * 37) % 90) }]));
    for (const known of [undefined, { strengths, fillers: types('Nor', 'Fir', 'Wat', 'Dar', 'Ice', 'Gro') }]) {
      const learnable = types('Nor', 'Fir', 'Wat', 'Dar', 'Ice', 'Gro');
      const together = gapFinders(lists, LOW_CUTOFFS, { pairings: AllPairings })(types('Wat', 'Dar'), learnable, [], known);
      const alone = lists.map((gaps) =>
        gapFinder(gaps, LOW_CUTOFFS, { pairings: AllPairings })(types('Wat', 'Dar'), learnable, [], known),
      );
      expect(together.map(({ filled }) => filled)).toEqual(alone.map(({ filled }) => filled));
    }
  });

  it('picks the attacks that turn the most gaps good', () => {
    const gaps = [
      buildPokemon(toType('Gra'), toType('Ste'), []),
      buildPokemon(toType('Dra'), toType('Fly'), []),
    ];
    const fill = gapFinder(gaps, LOW_CUTOFFS);
    const result = fill(types('Fir'), types('Nor', 'Fir', 'Ice'));
    expect(names(result.attacks)).toEqual(['Fir', 'Ice']);
    expect(result.filled).toBe(2);
  });

  it('has nothing to offer when no attack helps', () => {
    const gaps = [buildPokemon(toType('Gho'), undefined, [])];
    expect(gapFinder(gaps, DEFAULT_CUTOFFS)(types('Nor'), types('Nor'))).toEqual({
      attacks: [],
      filled: 0,
      common: 0,
      coversRequired: true,
    });
  });

  it('agrees with the matchup rules, and no other four attacks do better', () => {
    const cutoffs = LOW_CUTOFFS;
    const own = types('Dra', 'Gro');
    const learnable = types('Nor', 'Fir', 'Wat', 'Gro', 'Dra', 'Roc', 'Ste');
    const { attacks, filled } = gapFinder(AllPairings, cutoffs)(own, learnable);
    const count = (chosen: readonly Type[]): number => {
      const pokemon = { type1: toType('Dra'), type2: toType('Gro'), attacks: chosen };
      return AllPairings.filter((pairing) => isGoodMatchup(pokemon, pairing, cutoffs)).length;
    };
    expect(attacks.length).toBeLessThanOrEqual(4);
    expect(count(attacks)).toBe(filled);
    const allFours = learnable.flatMap((a, i) =>
      learnable.slice(i + 1).flatMap((b, j) =>
        learnable
          .slice(i + j + 2)
          .flatMap((c, k) => learnable.slice(i + j + k + 3).map((d) => [a, b, c, d])),
      ),
    );
    expect(allFours).toHaveLength(35);
    expect(Math.max(...allFours.map(count))).toBe(filled);
  });

  it('never picks more than four or an attack that adds nothing', () => {
    const { attacks, filled } = gapFinder(AllPairings, LOW_CUTOFFS)(types('Nor'), AllTypes);
    expect(attacks).toHaveLength(4);
    for (const attack of attacks) {
      const rest = attacks.filter((other) => other !== attack);
      expect(gapFinder(AllPairings, LOW_CUTOFFS)(types('Nor'), rest).filled).toBeLessThan(filled);
    }
  });

  it('fills common gaps first when asked, then as many others as it can', () => {
    const common = new Set(AllPairings.filter((_, i) => i % 3 === 0));
    const learnable = types('Nor', 'Fir', 'Wat', 'Gro', 'Dra', 'Roc', 'Ste', 'Ice', 'Bug');
    const own = types('Dra', 'Gro');
    const overall = gapFinder(AllPairings, LOW_CUTOFFS, { common })(own, learnable);
    const commonFirst = gapFinder(AllPairings, LOW_CUTOFFS, { common, commonFirst: true })(own, learnable);
    const onlyCommon = gapFinder([...common], LOW_CUTOFFS)(own, learnable);
    expect(commonFirst.common).toBe(onlyCommon.filled);
    expect(commonFirst.common).toBeGreaterThanOrEqual(overall.common);
    expect(commonFirst.filled).toBeLessThanOrEqual(overall.filled);
    // The choice of what counts as common changes nothing unless it comes first.
    expect(overall.attacks).toEqual(gapFinder(AllPairings, LOW_CUTOFFS)(own, learnable).attacks);
  });

  it('covers a required combination whenever it can, then as many gaps as it can', () => {
    const own = types('Dra', 'Gro');
    const pokemon = { type1: toType('Dra'), type2: toType('Gro') };
    const learnable = types('Nor', 'Fir', 'Wat', 'Gro', 'Dra', 'Roc', 'Ste', 'Ice', 'Bug');
    const best = gapFinder(AllPairings, LOW_CUTOFFS)(own, learnable);
    const covers = (attacks: readonly Type[], required: Pokemon): boolean =>
      attacks.length > 0 && isGoodMatchup({ ...pokemon, attacks }, required, LOW_CUTOFFS);
    let changed = 0;
    for (const required of AllPairings) {
      const result = gapFinder(AllPairings, LOW_CUTOFFS, { required })(own, learnable);
      const possible = learnable.some((attack) => covers([attack], required));
      expect(result.coversRequired).toBe(possible);
      expect(covers(result.attacks, required)).toBe(possible);
      if (!possible || covers(best.attacks, required)) expect(result.filled).toBe(best.filled);
      else changed += 1;
      expect(result.filled).toBeLessThanOrEqual(best.filled);
    }
    expect(changed).toBeGreaterThan(0);
  });

  it('does not count a required combination that is not a gap', () => {
    const steel = buildPokemon(toType('Ste'), undefined, []);
    const grass = buildPokemon(toType('Gra'), undefined, []);
    const common = new Set([steel, grass]);
    const find = gapFinder([grass], LOW_CUTOFFS, { common, required: steel });
    expect(find(types('Fir'), types('Fir'))).toMatchObject({ filled: 1, common: 1, coversRequired: true });
    expect(gapFinder([], LOW_CUTOFFS, { required: steel })(types('Fir'), types('Fir'))).toMatchObject({
      filled: 0,
      coversRequired: true,
    });
  });
});

describe('moreAttacks', () => {
  const poke = (type1: string, type2: string | undefined, ...attacks: readonly string[]): Pokemon =>
    buildPokemon(toType(type1), type2 === undefined ? undefined : toType(type2), types(...attacks));
  const coveredBy = (team: readonly Pokemon[]): number =>
    pairingCoverage(team, LOW_CUTOFFS).filter(({ memberIndexes }) => memberIndexes.length > 0).length;
  const upgrade = (
    team: readonly Pokemon[],
    index: number,
    extras: readonly Type[],
  ): ReturnType<typeof moreAttacks> =>
    moreAttacks(team, index, { extras, choices: AllTypes, pairings: AllPairings, cutoffs: LOW_CUTOFFS });

  it('counts what the whole team gains, keeps chosen extras and cannot be beaten', () => {
    const team = [poke('Fir', 'Fly', 'Ele'), poke('Wat', 'Gro'), poke('Gra', undefined)];
    const [first, ...others] = team;
    const result = upgrade(team, 0, types('Ele'));
    const after = (...attacks: readonly Type[]): number =>
      coveredBy([buildPokemon(toType('Fir'), toType('Fly'), attacks), ...others]);
    expect(first).toBeTruthy();
    expect(names(result.attacks)).toContain('Ele');
    expect(result.attacks.length).toBeLessThanOrEqual(4);
    expect(result.filled).toBeGreaterThan(0);
    expect(after(...result.attacks) - coveredBy(team)).toBe(result.filled);
    const best = Math.max(
      ...AllTypes.flatMap((a, i) =>
        AllTypes.slice(i + 1).flatMap((b, j) =>
          AllTypes.slice(i + j + 2).map((c) => after(toType('Ele'), a, b, c)),
        ),
      ),
    );
    expect(after(...result.attacks)).toBe(best);
  });

  it('drops attacks that need not stay only for want of room, and counts those that do stay', () => {
    const member = { ...poke('Nor', undefined), attacks: types('Nor', 'Fir', 'Ele') };
    const options = { choices: types('Nor'), pairings: AllPairings, cutoffs: LOW_CUTOFFS };
    const one = moreAttacks([member], 0, { ...options, extras: types('Roc') });
    expect(names(one.attacks).toSorted()).toEqual(['Ele', 'Fir', 'Nor', 'Roc']);
    expect(one.dropped).toEqual([]);
    expect(coveredBy([{ ...member, attacks: one.attacks }]) - coveredBy([member])).toBe(one.filled);
    const two = moreAttacks([member], 0, { ...options, extras: types('Roc', 'Ice') });
    expect(two.attacks).toHaveLength(4);
    expect(names(two.dropped)).toEqual(['Ele']);
  });

  it('says what is new and which own types make way', () => {
    const team = [poke('Fir', 'Fly', 'Ele', 'Ice')];
    const { attacks, added, dropped } = upgrade(team, 0, types('Ele', 'Ice'));
    const before = names(team[0]?.attacks ?? []);
    const after = names(buildPokemon(toType('Fir'), toType('Fly'), attacks).attacks);
    expect(names(added)).toEqual(after.filter((name) => !before.includes(name)));
    expect(names(dropped)).toEqual(before.filter((name) => !after.includes(name)));
    expect(names(dropped).every((name) => ['Fir', 'Fly'].includes(name))).toBe(true);
  });

  it('has nothing to add when four extras are chosen', () => {
    const extras = ['Ele', 'Ice', 'Gro', 'Fig'];
    const result = upgrade([poke('Fir', undefined, ...extras)], 0, types(...extras));
    expect(result).toMatchObject({ filled: 0, common: 0, added: [], dropped: [] });
  });
});
