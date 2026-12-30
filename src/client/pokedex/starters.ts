import type { Game } from '../../shared/games';
import { GAMES } from '../../shared/games';
import type { LineCard } from './line-groups';
import { pokedexFor } from './pokedex';

export interface StarterSet {
  readonly title: string;
  /** One for each to choose from, with its evolutions tucked away. */
  readonly cards: readonly LineCard[];
}

/** Which Pokémon you choose from at the start, by the games' names where they differ. */
type Choices = readonly (readonly [games: string | null, ...ids: readonly number[]])[];

const KANTO = [1, 4, 7] as const;
const JOHTO = [152, 155, 158] as const;
const HOENN = [252, 255, 258] as const;
const SINNOH = [387, 390, 393] as const;

/** By hand, because neither PokéAPI nor PKHeX says who they are. A new game has to be added here. */
const STARTERS: Readonly<Record<(typeof GAMES)[number]['id'], Choices>> = {
  'gen-1': [
    ['Red/Blue', ...KANTO],
    ['Yellow', 25],
  ],
  'gen-2': [[null, ...JOHTO]],
  'gen-3': [
    ['Ruby/Sapphire/Emerald', ...HOENN],
    ['FireRed/LeafGreen', ...KANTO],
  ],
  'gen-4': [
    ['Diamond/Pearl/Platinum', ...SINNOH],
    ['HeartGold/SoulSilver', ...JOHTO],
  ],
  'gen-5': [[null, 495, 498, 501]],
  'gen-6': [
    ['X/Y', 650, 653, 656],
    ['Omega Ruby/Alpha Sapphire', ...HOENN],
  ],
  'sun-moon': [[null, 722, 725, 728]],
  'lets-go': [[null, 25, 133]],
  'sword-shield': [[null, 810, 813, 816]],
  'brilliant-diamond': [[null, ...SINNOH]],
  'legends-arceus': [[null, 722, 155, 501]],
  'scarlet-violet': [[null, 906, 909, 912]],
  'legends-za': [[null, 152, 498, 158]],
};

/** Those to choose from at the start of a game, a set for each where games are listed together. */
export function startersOf(game: Game): readonly StarterSet[] {
  const known = GAMES.find(({ id }) => id === game.id);
  if (!known) return [];
  const entries = pokedexFor(game);
  return STARTERS[known.id].map(([games, ...ids]) => ({
    title: games === null ? 'Starters' : `Starters in ${games}`,
    cards: ids.flatMap((id) => {
      const starter = entries.find((entry) => entry.id === id);
      if (!starter) return [];
      const others = entries.filter(({ family }) => family === starter.family);
      return [
        {
          earlier: others.filter(({ stage }) => stage < starter.stage),
          members: [starter],
          later: others.filter((entry) => entry !== starter && entry.stage >= starter.stage),
        },
      ];
    }),
  }));
}
