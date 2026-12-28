import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { Game } from '../../shared/games';
import { findGame, GAMES, mainGameOf, withDlc } from '../../shared/games';
import { pokemonTypes } from '../../shared/pokemon';
import { chartFor } from '../../shared/types';
import type { DexEntry } from './pokedex';
import { inFamilies, nameOfPokemon, commonPairings, linesWith, pairingsFor, pokedexFor, searchPokemon, withTypes } from './pokedex';

const SPRITES = fileURLToPath(new URL('../../../public/sprites/', import.meta.url));

/** With its DLC. */
const SCARLET = withDlc(mainGameOf(9));

function gameCalled(id: string): Game {
  const game = findGame(id);
  if (!game) throw new Error(`No game ${id}`);
  return game;
}

function named(game: Game, name: string): DexEntry | undefined {
  return pokedexFor(game).find((entry) => entry.name === name);
}

describe('pokedexFor', () => {
  it('keeps the games of a generation apart', () => {
    const has = (name: string): readonly string[] =>
      GAMES.filter((game) => game.generation >= 7 && named(withDlc(game), name)).map(({ id }) => id);
    expect(has('Cyndaquil')).toEqual([
      'sun-moon', 'brilliant-diamond', 'legends-arceus', 'scarlet-violet',
    ]);
    expect(has('Mega Meganium')).not.toContain('scarlet-violet');
    expect(has('Mega Meganium')).toContain('legends-za');
    // Attacks too: Garchomp learns different ones in each.
    expect(named(gameCalled('legends-arceus'), 'Garchomp')?.learnable).not.toEqual(
      named(gameCalled('brilliant-diamond'), 'Garchomp')?.learnable,
    );
  });

  it('has only what the games come with, unless DLC is included', () => {
    const counts = (list: readonly Game[]): readonly number[] =>
      list.map((game) => pokedexFor(game).length);
    const withExtras = GAMES.filter((game: Game) => game.dlc);
    expect(withExtras.map(({ id }) => id)).toEqual(['sword-shield', 'scarlet-violet', 'legends-za']);
    expect(counts(withExtras)).toEqual([411, 413, 248]);
    expect(counts(withExtras.map(withDlc))).toEqual([708, 797, 407]);
    const shield = gameCalled('sword-shield');
    for (const name of ['Marowak', 'Heatran']) {
      expect(named(shield, name)).toBeUndefined();
      expect(named(withDlc(shield), name)).toBeTruthy();
    }
    expect(pairingsFor(mainGameOf(9))).toHaveLength(113);
    expect(commonPairings(mainGameOf(9)).size).toBe(28);
  });

  it('leaves out forms that take DLC, though the game has another form of the same species', () => {
    const only: readonly (readonly [string, readonly string[], readonly string[]])[] = [
      [
        'sword-shield',
        ['Galarian Farfetch’d', 'Galarian Ponyta', 'Meowth', 'Persian', 'Mr. Mime', 'Yamask', 'Cofagrigus', 'Raichu'],
        ['Farfetch’d', 'Ponyta', 'Rapidash', 'Weezing', 'Corsola', 'Linoone', 'Darmanitan', 'Zen Darmanitan', 'Stunfisk', 'Alolan Raichu', 'Alolan Persian'],
      ],
      [
        'scarlet-violet',
        ['Galarian Meowth', 'Wooper', 'Quagsire', 'Paldean Wooper', 'Growlithe', 'Zoroark'],
        ['Tauros', 'Alolan Raichu', 'Alolan Muk', 'Hisuian Growlithe', 'Hisuian Zoroark', 'Galarian Slowking'],
      ],
      [
        'legends-za',
        ['Alolan Raichu', 'Galarian Slowpoke', 'Galarian Stunfisk', 'Goodra'],
        ['Galarian Slowbro', 'Hisuian Goodra', 'Hisuian Avalugg'],
      ],
    ];
    for (const [id, base, extra] of only) {
      const game = gameCalled(id);
      expect(base.filter((name) => !named(game, name))).toEqual([]);
      expect(extra.filter((name) => named(game, name))).toEqual([]);
      expect(extra.filter((name) => !named(withDlc(game), name))).toEqual([]);
    }
  });

  it('tells Mega Evolutions that came with DLC from those that did not', () => {
    const za = gameCalled('legends-za');
    for (const name of ['Mega Meganium', 'Mega Clefable', 'Mega Barbaracle']) {
      expect(named(za, name)).toBeTruthy();
    }
    for (const name of ['Mega Chimecho', 'Mega Garchomp Z', 'Mega Golisopod']) {
      expect(named(za, name)).toBeUndefined();
      expect(named(withDlc(za), name)).toBeTruthy();
    }
  });

  it('has a form in place of the usual one where only the form exists, but never both', () => {
    expect(named(gameCalled('legends-arceus'), 'Basculin')).toBeUndefined();
    expect(named(gameCalled('legends-arceus'), 'White-Striped Basculin')?.types).toEqual(['Wat']);
    expect(named(SCARLET, 'Basculin')).toBeTruthy();
    expect(named(SCARLET, 'White-Striped Basculin')).toBeUndefined();
  });

  it('has the Pokémon of each generation', () => {
    expect(pokedexFor(mainGameOf(1))).toHaveLength(151);
    expect(pokedexFor(mainGameOf(2))).toHaveLength(251);
    expect(named(mainGameOf(3), 'Garchomp')).toBeUndefined();
    expect(named(mainGameOf(4), 'Garchomp')?.types).toEqual(['Dra', 'Gro']);
  });

  it('gives types as they were', () => {
    expect(named(mainGameOf(5), 'Clefairy')?.types).toEqual(['Nor']);
    expect(named(mainGameOf(6), 'Clefairy')?.types).toEqual(['Fai']);
    expect(named(mainGameOf(1), 'Magnemite')?.types).toEqual(['Ele']);
    expect(named(mainGameOf(2), 'Magnemite')?.types).toEqual(['Ele', 'Ste']);
  });

  it('knows which attack types each can learn', () => {
    expect(named(mainGameOf(1), 'Magikarp')?.learnable).toEqual(['Nor']);
    expect(named(SCARLET, 'Garchomp')?.learnable).toContain('Fir');
    expect(named(SCARLET, 'Garchomp')?.learnable).not.toContain('Gra');
    expect(named(SCARLET, 'Ditto')?.learnable).toEqual([]);
    expect(named(mainGameOf(1), 'Gengar')?.learnable).toContain('Gho');
  });

  it('uses only types of the game, and has art for everyone', () => {
    for (const game of GAMES) {
      const { find } = chartFor(game.generation);
      const wrong = pokedexFor(game).filter(({ types, learnable }) =>
        [...types, ...learnable].some((type) => !find(type)),
      );
      expect(wrong.map(({ name }) => name)).toEqual([]);
    }
    const all = GAMES.flatMap((game) => pokedexFor(game));
    expect(all.filter(({ id }) => !existsSync(`${SPRITES}${id}.png`))).toEqual([]);
  });

  describe('what is hard to get', () => {
    const hard = (id: string, name: string, dlc = false): readonly string[] | undefined => {
      const game = gameCalled(id);
      return named(dlc ? withDlc(game) : game, name)?.hardToGet.map(({ text }) => text);
    };

    it('says which are legendary or mythical', () => {
      expect(hard('gen-1', 'Mewtwo')).toEqual(['Legendary']);
      expect(hard('gen-1', 'Mew')).toEqual(['Mythical']);
      expect(hard('gen-1', 'Dragonite')).toEqual([]);
      expect(hard('sword-shield', 'Crowned Zacian')).toEqual(['Legendary', 'Only in Sword']);
    });

    it('says which evolve by trading, where there is no other way', () => {
      expect(hard('gen-1', 'Gengar')).toEqual(['Evolves by trading']);
      expect(hard('gen-1', 'Haunter')).toEqual([]);
      expect(hard('sun-moon', 'Alolan Golem')).toEqual(['Evolves by trading']);
      expect(hard('scarlet-violet', 'Scizor')).toEqual(['Evolves by trading']);
      // An item does it there.
      expect(hard('legends-arceus', 'Gengar')).toEqual([]);
      // By beauty, at first and in the remakes.
      expect(hard('gen-3', 'Milotic')).toEqual([]);
      expect(hard('sun-moon', 'Milotic')).toEqual(['Evolves by trading']);
      // Found in the wild there.
      expect(hard('gen-5', 'Milotic')).toEqual([]);
      // Nothing evolves there.
      expect(hard('champions', 'Gengar')).toEqual([]);
      expect(hard('brilliant-diamond', 'Milotic')).toEqual([]);
      // Only the usual one is traded.
      expect(hard('scarlet-violet', 'Galarian Slowking', true)).toEqual([]);
    });

    it('says which are in only one of two versions, evolutions included', () => {
      expect(hard('gen-1', 'Arbok')).toEqual(['Only in Red']);
      expect(hard('gen-1', 'Vulpix')).toEqual(['Only in Blue and Yellow']);
      expect(hard('sword-shield', 'Sirfetch’d')).toEqual(['Only in Sword']);
      expect(hard('sword-shield', 'Goodra')).toEqual(['Only in Shield']);
      expect(hard('sword-shield', 'Corviknight')).toEqual([]);
      // Its two forms are in one each.
      expect(hard('sword-shield', 'Indeedee')).toEqual([]);
      // Nothing is known about where these are.
      expect(hard('scarlet-violet', 'Tyranitar')).toEqual([]);
    });
  });

  describe('what has to wait until the game is beaten', () => {
    const waits = (id: string, name: string, dlc = false): readonly string[] | undefined => {
      const game = gameCalled(id);
      return named(dlc ? withDlc(game) : game, name)
        ?.hardToGet.filter(({ kind }) => kind === 'endgame')
        .map(({ text }) => text);
    };
    const WAITS = 'Only after beating the game';
    const RAIDS = 'Only after beating the game, except in raids';

    it('counts fog in the Wild Area, which waits for the Champion', () => {
      expect(waits('sword-shield', 'Mimikyu')).toEqual([WAITS]);
      expect(waits('sword-shield', 'Clefairy')).toEqual([RAIDS]);
      expect(waits('sword-shield', 'Gothitelle')).toEqual([RAIDS]);
      expect(waits('sword-shield', 'Sableye')).toEqual([RAIDS]);
    });

    it('counts gifts for beating the game, and what they evolve into', () => {
      expect(waits('sword-shield', 'Silvally')).toEqual([WAITS]);
      expect(waits('sword-shield', 'Charizard')).toEqual([RAIDS]);
    });

    it('counts those that could only be bred sooner', () => {
      expect(waits('sword-shield', 'Morelull')).toEqual([
        'Only after beating the game, except in raids or by breeding',
      ]);
      expect(waits('sword-shield', 'Shiinotic')).toEqual([]);
    });

    it('leaves out any that can be had sooner', () => {
      // In snowstorms as well as fog.
      expect(waits('sword-shield', 'Honedge')).toEqual([]);
      expect(waits('sword-shield', 'Corviknight')).toEqual([]);
      // Found in fog, and elsewhere.
      expect(waits('sword-shield', 'Drakloak')).toEqual([]);
      // Only in raids, so nothing says when.
      expect(waits('sword-shield', 'Gengar')).toEqual([]);
      // Late in Diamond and Pearl, but not in HeartGold.
      expect(waits('gen-4', 'Eevee')).toEqual([]);
      expect(waits('scarlet-violet', 'Mimikyu')).toEqual([]);
    });
  });

  it('knows names whatever the game', () => {
    expect(nameOfPokemon(445)).toBe('Garchomp');
    expect(nameOfPokemon(999999)).toBeUndefined();
  });
});

describe('searchPokemon', () => {
  const found = (text: string): readonly string[] =>
    searchPokemon(pokedexFor(SCARLET), text, 5).map(({ name }) => name);

  it('puts names that start with the text first', () => {
    expect(found('chomp')).toEqual(['Garchomp']);
    expect(found('char')[0]).toBe('Charmander');
    expect(found('raichu')).toEqual(['Raichu', 'Alolan Raichu']);
  });

  it('ignores case, accents, spaces and punctuation', () => {
    expect(found('FLABEBE')[0]).toBe('Flabébé');
    const letsGo = pokedexFor(gameCalled('lets-go'));
    expect(searchPokemon(letsGo, 'mr mime', 5)[0]?.name).toBe('Mr. Mime');
    expect(searchPokemon(letsGo, 'farfetchd', 5)[0]?.name).toBe('Farfetch’d');
  });

  it('finds nothing for blank text, and no more than asked', () => {
    expect(found(' ')).toEqual([]);
    expect(found('a')).toHaveLength(5);
  });
});

describe('pairingsFor', () => {
  const keys = (game: Game): readonly string[] =>
    pairingsFor(game).map((pairing) =>
      pokemonTypes(pairing).map((type) => type.name).sort().join('/'),
    );

  it('has only combinations that a Pokémon in the game has, each once', () => {
    expect(GAMES.map((game) => keys(withDlc(game)).length)).toEqual(
      [33, 55, 75, 88, 110, 133, 146, 52, 144, 97, 77, 151, 112, 119],
    );
    for (const game of GAMES) {
      expect(new Set(keys(game))).toEqual(
        new Set(pokedexFor(game).map(({ types }) => [...types].sort().join('/'))),
      );
    }
  });

  it('follows the game, not just the types', () => {
    // Only Bibarel's family is Normal/Water, and it is in Gen 4 but not Gen 9.
    expect([3, 4, 9].map((g) => keys(withDlc(mainGameOf(g as 3 | 4 | 9))).includes('Nor/Wat'))).toEqual([false, true, false]);
    // Tornadus was the first with Flying alone.
    expect([4, 5].map((g) => keys(mainGameOf(g as 4 | 5)).includes('Fly'))).toEqual([false, true]);
  });
});

describe('common combinations', () => {
  it('counts evolution lines, not Pokémon, in any order of types', () => {
    // Gible, Gabite and Garchomp are one line.
    const garchomps = withTypes(pokedexFor(SCARLET), ['Dra', 'Gro']);
    expect(linesWith(['Gro', 'Dra'], SCARLET)).toBe(new Set(garchomps.map(({ family }) => family)).size);
    expect(linesWith(['Gro', 'Dra'], SCARLET)).toBeLessThan(garchomps.length);
    expect(linesWith(['Wat'], SCARLET)).toBe(33);
    expect(linesWith(['Nor', 'Ice'], SCARLET)).toBe(0);
  });

  it('are the ones with at least three lines in the game', () => {
    expect([commonPairings(mainGameOf(1)).size, commonPairings(SCARLET).size]).toEqual([12, 55]);
    for (const pairing of pairingsFor(SCARLET)) {
      const lines = linesWith(pokemonTypes(pairing).map(({ name }) => name), SCARLET);
      expect(commonPairings(SCARLET).has(pairing)).toBe(lines >= 3);
    }
  });
});

describe('groups', () => {
  it('finds Pokémon with exactly these types, in either order', () => {
    const names = withTypes(pokedexFor(SCARLET), ['Gro', 'Dra']).map(({ name }) => name);
    expect(names).toContain('Garchomp');
    expect(withTypes(pokedexFor(SCARLET), ['Dra']).map(({ name }) => name)).not.toContain('Garchomp');
  });

  it('keeps evolutions together, earliest first', () => {
    const family = inFamilies(pokedexFor(SCARLET)).find((members) =>
      members.some(({ name }) => name === 'Garchomp'),
    );
    expect(family?.map(({ name }) => name)).toEqual(['Gible', 'Gabite', 'Garchomp']);
  });
});
