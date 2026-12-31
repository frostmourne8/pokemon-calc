import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_GAME, findGame, GAMES } from '../../shared/games';
import { attackDetails, loadAttacks } from '../pokedex/attacks';
import { findPokemon, pokedexFor } from '../pokedex/pokedex';
import { evolutionsOf, evolve } from './evolve';
import { gameAttacks, withRealAttacks } from './pick-attacks';
import type { TeamMember } from './picks';
import { chosenGame, game, includeDlc, pickPokemon, resetPicks } from './picks';

async function play(id: string): Promise<void> {
  resetPicks();
  chosenGame.value = findGame(id) ?? DEFAULT_GAME;
  await loadAttacks(game.value);
}

function member(name: string): TeamMember {
  const entry = pokedexFor(game.value).find((one) => one.name === name);
  if (!entry) throw new Error(`No ${name}`);
  return { ...pickPokemon(entry), name };
}

const evolutions = (name: string): readonly string[] => evolutionsOf(member(name)).map((entry) => entry.name);

function evolveTo(from: TeamMember, name: string): TeamMember {
  const entry = evolutionsOf(from).find((one) => one.name === name);
  if (!entry) throw new Error(`No evolution to ${name}`);
  return evolve(from, entry);
}

describe('evolutionsOf', () => {
  it('gives only the next step, and each branch of it', async () => {
    await play('scarlet-violet');
    expect(evolutions('Gible')).toEqual(['Gabite']);
    expect(evolutions('Garchomp')).toEqual([]);
    expect(evolutions('Eevee')).toHaveLength(8);
    await play('sun-moon');
    expect(evolutions('Wurmple')).toEqual(['Silcoon', 'Cascoon']);
    expect(evolutions('Silcoon')).toEqual(['Beautifly']);
  });

  it('follows regional forms', async () => {
    await play('sword-shield');
    expect(evolutions('Galarian Meowth')).toEqual(['Perrserker']);
    expect(evolutions('Meowth')).toEqual(['Persian']);
  });

  it('leaves out forms that only last for a battle', async () => {
    await play('sun-moon');
    expect(evolutions('Charmeleon')).toEqual(['Charizard']);
    expect(evolutions('Darumaka')).toEqual(['Darmanitan']);
    await play('gen-2');
    expect(evolutions('Bayleef')).toEqual(['Meganium']);
  });

  it('goes by the game', async () => {
    await play('gen-1');
    expect(evolutions('Eevee')).toHaveLength(3);
    expect(evolutions('Golbat')).toEqual([]);
  });

  it('gives none for types alone', () => {
    expect(evolutionsOf({ type1: 'Fir', type2: null, attacks: [] })).toEqual([]);
  });
});

describe('evolve', () => {
  beforeEach(() => play('scarlet-violet'));

  const MOVESET = [
    { type: 'Gro', name: 'Bulldoze' },
    { type: 'Dra', name: 'Dragon Breath', filled: true },
    { type: 'Gro', name: 'Sand Attack', uncounted: true },
  ] as const;

  it('takes on the types and keeps the attacks', async () => {
    await play('sword-shield');
    const charmeleon = { ...member('Charmeleon'), attacks: ['Fir'], moveset: [{ type: 'Fir', name: 'Ember' }] } as const;
    const charizard = evolveTo(charmeleon, 'Charizard');
    expect(charizard).toEqual({
      ...member('Charizard'),
      attacks: ['Fir'],
      moveset: [{ type: 'Fir', name: 'Ember' }],
    });
    expect(charizard.type2).toBe('Fly');
    await play('scarlet-violet');
    const gabite = evolveTo({ ...member('Gible'), attacks: ['Gro', 'Dra'], moveset: MOVESET }, 'Gabite');
    expect(withRealAttacks(gabite).moveset).toEqual(MOVESET);
  });

  it('keeps those it has by default too', () => {
    const gible = member('Gible');
    expect(evolveTo(gible, 'Gabite').moveset).toEqual(withRealAttacks(gible).moveset);
  });

  it('keeps a nickname, but not the name of the Pokémon', () => {
    expect(evolveTo(member('Gible'), 'Gabite').name).toBe('Gabite');
    expect(evolveTo({ ...member('Gible'), name: 'Chompy' }, 'Gabite').name).toBe('Chompy');
    expect(evolveTo({ ...member('Gible'), name: '' }, 'Gabite').name).toBe('');
  });
});

it('never loses an attack, in any game', async () => {
  const lost: string[] = [];
  let count = 0;
  for (const { id } of GAMES) {
    await play(id);
    includeDlc.value = true;
    const attacks = gameAttacks.value;
    if (!attacks) throw new Error(`No attacks for ${id}`);
    for (const entry of pokedexFor(game.value)) {
      const known = attackDetails(attacks, entry.id)?.sections.flatMap((section) => section.attacks) ?? [];
      for (const next of evolutionsOf(pickPokemon(entry))) {
        count += 1;
        const names = new Set(
          attackDetails(attacks, next.id)?.sections.flatMap((section) => section.attacks.map(({ attack }) => attack.name)),
        );
        const learnable = findPokemon(next.id, game.value)?.learnable ?? [];
        for (const { attack } of known) if (!names.has(attack.name)) lost.push(`${id} ${next.name} ${attack.name}`);
        for (const type of entry.learnable) if (!learnable.includes(type)) lost.push(`${id} ${next.name} ${type}`);
      }
    }
  }
  expect(lost).toEqual([]);
  expect(count).toBeGreaterThan(2000);
}, 20_000);
