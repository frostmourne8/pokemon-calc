import { describe, expect, it } from 'vitest';
import { DEFAULT_CUTOFFS, isGoodMatchup } from './matchups';
import { buildPokemon } from './pokemon';
import { gapFinder } from './suggestions';
import { AllPairings } from './team';
import { names } from './test-support';
import type { Type } from './types';
import { AllTypes, toType } from './types';

const types = (...list: readonly string[]): readonly Type[] => list.map(toType);

const LOW_CUTOFFS = { upper: 1.5, lower: 0.5 };

describe('gapFinder', () => {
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
    expect(gapFinder(gaps, DEFAULT_CUTOFFS)(types('Nor'), types('Nor'))).toEqual({ attacks: [], filled: 0 });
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
});
