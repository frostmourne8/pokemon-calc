import type { Generation } from './types';

/** Games that share a line-up of Pokémon and attacks, near enough. */
export interface Game {
  /** Saved in browsers, so never change one. */
  readonly id: string;
  readonly label: string;
  /** For use in a sentence, after "in". */
  readonly name: string;
  /** Decides the type chart. */
  readonly generation: Generation;
  /** What PokéAPI calls the games in it. */
  readonly versionGroups: readonly string[];
  /** What PokéAPI calls its downloadable extras, if it has any. */
  readonly dlc?: readonly string[];
  /** Set on the copy from `withDlc`. */
  readonly includesDlc?: true;
}

/**
 * Oldest first, with each generation's main games before its others. pokedex.json has a column for
 * each, in this order, so run `pnpm update-pokedex` after changing the list.
 */
export const GAMES = [
  {
    id: 'gen-1',
    label: 'Red/Blue/Yellow',
    name: 'Gen 1',
    generation: 1,
    versionGroups: ['red-green-japan', 'blue-japan', 'red-blue', 'yellow'],
  },
  {
    id: 'gen-2',
    label: 'Gold/Silver/Crystal',
    name: 'Gen 2',
    generation: 2,
    versionGroups: ['gold-silver', 'crystal'],
  },
  {
    id: 'gen-3',
    label: 'Ruby/Sapphire/Emerald, FireRed/LeafGreen',
    name: 'Gen 3',
    generation: 3,
    versionGroups: ['ruby-sapphire', 'emerald', 'colosseum', 'xd', 'firered-leafgreen'],
  },
  {
    id: 'gen-4',
    label: 'Diamond/Pearl/Platinum, HeartGold/SoulSilver',
    name: 'Gen 4',
    generation: 4,
    versionGroups: ['diamond-pearl', 'platinum', 'heartgold-soulsilver'],
  },
  {
    id: 'gen-5',
    label: 'Black/White, Black 2/White 2',
    name: 'Gen 5',
    generation: 5,
    versionGroups: ['black-white', 'black-2-white-2'],
  },
  {
    id: 'gen-6',
    label: 'X/Y, Omega Ruby/Alpha Sapphire',
    name: 'Gen 6',
    generation: 6,
    versionGroups: ['x-y', 'omega-ruby-alpha-sapphire'],
  },
  {
    id: 'sun-moon',
    label: 'Sun/Moon, Ultra Sun/Ultra Moon',
    name: 'Sun/Moon',
    generation: 7,
    versionGroups: ['sun-moon', 'ultra-sun-ultra-moon'],
  },
  {
    id: 'lets-go',
    label: "Let's Go, Pikachu!/Eevee!",
    name: "Let's Go",
    generation: 7,
    versionGroups: ['lets-go-pikachu-lets-go-eevee'],
  },
  {
    id: 'sword-shield',
    label: 'Sword/Shield',
    name: 'Sword/Shield',
    generation: 8,
    versionGroups: ['sword-shield'],
    dlc: ['the-isle-of-armor', 'the-crown-tundra'],
  },
  {
    id: 'brilliant-diamond',
    label: 'Brilliant Diamond/Shining Pearl',
    name: 'Brilliant Diamond/Shining Pearl',
    generation: 8,
    versionGroups: ['brilliant-diamond-shining-pearl'],
  },
  {
    id: 'legends-arceus',
    label: 'Legends: Arceus',
    name: 'Legends: Arceus',
    generation: 8,
    versionGroups: ['legends-arceus'],
  },
  {
    id: 'scarlet-violet',
    label: 'Scarlet/Violet',
    name: 'Scarlet/Violet',
    generation: 9,
    versionGroups: ['scarlet-violet'],
    dlc: ['the-teal-mask', 'the-indigo-disk'],
  },
  {
    id: 'legends-za',
    label: 'Legends: Z-A',
    name: 'Legends: Z-A',
    generation: 9,
    versionGroups: ['legends-za'],
    dlc: ['mega-dimension'],
  },
  {
    id: 'champions',
    label: 'Champions',
    name: 'Champions',
    generation: 9,
    versionGroups: ['champions'],
  },
] as const satisfies readonly Game[];

export function findGame(id: unknown): Game | undefined {
  return GAMES.find((game) => game.id === id);
}

export function mainGameOf(generation: Generation): Game {
  const main = GAMES.find((game) => game.generation === generation);
  if (!main) throw new Error(`No games for generation ${generation}`);
  return main;
}

const complete = new Map<string, Game>(
  GAMES.map((game: Game) => [game.id, game.dlc ? { ...game, includesDlc: true } : game]),
);

/** The game with all its DLC; the same one every time, so that it can be a key. */
export function withDlc(game: Game): Game {
  return complete.get(game.id) ?? game;
}

/** How to say where something isn't, after "in". */
export function gameWithoutIt({ name, dlc, includesDlc }: Game): string {
  return dlc && !includesDlc ? `${name} without DLC` : name;
}

export const DEFAULT_GAME: Game = mainGameOf(9);
