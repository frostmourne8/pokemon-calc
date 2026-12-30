import { beforeEach, describe, expect, it } from 'vitest';
import { mainGameOf, withDlc } from '../../shared/games';
import { names } from '../../shared/test-support';
import { findPokemon } from '../pokedex/pokedex';
import type { Pick } from './picks';
import { pickToPokemon } from './pick-attacks';
import {
  currentPick,
  editMember,
  EMPTY_PICK,
  chosenGame,
  pickPokemon,
  pickToOpponent,
  includeDlc,
  resetPicks,
  toggleAttack,
  toggleType,
} from './picks';

beforeEach(() => {
  resetPicks();
  // The longer lists have more to go wrong.
  includeDlc.value = true;
});

function real(id: number): Pick {
  const entry = findPokemon(id, withDlc(mainGameOf(9)));
  if (!entry) throw new Error(`No Pokémon ${id}`);
  return pickPokemon(entry);
}

const GARCHOMP = 445;
const CLEFAIRY = 35;
const MAGIKARP = 129;
const DITTO = 132;

describe('a real Pokémon', () => {
  it('brings its types and what it can learn', () => {
    const pick = real(GARCHOMP);
    expect(pick).toEqual({ type1: 'Dra', type2: 'Gro', attacks: [], species: GARCHOMP });
    expect(names(pickToPokemon(pick)?.learnable)).toContain('Fir');
    expect(names(pickToPokemon(pick)?.attacks)).toEqual(['Dra', 'Gro']);
  });

  it('becomes a custom entry when its types are changed, but not its attacks', () => {
    expect(toggleAttack(real(GARCHOMP), 'Fir').species).toBe(GARCHOMP);
    expect(toggleType(real(GARCHOMP), 'Gro')).toEqual({ type1: 'Dra', type2: null, attacks: [] });
  });

  it('has the types and attacks of the chosen generation, without changing the pick', () => {
    chosenGame.value = mainGameOf(5);
    const pick = { ...real(CLEFAIRY), attacks: ['Fai', 'Ele'] as const };
    expect(currentPick(pick)).toMatchObject({
      pick: { type1: 'Nor', type2: null, attacks: ['Ele'] },
      problem: null,
    });
    expect(pick.attacks).toEqual(['Fai', 'Ele']);
    chosenGame.value = mainGameOf(1);
    expect(names(pickToPokemon(real(MAGIKARP))?.attacks)).toEqual([]);
  });

  it('is left out where it does not exist', () => {
    chosenGame.value = mainGameOf(3);
    expect(currentPick(real(GARCHOMP)).problem).toBe("Garchomp isn't in Gen 3");
    expect(pickToPokemon(real(GARCHOMP))).toBeNull();
    expect(pickToOpponent(real(GARCHOMP))).toBeNull();
  });

  it('may have no attack that counts', () => {
    expect(pickToOpponent(real(DITTO))?.attacks).toEqual([]);
  });
});

describe('a custom entry', () => {
  it('is left out when the generation lacks one of its types', () => {
    chosenGame.value = mainGameOf(5);
    const pick: Pick = { type1: 'Fai', type2: 'Fir', attacks: ['Fai', 'Wat'] };
    expect(currentPick(pick)).toEqual({
      pick: { type1: 'Fir', type2: null, attacks: ['Wat'] },
      problem: "Fairy isn't in Gen 5",
    });
    expect(pickToPokemon(pick)).toBeNull();
    expect(currentPick(EMPTY_PICK).problem).toBeNull();
  });
});

describe('editMember', () => {
  it('names a member after the Pokémon chosen for it', () => {
    expect(editMember({ ...EMPTY_PICK, name: 'Rex' }, real(GARCHOMP))).toEqual({
      ...real(GARCHOMP),
      name: 'Garchomp',
    });
  });

  it('drops that name with the Pokémon, but keeps a nickname', () => {
    const custom = toggleType(real(GARCHOMP), 'Gro');
    expect(editMember({ ...real(GARCHOMP), name: 'Garchomp' }, custom)).toEqual(custom);
    expect(editMember({ ...real(GARCHOMP), name: 'Rex' }, custom)).toEqual({ ...custom, name: 'Rex' });
    expect(editMember({ ...real(GARCHOMP), name: 'Rex' }, toggleAttack(real(GARCHOMP), 'Fir')).name).toBe('Rex');
  });
});
