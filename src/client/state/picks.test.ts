import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_CUTOFFS } from '../../shared/matchups';
import type { TypeName } from '../../shared/types';
import type { Pick } from './picks';
import {
  addTeamMember,
  battleMember,
  cutoffs,
  EMPTY_PICK,
  pickToPokemon,
  pokemonMember,
  removeTeamMember,
  replaceTeam,
  resetCutoffs,
  resetPicks,
  setCutoff,
  team,
  toggleAttack,
  toggleType,
  updateTeamMember,
} from './picks';

const typed = (...names: readonly TypeName[]): Pick => names.reduce(toggleType, EMPTY_PICK);

beforeEach(resetPicks);

describe('toggleType', () => {
  it('fills the first slot, then the second; a third is ignored', () => {
    expect(typed('Fir')).toMatchObject({ type1: 'Fir', type2: null });
    expect(typed('Fir', 'Fly')).toMatchObject({ type1: 'Fir', type2: 'Fly' });
    expect(typed('Fir', 'Fly', 'Wat')).toMatchObject({ type1: 'Fir', type2: 'Fly' });
  });

  it('promotes the second type when the first is removed', () => {
    expect(typed('Fir', 'Fly', 'Fir')).toMatchObject({ type1: 'Fly', type2: null });
  });

  it('removes the second type', () => {
    expect(typed('Fir', 'Fly', 'Fly')).toMatchObject({ type1: 'Fir', type2: null });
  });
});

describe('toggleAttack', () => {
  const four = (['Wat', 'Gra', 'Ele', 'Ice'] as const).reduce(toggleAttack, typed('Fir'));

  it('ignores a fifth attack', () => {
    expect(toggleAttack(four, 'Bug').attacks).toEqual(['Wat', 'Gra', 'Ele', 'Ice']);
  });

  it('removes a chosen attack', () => {
    expect(toggleAttack(four, 'Gra').attacks).toEqual(['Wat', 'Ele', 'Ice']);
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

describe('cutoffs', () => {
  it.each(['', '-1', 'abc'])('rejects %j and keeps the last value', (text) => {
    expect(setCutoff('upper', '2')).toBe(true);
    expect(setCutoff('upper', text)).toBe(false);
    expect(cutoffs.value).toEqual({ ...DEFAULT_CUTOFFS, upper: 2 });
  });

  it('resets to the defaults', () => {
    setCutoff('lower', '1');
    resetCutoffs();
    expect(cutoffs.value).toEqual(DEFAULT_CUTOFFS);
  });
});

describe('team', () => {
  it('stops at six', () => {
    for (let i = 0; i < 7; i += 1) addTeamMember();
    expect(team.value).toHaveLength(6);
  });

  it('keeps the others in order when one is removed', () => {
    (['Fir', 'Wat', 'Gra'] as const).forEach((name, index) => {
      addTeamMember();
      updateTeamMember(index, typed(name));
    });
    removeTeamMember(1);
    expect(team.value.map((p) => p.type1)).toEqual(['Fir', 'Gra']);
  });
});

describe('the team member in battle', () => {
  beforeEach(() => {
    resetPicks();
    team.value = [typed('Fir'), typed('Wat'), typed('Gra')];
  });

  it('stays the same Pokémon when an earlier one is removed', () => {
    battleMember.value = 2;
    removeTeamMember(0);
    expect(battleMember.value).toBe(1);
    removeTeamMember(1);
    expect(battleMember.value).toBeNull();
  });

  it('is unaffected by removing a later one', () => {
    battleMember.value = 0;
    removeTeamMember(2);
    expect(battleMember.value).toBe(0);
  });

  it('stays the custom entry when a member is removed', () => {
    battleMember.value = 'custom';
    removeTeamMember(0);
    expect(battleMember.value).toBe('custom');
  });

  it('is cleared when the whole team is replaced', () => {
    battleMember.value = 1;
    replaceTeam([typed('Ice'), typed('Bug')]);
    expect(battleMember.value).toBeNull();
    expect(team.value).toHaveLength(2);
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
