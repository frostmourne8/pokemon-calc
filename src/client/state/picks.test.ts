import { beforeEach, describe, expect, it } from 'vitest';
import type { TypeName } from '../../shared/types';
import type { Pick } from './picks';
import { pickToPokemon } from './pick-attacks';
import {
  addToTeam,
  EMPTY_PICK,
  pokemonMember,
  removeTeamMember,
  replaceTeam,
  resetPicks,
  team,
  toggleAttack,
} from './picks';

const typed = (...names: readonly TypeName[]): Pick => ({ ...EMPTY_PICK, type1: names[0] ?? null, type2: names[1] ?? null });

beforeEach(resetPicks);

describe('toggleAttack', () => {
  const four = (['Wat', 'Gra', 'Ele', 'Ice'] as const).reduce(toggleAttack, typed('Fir'));

  it('ignores a fifth attack', () => {
    expect(toggleAttack(four, 'Bug').attacks).toEqual(['Wat', 'Gra', 'Ele', 'Ice']);
  });

  it('removes a chosen attack', () => {
    expect(toggleAttack(four, 'Gra').attacks).toEqual(['Wat', 'Ele', 'Ice']);
  });

  it('gives up an own type to make room, but never another extra', () => {
    const full: Pick = { type1: 'Fir', type2: 'Gho', attacks: ['Fir', 'Gho', 'Gro', 'Psy'] };
    const five = toggleAttack(full, 'Ice');
    expect(five.attacks).toEqual(['Fir', 'Gro', 'Psy', 'Ice']);
    const six = toggleAttack(five, 'Wat');
    expect(six.attacks).toEqual(['Gro', 'Psy', 'Ice', 'Wat']);
    expect(toggleAttack(six, 'Bug')).toBe(six);
  });
});

describe('pickToPokemon', () => {
  it('gives no Pokémon without a type', () => {
    expect(pickToPokemon({ ...EMPTY_PICK, attacks: ['Fir'] })).toBeNull();
  });

  it('fills free attack slots with own types', () => {
    const pokemon = pickToPokemon({ type1: 'Poi', type2: 'Dra', attacks: ['Ele'] });
    expect(pokemon?.attacks.map((a) => a.name)).toEqual(['Ele', 'Poi', 'Dra']);
  });
});

describe('team', () => {
  it('stops at six', () => {
    for (let i = 0; i < 7; i += 1) addToTeam(EMPTY_PICK);
    expect(team.value).toHaveLength(6);
  });

  it('keeps the others in order when one is removed', () => {
    (['Fir', 'Wat', 'Gra'] as const).forEach((name) => {
      addToTeam(typed(name));
    });
    removeTeamMember(1);
    expect(team.value.map((p) => p.type1)).toEqual(['Fir', 'Gra']);
  });
});

describe('the member shown on the Pokémon tab', () => {
  beforeEach(() => {
    team.value = [EMPTY_PICK, { ...EMPTY_PICK, type1: 'Fir' }, { ...EMPTY_PICK, type1: 'Wat' }];
  });

  it('stays the same Pokémon when an earlier one is removed, or else the custom entry', () => {
    pokemonMember.value = 2;
    removeTeamMember(0);
    expect(pokemonMember.value).toBe(1);
    removeTeamMember(1);
    expect(pokemonMember.value).toBe('custom');
  });

  it('becomes the custom entry when the whole team is replaced', () => {
    pokemonMember.value = 1;
    replaceTeam([EMPTY_PICK, EMPTY_PICK]);
    expect(pokemonMember.value).toBe('custom');
  });
});
