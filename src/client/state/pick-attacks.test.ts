import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_GAME, findGame } from '../../shared/games';
import { names } from '../../shared/test-support';
import { loadAttacks } from '../pokedex/attacks';
import type { DexEntry } from '../pokedex/pokedex';
import { findPokemon } from '../pokedex/pokedex';
import { howToLearn, pickToPokemon, suggestedAttacks, typesToLearn, withLearned, withRealAttacks } from './pick-attacks';
import { attackOffers } from './attack-offers';
import type { Pick } from './picks';
import { weakNotes } from './weak-attacks';
import { chosenGame, chosenMaxLevel, cutoffs, game, pickPokemon, resetPicks } from './picks';

function entry(id: number): DexEntry {
  const found = findPokemon(id, game.value);
  if (!found) throw new Error(`No Pokémon ${id}`);
  return found;
}
const ROCKRUFF = 744;
const GARCHOMP = 445;
const attacksOf = (pick: Pick): readonly string[] => names(pickToPokemon(pick)?.attacks);

it('goes by types while the attacks are not there', () => {
  resetPicks();
  chosenGame.value = findGame('sun-moon') ?? DEFAULT_GAME;
  expect(attacksOf(pickPokemon(entry(ROCKRUFF)))).toEqual(['Roc']);
  const { typesFor, toPick } = suggestedAttacks(true);
  expect(typesFor(entry(ROCKRUFF))).toEqual(['Roc']);
  expect(toPick(entry(ROCKRUFF), ['Roc'])).toEqual({ ...pickPokemon(entry(ROCKRUFF)), attacks: ['Roc'] });
});

describe('with real attacks', () => {
  beforeEach(async () => {
    resetPicks();
    chosenGame.value = findGame('scarlet-violet') ?? DEFAULT_GAME;
    await loadAttacks(game.value);
  });

  it('counts the ones it starts with where none were chosen, its own type only if it has an attack of it', () => {
    chosenMaxLevel.value = 9;
    const rockruff = pickPokemon(entry(ROCKRUFF));
    expect(attacksOf(rockruff)).toEqual(['Nor']);
    chosenMaxLevel.value = 12;
    expect(attacksOf(rockruff)).toEqual(['Roc', 'Nor']);
  });

  it('counts only those that were chosen', () => {
    const chosen: Pick = { ...pickPokemon(entry(GARCHOMP)), attacks: ['Fir'], moveset: [{ type: 'Fir', name: 'Fire Fang' }] };
    expect(attacksOf(chosen)).toEqual(['Fir']);
  });

  it('gives a suggested Pokémon the types that are wanted, and what it starts with in the rest of its slots', () => {
    const { typesFor, toPick } = suggestedAttacks(true);
    const garchomp = entry(GARCHOMP);
    expect(typesFor(garchomp)).toEqual(expect.arrayContaining(['Dra', 'Gro', 'Fir', 'Ste']));
    const pick = toPick(garchomp, ['Fir', 'Ste']);
    expect(pick.attacks.toSorted()).toEqual(['Dra', 'Fir', 'Gro', 'Ste']);
    expect(pick.moveset?.every(({ name }) => name !== null)).toBe(true);
    // All of them can make way for one that you choose.
    expect(pick.moveset?.every(({ filled }) => filled)).toBe(true);
    expect(withRealAttacks(pick)).toEqual(pick);
  });

  it('counts what is learned by leveling up as its own, whatever the type, and what it is taught as extra', () => {
    const rockruff = entry(ROCKRUFF);
    // Bite and Crunch are learned by leveling up; Fire Fang takes a TM.
    expect(suggestedAttacks(false).typesFor(rockruff)).toEqual(['Nor', 'Roc', 'Dar']);
    expect(suggestedAttacks(true).typesFor(rockruff)).toEqual(expect.arrayContaining(['Nor', 'Roc', 'Dar', 'Fir']));
    const { moveset } = suggestedAttacks(false).toPick(rockruff, ['Dar']);
    // The strongest without a TM, and nothing from one in the other slots.
    expect(moveset?.map(({ name }) => name)).toEqual(['Stone Edge', 'Crunch', 'Tackle', 'Leer']);
  });

  it('keeps to the max level, though it takes extra ones at any, but none that it learns later', () => {
    const types = (useExtras: boolean): readonly string[] => suggestedAttacks(useExtras).typesFor(entry(ROCKRUFF));
    chosenMaxLevel.value = 9;
    expect(types(false)).toEqual(['Nor']);
    expect(types(true)).toContain('Fir');
    expect(types(true)).not.toContain('Roc');
    const pick = suggestedAttacks(true).toPick(entry(ROCKRUFF), ['Fir']);
    expect(pick.moveset?.map(({ name }) => name)).toContain('Fire Fang');
    // It joins the team with the same.
    expect(withRealAttacks(pick)).toEqual(pick);
    chosenMaxLevel.value = 20;
    expect(types(false)).toEqual(['Nor', 'Roc', 'Dar']);
    expect(suggestedAttacks(false).toPick(entry(ROCKRUFF), ['Dar']).moveset?.map(({ name }) => name)).toEqual(
      ['Rock Throw', 'Bite', 'Tackle', 'Leer'],
    );
  });

  it('counts tutors as extra too, the only way to be taught in Legends: Arceus', async () => {
    chosenGame.value = findGame('legends-arceus') ?? DEFAULT_GAME;
    await loadAttacks(game.value);
    const [own, all] = [false, true].map((useExtras) => suggestedAttacks(useExtras).typesFor(entry(25)));
    expect(all?.length).toBeGreaterThan(own?.length ?? 0);
  });

  it('knows which types a member can still learn by the max level, with or without being taught', () => {
    const rockruff = pickPokemon(entry(ROCKRUFF));
    expect(typesToLearn(rockruff, false)).toEqual(['Nor', 'Roc', 'Dar']);
    expect(typesToLearn(rockruff, true)).toContain('Fir');
    chosenMaxLevel.value = 9;
    expect(typesToLearn(rockruff, false)).toEqual(['Nor']);
    expect(typesToLearn(rockruff, true)).not.toContain('Roc');
    expect(typesToLearn({ type1: 'Roc', type2: null, attacks: [] }, true)).toBeNull();
  });

  it('teaches a member real attacks of the types, and says how it learns them', () => {
    chosenMaxLevel.value = 20;
    const rockruff = pickPokemon(entry(ROCKRUFF));
    const namesOf = (pick: Pick): readonly unknown[] => (pick.moveset ?? []).map(({ name }) => name);
    // Rock Throw, Tackle and two status moves to start with, of which the last makes way.
    expect(namesOf(withRealAttacks(rockruff))).toEqual(['Rock Throw', 'Tackle', 'Bite', 'Leer']);
    const taught = withLearned(rockruff, ['Roc', 'Nor', 'Dar', 'Fir'], true);
    expect(namesOf(taught)).toEqual(['Rock Throw', 'Tackle', 'Bite', 'Fire Fang']);
    // That is what it has from then on.
    expect(withRealAttacks(taught)).toEqual(taught);
    expect(howToLearn(rockruff, 'Bite', false)).toBe('Lv. 20');
    expect(howToLearn(rockruff, 'Fire Fang', true)).toBe('TM08');
    expect(howToLearn(rockruff, 'Fire Fang', false)).toBeNull();
  });
});

describe('weak attacks', () => {
  const CORVIKNIGHT = 823;
  const withDark = (dark: string): Pick => ({
    ...pickPokemon(entry(CORVIKNIGHT)),
    attacks: ['Dar', 'Fly'],
    moveset: [
      { type: 'Dar', name: dark },
      { type: 'Fly', name: 'Brave Bird' },
    ],
  });
  beforeEach(async () => {
    resetPicks();
    chosenGame.value = findGame('sword-shield') ?? DEFAULT_GAME;
    await loadAttacks(game.value);
  });

  it('are those that others beat wherever they are super effective', () => {
    expect([...weakNotes(pickToPokemon(withDark('Power Trip')))]).toEqual([
      [
        'Power Trip',
        'Weak: everywhere that Dark is super effective, another of its attacks does more, mostly Brave Bird.',
      ],
    ]);
    expect(weakNotes(pickToPokemon(withDark('Payback'))).size).toBe(0);
  });

  it('are not those that another one only beats somewhere', () => {
    const SEISMITOAD = 537;
    const moveset = [
      { type: 'Wat', name: 'Bubble Beam' },
      { type: 'Gro', name: 'Mud Shot' },
      { type: 'Fig', name: 'Drain Punch' },
      { type: 'Poi', name: 'Acid' },
    ] as const;
    const pick: Pick = { ...pickPokemon(entry(SEISMITOAD)), attacks: moveset.map(({ type }) => type), moveset };
    expect([...weakNotes(pickToPokemon(pick)).keys()]).toEqual([]);
  });

  it('promise less than strong ones of the same type', () => {
    cutoffs.value = { upper: 2, lower: 0.5 };
    const { offerFor } = attackOffers({ ...withDark('Power Trip'), attacks: ['Fly'], moveset: [{ type: 'Fly', name: 'Brave Bird' }] });
    expect(offerFor('Dar', 'Power Trip').good).toBeLessThan(offerFor('Dar', 'Payback').good);
    // Even once it has the type.
    expect(attackOffers(withDark('Power Trip')).offerFor('Dar', 'Payback').good).toBeGreaterThan(0);
  });
});
