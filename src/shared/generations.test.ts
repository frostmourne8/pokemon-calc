import { describe, expect, it } from 'vitest';
import { battleSummary } from './battle';
import { pairingGrades } from './grades';
import { addedCoverage, bestAttacks, DEFAULT_CUTOFFS, defences } from './matchups';
import { buildOpponent, buildPokemon } from './pokemon';
import { pairingCoverage, pairingsIn, teamSummary } from './team';
import { names } from './test-support';
import type { Generation, Type } from './types';
import { chartFor, effectiveness } from './types';

function typeIn(generation: Generation, name: string): Type {
  const type = chartFor(generation).find(name);
  if (!type) throw new Error(`${name} is not in Gen ${generation}`);
  return type;
}

const times = (generation: Generation, attack: string, target: string): number =>
  effectiveness(typeIn(generation, attack), typeIn(generation, target));

describe('type charts by generation', () => {
  it('has only the types of the generation', () => {
    expect(chartFor(1).types).toHaveLength(15);
    expect(chartFor(2).types).toHaveLength(17);
    expect(chartFor(5).find('Fai')).toBeUndefined();
    expect(chartFor(6).types).toHaveLength(18);
    expect(chartFor(9)).toBe(chartFor(6));
  });

  it('uses the matchups of the generation', () => {
    expect([times(1, 'Gho', 'Psy'), times(2, 'Gho', 'Psy')]).toEqual([0, 2]);
    expect([times(1, 'Bug', 'Poi'), times(2, 'Bug', 'Poi')]).toEqual([2, 0.5]);
    expect([times(1, 'Poi', 'Bug'), times(2, 'Poi', 'Bug')]).toEqual([2, 1]);
    expect([times(1, 'Ice', 'Fir'), times(2, 'Ice', 'Fir')]).toEqual([1, 0.5]);
    expect([times(5, 'Gho', 'Ste'), times(6, 'Gho', 'Ste')]).toEqual([0.5, 1]);
    expect([times(5, 'Dar', 'Ste'), times(6, 'Dar', 'Ste')]).toEqual([0.5, 1]);
  });

  it('measures a Pokémon against the types of its own generation', () => {
    const fire = buildPokemon(typeIn(1, 'Fir'), undefined, []);
    expect(defences(fire).flatMap(({ types }) => types)).toHaveLength(15);
    expect(pairingGrades(fire, DEFAULT_CUTOFFS)).toHaveLength(120);
    expect(pairingCoverage([], DEFAULT_CUTOFFS, pairingsIn(chartFor(5)))).toHaveLength(153);
    expect(teamSummary([], DEFAULT_CUTOFFS, chartFor(5)).uncovered).toHaveLength(17);
  });
});

describe('attacks a Pokémon can learn', () => {
  const water = typeIn(9, 'Wat');
  const ice = typeIn(9, 'Ice');

  it('fills free slots only with own types it can learn', () => {
    expect(names(buildPokemon(water, ice, [], [ice]).attacks)).toEqual(['Ice']);
    expect(names(buildOpponent(water, ice, [], [ice]).attacks)).toEqual(['Ice']);
  });

  it('counts as doing no damage without any attack', () => {
    const helpless = buildPokemon(water, undefined, [], []);
    expect(helpless.attacks).toEqual([]);
    expect(bestAttacks([], helpless, helpless)).toEqual({ types: [], multiplier: 0 });
  });

  it('limits what is worth adding and the best possible attack', () => {
    const pokemon = buildPokemon(water, undefined, [], [water, ice]);
    const suggested = addedCoverage(pokemon, { upper: 1, lower: 0.5 }).map(({ attack }) => attack);
    expect(names(suggested)).toEqual(['Ice']);
    const dragonFlying = buildPokemon(typeIn(9, 'Dra'), typeIn(9, 'Fly'), []);
    expect(names(battleSummary(pokemon, dragonFlying).best.types)).toEqual(['Ice']);
    const waterOnly = buildPokemon(water, undefined, [], [water]);
    expect(names(battleSummary(waterOnly, dragonFlying).best.types)).toEqual(['Wat']);
  });
});
