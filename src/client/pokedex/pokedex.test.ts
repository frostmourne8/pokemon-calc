import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { Game } from '../../shared/games';
import { findGame, GAMES, mainGameOf, withDlc } from '../../shared/games';
import { pokemonTypes } from '../../shared/pokemon';
import type { TypeName } from '../../shared/types';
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
  it('knows what kind of Pokémon each is', () => {
    expect(named(SCARLET, 'Pikachu')?.kind).toBe('Mouse Pokémon');
    expect(named(SCARLET, 'Gholdengo')?.kind).toBe('Coin Entity Pokémon');
    expect(GAMES.flatMap(pokedexFor).filter(({ kind }) => !/^\S.* Pokémon$/.test(kind))).toEqual([]);
  });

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

  it('leaves out types that it only has attacks without damage for', () => {
    // Rain Dance, Sunny Day, Thunder Wave and Toxic.
    const umbreon = named(SCARLET, 'Umbreon')?.learnable;
    for (const type of ['Wat', 'Fir', 'Ele', 'Poi']) expect(umbreon).not.toContain(type);
    // Charm, though Play Rough and others count for those who have them.
    expect(named(SCARLET, 'Snorlax')?.learnable).not.toContain('Fai');
    expect(named(SCARLET, 'Azumarill')?.learnable).toContain('Fai');
  });

  it('leaves out types that need a TM from after the story', () => {
    const inShield = (name: string): readonly string[] | undefined =>
      named(gameCalled('sword-shield'), name)?.learnable;
    // Bounce, Mystical Fire and Giga Drain are only sold at the Battle Tower.
    expect(inShield('Magikarp')).not.toContain('Fly');
    expect(inShield('Hatterene')).not.toContain('Fir');
    expect(inShield('Araquanid')).not.toContain('Gra');
    // Those with another attack of the type keep it, as do other games.
    expect(inShield('Gyarados')).toContain('Fly');
    expect(inShield('Vileplume')).toContain('Gra');
    expect(named(SCARLET, 'Hatterene')?.learnable).toContain('Fir');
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

  describe('the lowest level to have it at', () => {
    const level = (id: string, name: string, dlc = false): number | null | undefined => {
      const game = gameCalled(id);
      return named(dlc ? withDlc(game) : game, name)?.level;
    };

    it('is the lowest that it is found at, in any version', () => {
      expect(level('gen-1', 'Pikachu')).toBe(3);
      expect(level('gen-1', 'Snorlax')).toBe(30);
      // In raids, long before it shows up in snowstorms.
      expect(level('sword-shield', 'Honedge')).toBe(15);
    });

    it('is where it evolves, unless it is found sooner', () => {
      expect(level('gen-1', 'Venusaur')).toBe(32);
      expect(level('gen-3', 'Shedinja')).toBe(20);
      // Found below the 35 that Honedge evolves at.
      expect(level('sword-shield', 'Doublade')).toBe(25);
      // Any level will do for a stone, but friendship takes one more.
      expect(level('gen-1', 'Raichu')).toBe(3);
      expect(level('sword-shield', 'Lucario')).toBe(16);
      // By a move that it learns at 28.
      expect(level('sword-shield', 'Tsareena')).toBe(28);
    });

    it('is that of a parent when it is only bred, and 1 from an egg that is given', () => {
      expect(level('gen-3', 'Pichu')).toBe(level('gen-3', 'Pikachu'));
      expect(level('sword-shield', 'Toxel')).toBe(1);
      expect(level('sword-shield', 'Toxtricity')).toBe(30);
    });

    it('leaves what waits for the Champion until last', () => {
      // Fog has these only at 60 by then.
      expect(level('sword-shield', 'Mimikyu')).toBeGreaterThanOrEqual(50);
      // In the sky from 3, but only for the Champion.
      expect(level('lets-go', 'Charizard')).toBe(36);
    });

    it('can be lower with DLC', () => {
      expect(level('sword-shield', 'Pawniard')).toBe(15);
      expect(level('sword-shield', 'Pawniard', true)).toBe(10);
    });

    it('is missing for what no place is known for', () => {
      expect(level('gen-1', 'Mew')).toBeNull();
      // Only from HOME.
      expect(level('scarlet-violet', 'Deoxys', true)).toBeNull();
    });

    it('is known in every game', () => {
      const without = GAMES.filter((game) => pokedexFor(game).every((entry) => entry.level === null));
      expect(without).toEqual([]);
    });

    it('counts the wild, raids, gifts and trades in Scarlet/Violet', () => {
      expect(level('scarlet-violet', 'Lechonk')).toBe(2);
      expect(level('scarlet-violet', 'Sprigatito')).toBe(5);
      // From chests.
      expect(level('scarlet-violet', 'Gimmighoul')).toBe(5);
      // In raids with two stars, a little below the wild.
      expect(level('scarlet-violet', 'Pawniard')).toBe(20);
      expect(level('scarlet-violet', 'Meowscarada')).toBe(36);
      // By using a move that it learns at 35.
      expect(level('scarlet-violet', 'Annihilape')).toBe(35);
      expect(level('scarlet-violet', 'Koraidon')).toBe(68);
    });

    it('tells regional forms and DLC apart in Scarlet/Violet', () => {
      expect(level('scarlet-violet', 'Galarian Meowth')).toBe(5);
      expect(level('scarlet-violet', 'Paldean Wooper')).toBeLessThan(10);
      // In raids with three stars.
      expect(level('scarlet-violet', 'Alolan Vulpix', true)).toBe(35);
      expect(level('scarlet-violet', 'Pawniard', true)).toBe(19);
      // Only one kind of Basculin evolves, first in raids in Kitakami.
      expect(level('scarlet-violet', 'Basculegion', true)).toBe(35);
    });

    it('is known without evolutions that take more than a level, too', () => {
      const plainLevel = (id: string, name: string): number | null | undefined => {
        const game = findGame(id);
        return game && named(game, name)?.plainLevel;
      };
      // Found, or evolved at a level.
      expect(plainLevel('scarlet-violet', 'Eevee')).toBe(level('scarlet-violet', 'Eevee'));
      expect(plainLevel('scarlet-violet', 'Meowscarada')).toBe(36);
      // Friendship is one way to have it, but it is also in the wild.
      expect(plainLevel('sword-shield', 'Pikachu')).toBe(10);
      // Only by a stone, and by an item before the last level.
      expect(plainLevel('gen-1', 'Vaporeon')).toBeNull();
      expect(plainLevel('scarlet-violet', 'Armarouge')).not.toBe(level('scarlet-violet', 'Armarouge'));
    });

    it('goes with whether evolving takes more than a level', () => {
      const takesMore = (id: string, name: string): boolean | undefined => {
        const game = findGame(id);
        return game && named(game, name)?.takesMore;
      };
      for (const name of ['Vaporeon', 'Vespiquen', 'Umbreon', 'Armarouge', 'Appletun', 'Gengar', 'Annihilape']) {
        expect([name, takesMore('scarlet-violet', name)]).toEqual([name, true]);
      }
      // From a baby, at a level, at a level into a form for its gender, and not evolved at all.
      for (const name of ['Pikachu', 'Meowscarada', 'Oinkologne', 'Eevee']) {
        expect([name, takesMore('scarlet-violet', name)]).toEqual([name, false]);
      }
    });

    it('leaves out breeding where there is none', () => {
      expect(level('legends-arceus', 'Rowlet')).toBe(5);
      expect(level('legends-arceus', 'Hisuian Decidueye')).toBe(36);
      expect(level('legends-arceus', 'Hisuian Zorua')).toBe(26);
      expect(level('legends-za', 'Chikorita')).toBe(5);
      expect(level('legends-za', 'Fletchling')).toBe(3);
      expect(level('brilliant-diamond', 'Turtwig')).toBe(5);
      expect(level('brilliant-diamond', 'Dialga')).toBe(47);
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
      [33, 55, 75, 88, 110, 133, 146, 52, 144, 97, 77, 151, 112],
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

describe('up to a level', () => {
  const SV = mainGameOf(9);
  const metBy = (maxLevel: number): readonly DexEntry[] =>
    pokedexFor(SV).filter((entry) => {
      const level = entry.plainLevel ?? entry.level;
      return level !== null && level <= maxLevel;
    });

  it('has only combinations of those met by then, and counts only their lines', () => {
    for (const maxLevel of [5, 20, 40]) {
      const met = metBy(maxLevel);
      const keys = (entries: readonly DexEntry[]): ReadonlySet<string> =>
        new Set(entries.map(({ types }) => [...types].sort().join('/')));
      const pairings = pairingsFor(SV, maxLevel);
      const typesOf = (pairing: (typeof pairings)[number]): readonly TypeName[] =>
        pokemonTypes(pairing).map(({ name }) => name);
      expect(new Set(pairings.map((pairing) => [...typesOf(pairing)].sort().join('/')))).toEqual(keys(met));
      expect(pairings.length).toBeLessThan(pairingsFor(SV).length);
      for (const pairing of pairings) {
        const lines = new Set(withTypes(met, typesOf(pairing)).map(({ family }) => family)).size;
        expect(linesWith(typesOf(pairing), SV, maxLevel)).toBe(lines);
        expect(commonPairings(SV, maxLevel).has(pairing)).toBe(lines >= 3);
      }
    }
  });

  it('goes by where they are caught, not by how soon a stone could evolve them', () => {
    // Its line is the only one with these types.
    const scovillain = named(SV, 'Scovillain');
    expect(scovillain?.level).toBeLessThan(scovillain?.plainLevel ?? 0);
    expect(linesWith(['Gra', 'Fir'], SV, scovillain?.level ?? 0)).toBe(0);
    expect(linesWith(['Gra', 'Fir'], SV, scovillain?.plainLevel ?? 0)).toBe(1);
  });

  it('leaves the whole game as it was', () => {
    expect(pairingsFor(SV, null)).toBe(pairingsFor(SV));
    expect(pairingsFor(SV)).toHaveLength(113);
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
