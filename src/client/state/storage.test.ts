// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Game } from '../../shared/games';
import { findGame, mainGameOf } from '../../shared/games';
import { DEFAULT_CUTOFFS } from '../../shared/matchups';
import type { Pick } from './picks';
import {
  battleLeft,
  battleMember,
  battleRight,
  cutoffs,
  EMPTY_PICK,
  chooseGame,
  chosenGame,
  includeDlc,
  pokemonMember,
  pokemonPick,
  suggestCaught,
  chosenMaxLevel,
  suggestExtras,
  suggestionGoal,
  suggestionView,
  resetPicks,
  team,
} from './picks';
import { currentSave, loadPicks, startSavingPicks, STORAGE_KEY } from './storage';

const FIRE: Pick = { type1: 'Fir', type2: null, attacks: ['Ele'] };
const VALID = {
  version: 1,
  pokemon: FIRE,
  battleLeft: FIRE,
  battleRight: EMPTY_PICK,
  team: [FIRE],
  cutoffs: { upper: 2, lower: 1 },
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

describe('a save from a game that is no longer in the app', () => {
  it('keeps every team, with the default game on show', () => {
    const own = { ...FIRE, name: 'Own' };
    const save = { ...VALID, game: 'champions', battleMember: 0, otherTeams: { 'scarlet-violet': [own], 'gen-1': [FIRE] } };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    loadPicks();
    expect(chosenGame.value.id).toBe('scarlet-violet');
    expect(team.value).toEqual([own]);
    expect(currentSave().otherTeams).toEqual({ 'gen-1': [FIRE], champions: [FIRE] });
  });
});

describe('saving and loading', () => {
  it('keeps picks, team and cutoffs', () => {
    const stop = startSavingPicks();
    pokemonPick.value = FIRE;
    battleLeft.value = FIRE;
    battleRight.value = { ...FIRE, type2: 'Fly' };
    team.value = [{ ...FIRE, name: 'Blaze' }, EMPTY_PICK];
    cutoffs.value = { upper: 2, lower: 1 };
    stop();
    resetPicks();

    loadPicks();

    expect(pokemonPick.value).toEqual(FIRE);
    expect(battleLeft.value).toEqual(FIRE);
    expect(battleRight.value).toEqual({ ...FIRE, type2: 'Fly' });
    expect(team.value).toEqual([{ ...FIRE, name: 'Blaze' }, EMPTY_PICK]);
    expect(cutoffs.value).toEqual({ upper: 2, lower: 1 });
  });

  it('loads a valid save', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(VALID));
    loadPicks();
    expect(pokemonPick.value).toEqual(FIRE);
  });
});

it('loads saves from when one attack type could be looked up', () => {
  const attackLookup = { attack: 'Wat', countEnemy: true };
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...VALID, attackLookup }));
  loadPicks();
  expect(team.value).toEqual([FIRE]);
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

describe('whether suggestions must be caught', () => {
  it('is kept, and they need not be unless saved otherwise', () => {
    const stop = startSavingPicks();
    suggestCaught.value = true;
    stop();
    resetPicks();
    expect(suggestCaught.value).toBe(false);
    loadPicks();
    expect(suggestCaught.value).toBe(true);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(VALID));
    loadPicks();
    expect(suggestCaught.value).toBe(false);
  });
});

describe('the highest level for suggestions', () => {
  it('is kept, and there is none when missing or impossible', () => {
    const stop = startSavingPicks();
    chosenMaxLevel.value = 25;
    stop();
    resetPicks();
    expect(chosenMaxLevel.value).toBeNull();
    loadPicks();
    expect(chosenMaxLevel.value).toBe(25);
    for (const wrong of [undefined, 0, 101, 2.5, '20']) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...VALID, suggestMaxLevel: wrong }));
      loadPicks();
      expect(chosenMaxLevel.value).toBeNull();
    }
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

describe('the team for each game', () => {
  const gameCalled = (id: string): Game => {
    const found = findGame(id);
    if (!found) throw new Error(`No game ${id}`);
    return found;
  };
  const SWORD = gameCalled('sword-shield');
  const SCARLET = gameCalled('scarlet-violet');
  const ARCEUS = gameCalled('legends-arceus');
  const WATER: Pick = { type1: 'Wat', type2: null, attacks: [] };

  it('comes and goes with the game', () => {
    team.value = [FIRE];
    chooseGame(SWORD);
    expect(chosenGame.value).toBe(SWORD);
    expect(team.value).toEqual([]);
    team.value = [WATER, WATER];
    chooseGame(SCARLET);
    expect(team.value).toEqual([FIRE]);
    chooseGame(SWORD);
    expect(team.value).toEqual([WATER, WATER]);
  });

  it('stays when the same game is chosen or its DLC is included', () => {
    team.value = [FIRE];
    battleMember.value = 0;
    chooseGame(SCARLET);
    includeDlc.value = true;
    expect(team.value).toEqual([FIRE]);
    expect(battleMember.value).toBe(0);
  });

  it('stays empty once emptied', () => {
    team.value = [FIRE];
    chooseGame(SWORD);
    chooseGame(SCARLET);
    team.value = [];
    chooseGame(SWORD);
    chooseGame(SCARLET);
    expect(team.value).toEqual([]);
  });

  it('leaves nobody of the other team chosen, but keeps custom entries', () => {
    team.value = [FIRE];
    battleMember.value = 0;
    pokemonMember.value = 0;
    chooseGame(SWORD);
    expect([battleMember.value, pokemonMember.value]).toEqual([null, 'custom']);
    battleMember.value = 'custom';
    chooseGame(SCARLET);
    expect(battleMember.value).toBe('custom');
  });

  it('is kept for all of them', () => {
    const stop = startSavingPicks();
    team.value = [{ ...FIRE, name: 'Blaze' }];
    chooseGame(SWORD);
    team.value = [WATER];
    chooseGame(ARCEUS);
    stop();
    resetPicks();
    chooseGame(SWORD);
    expect(team.value).toEqual([]);

    loadPicks();
    expect(chosenGame.value).toBe(ARCEUS);
    expect(team.value).toEqual([]);
    chooseGame(SWORD);
    expect(team.value).toEqual([WATER]);
    chooseGame(SCARLET);
    expect(team.value).toEqual([{ ...FIRE, name: 'Blaze' }]);
  });

  it('is only for the game that was chosen in saves from when there was one team', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...VALID, game: 'sword-shield' }));
    loadPicks();
    expect(team.value).toEqual([FIRE]);
    chooseGame(SCARLET);
    expect(team.value).toEqual([]);
    chooseGame(SWORD);
    expect(team.value).toEqual([FIRE]);
  });

  it.each([
    [undefined, []],
    [null, []],
    ['x', []],
    [[], []],
    [{ 'sword-shield': [{ type1: 'Fire' }], 'legends-arceus': [WATER] }, [WATER]],
    [{ 'sword-shield': 5, 'legends-arceus': [WATER] }, [WATER]],
  ])(
    'keeps the rest when those for other games are saved as %o',
    (otherTeams, kept) => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...VALID, otherTeams }));
      loadPicks();
      expect(team.value).toEqual([FIRE]);
      chooseGame(SWORD);
      expect(team.value).toEqual([]);
      chooseGame(ARCEUS);
      expect(team.value).toEqual(kept);
    },
  );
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

it('still loads saves from when the Pokémon tab had an opponent view', () => {
  pokemonPick.value = { type1: 'Fir', type2: null, attacks: [] };
  const old = { ...currentSave(), opponent: { type1: 'Wat', type2: null, attacks: [] }, pokemonView: 'opponent' };
  resetPicks();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(old));
  loadPicks();
  expect(pokemonPick.value.type1).toBe('Fir');
});

it('still loads teams from when attacks had one name for each type', () => {
  const old = { type1: 'Dra', type2: 'Gro', attacks: ['Fir'], moves: { Fir: 'Fire Fang' }, species: 445 };
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...VALID, pokemon: old }));
  loadPicks();
  expect(pokemonPick.value).toMatchObject({ species: 445, attacks: ['Fir'] });
});

it('keeps chosen attacks, and turns down a save where they make no sense', () => {
  const moveset = [
    { type: 'Fir', name: 'Fire Fang' },
    { type: 'Fir', name: null },
    { type: 'Nor', name: 'Swords Dance', uncounted: true, filled: true },
    { type: null, name: 'Curse', uncounted: true },
  ];
  const pokemon = { type1: 'Dra', type2: 'Gro', attacks: ['Fir'], moveset, species: 445 };
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...VALID, pokemon }));
  loadPicks();
  expect(pokemonPick.value).toEqual(pokemon);
  const wrong = [[{ type: 'Fir', name: 'Ember' }, { type: null, name: 'Curse' }], [{ type: 'Fir', name: 5 }], [{ type: 'Wat', name: 'Surf' }], [], 'Fire Fang', Array(5).fill(moveset[0])];
  for (const bad of wrong) {
    resetPicks();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...VALID, pokemon: { ...pokemon, moveset: bad } }));
    loadPicks();
    expect(pokemonPick.value).toEqual(EMPTY_PICK);
  }
});
