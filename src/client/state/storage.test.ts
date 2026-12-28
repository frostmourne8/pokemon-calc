// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findGame, mainGameOf } from '../../shared/games';
import { DEFAULT_CUTOFFS } from '../../shared/matchups';
import type { Pick } from './picks';
import {
  attackLookup,
  battleLeft,
  battleMember,
  battleRight,
  cutoffs,
  EMPTY_PICK,
  chosenGame,
  includeDlc,
  opponentPick,
  pokemonMember,
  pokemonPick,
  pokemonView,
  suggestExtras,
  suggestionGoal,
  suggestionView,
  resetPicks,
  team,
} from './picks';
import { loadPicks, startSavingPicks, STORAGE_KEY } from './storage';

const FIRE: Pick = { type1: 'Fir', type2: null, attacks: ['Ele'] };
const VALID = {
  version: 1,
  pokemon: FIRE,
  battleLeft: FIRE,
  battleRight: EMPTY_PICK,
  team: [FIRE],
  cutoffs: { upper: 2, lower: 1 },
  attackLookup: { attack: 'Wat', countEnemy: true },
};

beforeEach(() => {
  localStorage.clear();
  resetPicks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function expectDefaults(): void {
  expect(pokemonPick.value).toEqual(EMPTY_PICK);
  expect(team.value).toEqual([]);
  expect(cutoffs.value).toEqual(DEFAULT_CUTOFFS);
}

describe('saving and loading', () => {
  it('keeps picks, team, cutoffs and attack lookup', () => {
    const stop = startSavingPicks();
    pokemonPick.value = FIRE;
    battleLeft.value = FIRE;
    battleRight.value = { ...FIRE, type2: 'Fly' };
    team.value = [{ ...FIRE, name: 'Blaze' }, EMPTY_PICK];
    cutoffs.value = { upper: 2, lower: 1 };
    attackLookup.value = { attack: 'Wat', countEnemy: true };
    stop();
    resetPicks();

    loadPicks();

    expect(pokemonPick.value).toEqual(FIRE);
    expect(battleLeft.value).toEqual(FIRE);
    expect(battleRight.value).toEqual({ ...FIRE, type2: 'Fly' });
    expect(team.value).toEqual([{ ...FIRE, name: 'Blaze' }, EMPTY_PICK]);
    expect(cutoffs.value).toEqual({ upper: 2, lower: 1 });
    expect(attackLookup.value).toEqual({ attack: 'Wat', countEnemy: true });
  });

  it('loads a valid save', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(VALID));
    loadPicks();
    expect(pokemonPick.value).toEqual(FIRE);
  });
});

describe('the team member in battle', () => {
  it('is kept', () => {
    const stop = startSavingPicks();
    team.value = [FIRE];
    battleMember.value = 0;
    stop();
    resetPicks();
    loadPicks();
    expect(battleMember.value).toBe(0);
  });

  it('can be the custom entry', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...VALID, battleMember: 'custom' }));
    loadPicks();
    expect(battleMember.value).toBe('custom');
  });

  it.each([undefined, null, 5, -1, 0.5, 'x'])('is nobody when saved as %s', (saved) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...VALID, battleMember: saved }));
    loadPicks();
    expect(team.value).toEqual([FIRE]);
    expect(battleMember.value).toBeNull();
  });
});

describe('the team member on the Pokémon tab', () => {
  it('is kept', () => {
    const stop = startSavingPicks();
    team.value = [FIRE];
    pokemonMember.value = 0;
    stop();
    resetPicks();
    expect(pokemonMember.value).toBe('custom');
    loadPicks();
    expect(pokemonMember.value).toBe(0);
  });

  it.each([undefined, null, 5, 'x'])('is the custom entry when saved as %s', (saved) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...VALID, pokemonMember: saved }));
    loadPicks();
    expect(team.value).toEqual([FIRE]);
    expect(pokemonMember.value).toBe('custom');
  });
});

describe('the opponent on the Pokémon tab', () => {
  it('is kept, with the view', () => {
    const stop = startSavingPicks();
    opponentPick.value = FIRE;
    pokemonView.value = 'opponent';
    stop();
    resetPicks();
    expect(opponentPick.value).toEqual(EMPTY_PICK);
    loadPicks();
    expect(opponentPick.value).toEqual(FIRE);
    expect(pokemonView.value).toBe('opponent');
  });

  it.each([undefined, null, 'x', { type1: 'Fire' }])(
    'starts empty, keeping the rest, when saved as %o',
    (saved) => {
      const save = { ...VALID, opponent: saved, pokemonView: saved };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
      loadPicks();
      expect(team.value).toEqual([FIRE]);
      expect(opponentPick.value).toEqual(EMPTY_PICK);
      expect(pokemonView.value).toBe('own');
    },
  );
});

describe('what suggestions go by', () => {
  it('is kept, and is total coverage when missing or unknown', () => {
    const stop = startSavingPicks();
    suggestionGoal.value = 'common';
    stop();
    resetPicks();
    expect(suggestionGoal.value).toBe('total');
    loadPicks();
    expect(suggestionGoal.value).toBe('common');
    for (const saved of [undefined, 'x']) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...VALID, suggestionGoal: saved }));
      loadPicks();
      expect(suggestionGoal.value).toBe('total');
    }
  });
});

describe('whether suggestions use extra attacks', () => {
  it('is kept, and they do unless saved otherwise', () => {
    const stop = startSavingPicks();
    suggestExtras.value = false;
    stop();
    resetPicks();
    expect(suggestExtras.value).toBe(true);
    loadPicks();
    expect(suggestExtras.value).toBe(false);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(VALID));
    loadPicks();
    expect(suggestExtras.value).toBe(true);
  });
});

describe('which suggestions show', () => {
  it('is kept, and is teammates when missing', () => {
    const stop = startSavingPicks();
    suggestionView.value = 'attacks';
    stop();
    resetPicks();
    expect(suggestionView.value).toBe('teammates');
    loadPicks();
    expect(suggestionView.value).toBe('attacks');
    localStorage.setItem(STORAGE_KEY, JSON.stringify(VALID));
    loadPicks();
    expect(suggestionView.value).toBe('teammates');
  });
});

describe('unusable saved data', () => {
  it.each([
    ['broken JSON', '{bad'],
    ['null', 'null'],
    ['another version', '{"version":99}'],
    ['an unknown type', JSON.stringify({ ...VALID, battleLeft: { ...FIRE, type1: 'Fire' } })],
    ['the same type twice', JSON.stringify({ ...VALID, pokemon: { ...FIRE, type2: 'Fir' } })],
    ['a second type alone', JSON.stringify({ ...VALID, pokemon: { ...EMPTY_PICK, type2: 'Fir' } })],
    [
      'five attacks',
      JSON.stringify({
        ...VALID,
        pokemon: { ...FIRE, attacks: ['Fir', 'Wat', 'Gra', 'Ele', 'Ice'] },
      }),
    ],
    ['seven members', JSON.stringify({ ...VALID, team: Array.from({ length: 7 }, () => FIRE) })],
    ['a name that is not text', JSON.stringify({ ...VALID, team: [{ ...FIRE, name: 5 }] })],
    [
      'a name over 30 characters',
      JSON.stringify({ ...VALID, team: [{ ...FIRE, name: 'x'.repeat(31) }] }),
    ],
    ['a negative cutoff', JSON.stringify({ ...VALID, cutoffs: { upper: -1, lower: 0.5 } })],
  ])('falls back to defaults for %s', (_, saved) => {
    localStorage.setItem(STORAGE_KEY, saved);
    loadPicks();
    expectDefaults();
  });

  it('does not throw when storage is blocked', () => {
    const blocked = (): never => {
      throw new Error('blocked');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
    loadPicks();
    const stop = startSavingPicks();
    pokemonPick.value = FIRE;
    stop();
    expect(pokemonPick.value).toEqual(FIRE);
  });
});

describe('another browser tab', () => {
  function saveFromAnotherTab(saved: string): void {
    localStorage.setItem(STORAGE_KEY, saved);
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: saved }));
  }

  it('shares its changes, so a later change here keeps them', () => {
    const stop = startSavingPicks();
    saveFromAnotherTab(JSON.stringify(VALID));
    expect(team.value).toEqual([FIRE]);

    pokemonPick.value = EMPTY_PICK;
    stop();
    resetPicks();
    loadPicks();
    expect(team.value).toEqual([FIRE]);
  });

  it('is ignored when its data is unusable or saving has stopped', () => {
    const stop = startSavingPicks();
    saveFromAnotherTab('{bad');
    expectDefaults();
    stop();
    saveFromAnotherTab(JSON.stringify(VALID));
    expectDefaults();
  });
});

describe('real Pokémon and generation', () => {
  it('keeps them, starting at the latest generation for older saves', () => {
    const garchomp: Pick = { type1: 'Dra', type2: 'Gro', attacks: ['Fir'], species: 445 };
    const stop = startSavingPicks();
    pokemonPick.value = garchomp;
    chosenGame.value = mainGameOf(4);
    stop();
    resetPicks();
    loadPicks();
    expect(pokemonPick.value).toEqual(garchomp);
    expect(chosenGame.value).toBe(mainGameOf(4));

    localStorage.setItem(STORAGE_KEY, JSON.stringify(VALID));
    loadPicks();
    expect(chosenGame.value).toBe(mainGameOf(9));
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...VALID, generation: 40 }));
    loadPicks();
    expect(chosenGame.value).toBe(mainGameOf(9));
  });

  it('ignores a save with a broken Pokémon number', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...VALID, pokemon: { ...FIRE, species: 'Garchomp' } }),
    );
    loadPicks();
    expectDefaults();
  });
});

describe('the game', () => {
  it('is kept', () => {
    const arceus = findGame('legends-arceus');
    const stop = startSavingPicks();
    if (arceus) chosenGame.value = arceus;
    includeDlc.value = true;
    stop();
    resetPicks();
    expect(chosenGame.value).toBe(mainGameOf(9));
    loadPicks();
    expect(chosenGame.value).toBe(arceus);
    expect(includeDlc.value).toBe(true);
  });

  it('is the main one of the generation in saves from before there were games', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...VALID, generation: 8 }));
    loadPicks();
    expect(chosenGame.value).toBe(findGame('sword-shield'));
  });

  it('has no DLC in saves from before there was a choice', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(VALID));
    includeDlc.value = true;
    loadPicks();
    expect(includeDlc.value).toBe(false);
  });

  it('is the default when unknown', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...VALID, game: 'pinball' }));
    loadPicks();
    expect(chosenGame.value).toBe(mainGameOf(9));
  });
});
