import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { chartFor, GENERATIONS } from '../../shared/types';
import type { DexEntry } from './pokedex';
import { inFamilies, nameOfPokemon, pokedexFor, searchPokemon, withTypes } from './pokedex';

const SPRITES = fileURLToPath(new URL('../../../public/sprites/', import.meta.url));

function named(generation: (typeof GENERATIONS)[number], name: string): DexEntry | undefined {
  return pokedexFor(generation).find((entry) => entry.name === name);
}

describe('pokedexFor', () => {
  it('has the Pokémon of each generation', () => {
    expect(pokedexFor(1)).toHaveLength(151);
    expect(pokedexFor(2)).toHaveLength(251);
    expect(named(3, 'Garchomp')).toBeUndefined();
    expect(named(4, 'Garchomp')?.types).toEqual(['Dra', 'Gro']);
  });

  it('gives types as they were', () => {
    expect(named(5, 'Clefairy')?.types).toEqual(['Nor']);
    expect(named(6, 'Clefairy')?.types).toEqual(['Fai']);
    expect(named(1, 'Magnemite')?.types).toEqual(['Ele']);
    expect(named(2, 'Magnemite')?.types).toEqual(['Ele', 'Ste']);
  });

  it('knows which attack types each can learn', () => {
    expect(named(1, 'Magikarp')?.learnable).toEqual(['Nor']);
    expect(named(9, 'Garchomp')?.learnable).toContain('Fir');
    expect(named(9, 'Garchomp')?.learnable).not.toContain('Gra');
    expect(named(9, 'Ditto')?.learnable).toEqual([]);
    expect(named(1, 'Gengar')?.learnable).toContain('Gho');
  });

  it('uses only types of the generation, and has art for everyone', () => {
    for (const generation of GENERATIONS) {
      const { find } = chartFor(generation);
      const wrong = pokedexFor(generation).filter(({ types, learnable }) =>
        [...types, ...learnable].some((type) => !find(type)),
      );
      expect(wrong.map(({ name }) => name)).toEqual([]);
    }
    const all = GENERATIONS.flatMap((generation) => pokedexFor(generation));
    expect(all.filter(({ id }) => !existsSync(`${SPRITES}${id}.png`))).toEqual([]);
  });

  it('knows names whatever the generation', () => {
    expect(nameOfPokemon(445)).toBe('Garchomp');
    expect(nameOfPokemon(999999)).toBeUndefined();
  });
});

describe('searchPokemon', () => {
  const found = (text: string): readonly string[] =>
    searchPokemon(pokedexFor(9), text, 5).map(({ name }) => name);

  it('puts names that start with the text first', () => {
    expect(found('chomp')).toEqual(['Garchomp', 'Mega Garchomp Z']);
    expect(found('char')[0]).toBe('Charmander');
    expect(found('raichu')).toEqual(['Raichu', 'Alolan Raichu']);
  });

  it('ignores case, accents, spaces and punctuation', () => {
    expect(found('FLABEBE')[0]).toBe('Flabébé');
    expect(found('mr mime')[0]).toBe('Mr. Mime');
    expect(found('farfetchd')[0]).toBe('Farfetch’d');
  });

  it('finds nothing for blank text, and no more than asked', () => {
    expect(found(' ')).toEqual([]);
    expect(found('a')).toHaveLength(5);
  });
});

describe('groups', () => {
  it('finds Pokémon with exactly these types, in either order', () => {
    const names = withTypes(pokedexFor(9), ['Gro', 'Dra']).map(({ name }) => name);
    expect(names).toContain('Garchomp');
    expect(withTypes(pokedexFor(9), ['Dra']).map(({ name }) => name)).not.toContain('Garchomp');
  });

  it('keeps evolutions together, earliest first', () => {
    const family = inFamilies(pokedexFor(9)).find((members) =>
      members.some(({ name }) => name === 'Garchomp'),
    );
    expect(family?.map(({ name }) => name)).toEqual(['Gible', 'Gabite', 'Garchomp', 'Mega Garchomp Z']);
  });
});
