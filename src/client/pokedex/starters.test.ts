import { expect, it } from 'vitest';
import { findGame, GAMES } from '../../shared/games';
import { startersOf } from './starters';

const namesIn = (id: string): readonly (readonly string[])[] => {
  const game = findGame(id);
  if (!game) throw new Error(`No game ${id}`);
  return startersOf(game).map(({ cards }) => cards.flatMap(({ members }) => members.map(({ name }) => name)));
};

it('has the three to choose from at the start of a game', () => {
  expect(namesIn('scarlet-violet')).toEqual([['Sprigatito', 'Fuecoco', 'Quaxly']]);
  expect(namesIn('legends-arceus')).toEqual([['Rowlet', 'Cyndaquil', 'Oshawott']]);
});

it('keeps those of games that are listed together apart', () => {
  const game = findGame('gen-3');
  expect(game && startersOf(game).map(({ title }) => title)).toEqual([
    'Starters in Ruby/Sapphire/Emerald',
    'Starters in FireRed/LeafGreen',
  ]);
  expect(namesIn('gen-1')).toEqual([['Bulbasaur', 'Charmander', 'Squirtle'], ['Pikachu']]);
});

it('tucks away what each evolves into, as it is in that game', () => {
  const game = findGame('legends-arceus');
  const [set] = game ? startersOf(game) : [];
  expect(set?.cards[1]?.later.map(({ name }) => name)).toEqual(['Quilava', 'Hisuian Typhlosion']);
});

it('has every one it lists, right from the start of the game', () => {
  for (const game of GAMES) {
    const sets = startersOf(game);
    expect(sets.length, game.id).toBeGreaterThan(0);
    for (const { cards } of sets) {
      expect(cards.length, game.id).toBeGreaterThan(0);
      for (const { members, later } of cards) {
        expect(members).toHaveLength(1);
        expect(members[0]?.level, `${game.id} ${members[0]?.name}`).toBeLessThanOrEqual(5);
        expect(later.length).toBeGreaterThan(0);
      }
    }
  }
});
