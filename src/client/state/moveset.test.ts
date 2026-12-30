import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_GAME, findGame } from '../../shared/games';
import { names } from '../../shared/test-support';
import type { TypeName } from '../../shared/types';
import type { AttackDetails } from '../pokedex/attacks';
import { attackDetails, loadAttacks } from '../pokedex/attacks';
import { findPokemon } from '../pokedex/pokedex';
import type { Move } from './moveset';
import { addMove } from './moveset';
import type { Pick } from './picks';
import { chosenGame, chosenMaxLevel, game, pickPokemon, resetPicks, toggleAttack, toggleType, withAttackTypes } from './picks';
import { pickToPokemon } from './pick-attacks';
import { canChoose, chooseMove, realAttacks, removeMove, sameMoves } from './real-attacks';

const GARCHOMP = 445;
const ELECTRODE = 101;
const PIKACHU = 25;
const MAGIKARP = 129;
const SPRIGATITO = 906;
const ROCKRUFF = 744;

beforeEach(() => {
  resetPicks();
  chosenGame.value = findGame('scarlet-violet') ?? DEFAULT_GAME;
});

async function real(id: number): Promise<{ readonly pick: Pick; readonly details: AttackDetails }> {
  const entry = findPokemon(id, game.value);
  const details = attackDetails(await loadAttacks(game.value), id);
  if (!entry || !details) throw new Error(`No Pokémon ${id}`);
  return { pick: pickPokemon(entry), details };
}
const namesOf = ({ moveset }: Pick): readonly (string | null)[] => (moveset ?? []).map(({ name }) => name);
const typesOf = ({ moveset }: Pick): readonly string[] => (moveset ?? []).map(({ type }) => type ?? '');
const usedBy = (pick: Pick): readonly string[] => names(pickToPokemon(pick)?.attacks);
const move = (type: TypeName, name: string): Move => ({ type, name });

/** Leaves it only these attacks of a type. */
function withOnly(details: AttackDetails, type: TypeName, ...kept: readonly string[]): AttackDetails {
  return {
    ...details,
    sections: details.sections.map((section) => ({
      ...section,
      attacks: section.attacks.filter(({ attack }) => attack.type !== type || kept.includes(attack.name)),
    })),
  };
}

describe('the attacks a Pokémon starts with', () => {
  /** With its level, or null for a TM or another way. */
  const ways = (details: AttackDetails): readonly { readonly name: string; readonly level: number | null }[] =>
    details.sections.flatMap(({ attacks }) => attacks.map(({ attack, level }) => ({ name: attack.name, level })));

  it('are of four types, its own first, each the strongest it can have', async () => {
    const { pick, details } = await real(GARCHOMP);
    const filled = realAttacks(pick, details);
    // Its Attack is far higher, so Outrage beats Draco Meteor.
    expect(namesOf(filled).slice(0, 2)).toEqual(['Outrage', 'Earthquake']);
    expect(new Set(typesOf(filled)).size).toBe(4);
    expect(namesOf(filled)).toHaveLength(4);
  });

  it('count at half their power if they need a turn to recharge', async () => {
    const { pick, details } = await real(GARCHOMP);
    // Not Giga Impact, whose 150 counts as 75, but a weaker one that can be used every turn.
    expect(namesOf(realAttacks(pick, details))).toContain('Take Down');
    // Still there where nothing else comes close.
    expect(namesOf(realAttacks(pick, withOnly(details, 'Nor', 'Tackle', 'Giga Impact')))).toContain('Giga Impact');
  });

  it('count at half their power if they charge up first', async () => {
    const { pick, details } = await real(GARCHOMP);
    // 80 for Dig counts as 40.
    expect(namesOf(realAttacks(pick, withOnly(details, 'Gro', 'Dig', 'Bulldoze')))).toContain('Bulldoze');
    expect(namesOf(realAttacks(pick, withOnly(details, 'Gro', 'Dig', 'Sand Tomb')))).toContain('Dig');
  });

  it('knock out the user only for want of anything else of the type', async () => {
    const { pick, details } = await real(ELECTRODE);
    expect(namesOf(realAttacks(pick, details))).not.toContain('Explosion');
    expect(namesOf(realAttacks(pick, withOnly(details, 'Nor', 'Explosion', 'Tackle')))).toContain('Tackle');
    expect(namesOf(realAttacks(pick, withOnly(details, 'Nor', 'Explosion', 'Self-Destruct')))).toContain('Explosion');
  });

  it('are only those learned by the max level, leaving slots free for want of more', async () => {
    const { pick, details } = await real(GARCHOMP);
    chosenMaxLevel.value = 20;
    const filled = realAttacks(pick, details);
    expect(namesOf(filled)).toEqual(['Dragon Breath', 'Bulldoze', 'Crunch', 'Tackle']);
    for (const name of namesOf(filled)) {
      expect(ways(details).some((way) => way.name === name && way.level !== null && way.level <= 20)).toBe(true);
    }
    chosenMaxLevel.value = 45;
    expect(namesOf(realAttacks(pick, details)).slice(0, 2)).toEqual(['Dragon Claw', 'Bulldoze']);
    const magikarp = await real(MAGIKARP);
    chosenMaxLevel.value = 5;
    expect(namesOf(realAttacks(magikarp.pick, magikarp.details)).length).toBeLessThan(2);
  });

  it('end with status moves where there are slots left, soonest first', async () => {
    const { pick, details } = await real(SPRIGATITO);
    chosenMaxLevel.value = 9;
    const filled = realAttacks(pick, details);
    expect(namesOf(filled)).toEqual(['Leafage', 'Scratch', 'Bite', 'Tail Whip']);
    expect(usedBy(filled)).toEqual(['Gra', 'Nor', 'Dar']);
    // It is the first to make way.
    expect(namesOf(chooseMove(filled, move('Bug', 'U-turn')))).toEqual(['Leafage', 'Scratch', 'Bite', 'U-turn']);
    chosenMaxLevel.value = 5;
    expect(namesOf(realAttacks(pick, details))).toEqual(['Leafage', 'Scratch', 'Tail Whip']);
  });

  it('fill the slots around attack types that were chosen', async () => {
    const { pick, details } = await real(SPRIGATITO);
    chosenMaxLevel.value = 9;
    const filled = realAttacks({ ...pick, attacks: ['Dar'] }, details);
    expect(namesOf(filled)).toEqual(['Leafage', 'Bite', 'Scratch', 'Tail Whip']);
    // Only what was chosen has to stay.
    expect(filled.moveset?.map((one) => one.filled === true)).toEqual([true, false, true, true]);
  });

  it('may be ones it is taught, for a type that was chosen', async () => {
    const { pick, details } = await real(PIKACHU);
    chosenMaxLevel.value = 1;
    // It learns nothing of the type by itself, and nobody knows when it could get the TM.
    const filled = realAttacks({ ...pick, attacks: ['Fig'] }, details);
    expect(filled.moveset?.find(({ type }) => type === 'Fig')?.name).toBeTruthy();
  });

  it('are never beyond the max level, even for a type that was chosen', async () => {
    // Its first Rock attack comes at level 12.
    const { pick, details } = await real(ROCKRUFF);
    chosenMaxLevel.value = 9;
    const suggested: Pick = { ...pick, attacks: ['Roc'] };
    const inRange = ['Tackle', 'Leer', 'Sand Attack', 'Double Team'];
    expect(namesOf(realAttacks(suggested, details))).toEqual(inRange);
    // Where the type is one of its attacks, there is none to name.
    const typed: Pick = { ...suggested, moveset: [{ type: 'Roc', name: null }] };
    expect(realAttacks(typed, details).moveset).toEqual(typed.moveset);
    // One that was chosen by name stays.
    const named: Pick = { ...suggested, moveset: [move('Roc', 'Stone Edge')] };
    expect(namesOf(realAttacks(named, details))).toEqual(['Stone Edge']);
    chosenMaxLevel.value = 12;
    expect(namesOf(realAttacks(suggested, details))[0]).toBe('Rock Throw');
    expect(namesOf(realAttacks(typed, details))).toEqual(['Rock Throw']);
  });

  it('make way for chosen ones, the last first, but chosen ones do not', async () => {
    const { pick, details } = await real(GARCHOMP);
    const start = realAttacks(pick, details);
    const [first, second] = namesOf(start);
    const picked = [move('Fir', 'Fire Fang'), move('Ste', 'Iron Head')].reduce(chooseMove, start);
    expect(namesOf(picked)).toEqual([first, second, 'Iron Head', 'Fire Fang']);
    const four = [move('Roc', 'Stone Edge'), move('Wat', 'Surf')].reduce(chooseMove, picked);
    expect(namesOf(four).toSorted()).toEqual(['Fire Fang', 'Iron Head', 'Stone Edge', 'Surf']);
    expect(canChoose(four, move('Ele', 'Thunder Fang'))).toBe(false);
    expect(canChoose(four, move('Wat', 'Liquidation'))).toBe(true);
  });

  it('stay as chosen, with a real one for each that only had a type', async () => {
    const { pick, details } = await real(GARCHOMP);
    const chosen: Pick = { ...pick, attacks: ['Fir'], moveset: [move('Fir', 'Fire Fang'), { type: 'Fir', name: null }] };
    const filled = realAttacks(chosen, details);
    expect(typesOf(filled)).toEqual(['Fir', 'Fir']);
    expect(namesOf(filled)[0]).toBe('Fire Fang');
    expect(namesOf(filled)[1]).not.toBeNull();
    expect(namesOf(filled)[1]).not.toBe('Fire Fang');
    expect(usedBy(filled)).toEqual(['Fir']);
    expect(realAttacks({ ...pick, moveset: [] }, details).moveset).toEqual([]);
  });
});

describe('adding an attack', () => {
  const full = [move('Dra', 'A'), move('Dra', 'B'), move('Gro', 'C'), move('Gro', 'D')];
  it('takes a free slot, then the place of one of its type, then that of a type there twice', () => {
    expect(addMove(full.slice(0, 2), move('Dra', 'E'))).toEqual([...full.slice(0, 2), move('Dra', 'E')]);
    expect(addMove(full, move('Dra', 'E'))?.map(({ name }) => name)).toEqual(['A', 'E', 'C', 'D']);
    expect(addMove(full, move('Fir', 'E'))?.map(({ name }) => name)).toEqual(['A', 'B', 'C', 'E']);
  });

  it('is not possible when four types are in use, except of one of them', () => {
    const four = [move('Dra', 'A'), move('Gro', 'B'), move('Fir', 'C'), move('Ice', 'D')];
    expect(addMove(four, move('Ele', 'E'))).toBeNull();
    expect(addMove(four, move('Ice', 'E'))?.map(({ name }) => name)).toEqual(['A', 'B', 'C', 'E']);
  });

  it('counts for its type, and no longer once taken out', async () => {
    const { pick, details } = await real(GARCHOMP);
    const filled = realAttacks(pick, details);
    const added = chooseMove(filled, move('Fir', 'Fire Fang'));
    expect(usedBy(added)).toContain('Fir');
    const without = chooseMove(added, move('Fir', 'Fire Fang'));
    expect(without.moveset).toHaveLength(3);
    expect(usedBy(without)).not.toContain('Fir');
    expect(sameMoves(without, filled)).toBe(false);
    expect(removeMove(removeMove(removeMove(without, 0), 0), 0)).toMatchObject({ attacks: [], moveset: [] });
  });

  it('does not bring back own types that were taken out', () => {
    const pick: Pick = { type1: 'Dra', type2: 'Gro', attacks: ['Fir'], moveset: [move('Fir', 'Fire Fang')], species: GARCHOMP };
    expect(usedBy(pick)).toEqual(['Fir']);
  });
});

describe('choosing types for one with real attacks', () => {
  const pick: Pick = {
    type1: 'Dra',
    type2: 'Gro',
    attacks: ['Dra', 'Gro', 'Fir'],
    moveset: [move('Dra', 'Dragon Claw'), move('Gro', 'Dig'), move('Gro', 'Earthquake'), move('Fir', 'Fire Fang')],
    species: GARCHOMP,
  };
  it('changes only what it has to', () => {
    expect(toggleAttack(pick, 'Roc').moveset).toEqual([pick.moveset?.[0], pick.moveset?.[1], { type: 'Roc', name: null }, pick.moveset?.[3]]);
    expect(toggleAttack(pick, 'Fir')).toMatchObject({ attacks: ['Dra', 'Gro'], moveset: pick.moveset?.slice(0, 3) });
    expect(withAttackTypes(pick, ['Fir', 'Dra', 'Roc']).moveset).toEqual([pick.moveset?.[0], pick.moveset?.[3], { type: 'Roc', name: null }]);
  });

  it('fills a gap with an own type', () => {
    const none: Pick = { ...pick, attacks: ['Fir'], moveset: [move('Fir', 'Fire Fang')] };
    expect(toggleAttack(none, 'Fir').attacks.toSorted()).toEqual(['Dra', 'Gro']);
  });

  it('leaves its old own types behind when it becomes a custom entry', () => {
    expect(toggleType(pick, 'Dra')).toEqual({ type1: 'Gro', type2: null, attacks: ['Fir'] });
  });
});

describe('moves that do no damage by type', () => {
  const dance: Move = { type: 'Nor', name: 'Swords Dance', uncounted: true };
  const roost: Move = { type: 'Fly', name: 'Roost', uncounted: true };

  it('take a slot but do not count', async () => {
    const { pick, details } = await real(GARCHOMP);
    const filled = realAttacks(pick, details);
    const next = realAttacks(chooseMove(filled, dance), details);
    expect(next.moveset).toHaveLength(4);
    expect(namesOf(next)).toContain('Swords Dance');
    expect(next.attacks).toHaveLength(3);
    expect(usedBy(next)).toEqual(next.attacks);
    expect(chooseMove(next, dance).moveset).toHaveLength(3);
  });

  it('go when the Pokémon cannot learn them in the chosen game', async () => {
    const { pick, details } = await real(GARCHOMP);
    const wrong: Pick = { ...pick, moveset: [{ type: 'Gra', name: 'Spore', uncounted: true }] };
    expect(realAttacks(wrong, details).moveset).toEqual([]);
  });

  it('neither make way for attacks nor count as one of their type', () => {
    const set: readonly Move[] = [move('Dra', 'A'), move('Gro', 'B'), dance, { ...dance, name: 'Growl' }];
    expect(addMove(set, move('Nor', 'E'))).toBeNull();
    expect(addMove(set, roost)).toBeNull();
    expect(addMove([move('Dra', 'A'), move('Dra', 'B'), dance, move('Gro', 'C')], roost)?.map(({ name }) => name))
      .toEqual(['A', 'Roost', 'Swords Dance', 'C']);
  });

  it('stay when types are chosen, unless there is no other room', () => {
    const pick: Pick = {
      type1: 'Dra', type2: 'Gro', attacks: ['Dra'], species: GARCHOMP,
      moveset: [move('Dra', 'A'), dance, roost],
    };
    // Its other own type doesn't push anything out.
    expect(namesOf(toggleAttack(pick, 'Fir'))).toEqual(['A', 'Swords Dance', 'Roost', null]);
    expect(toggleAttack(pick, 'Fir').attacks).toEqual(['Dra', 'Fir']);
    expect(withAttackTypes(pick, ['Dra', 'Fir', 'Roc'])).toMatchObject({ attacks: ['Dra', 'Roc', 'Fir'] });
    expect(namesOf(withAttackTypes(pick, ['Dra', 'Fir', 'Roc']))).toContain('Swords Dance');
  });
});
