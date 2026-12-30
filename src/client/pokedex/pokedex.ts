import type { Game } from '../../shared/games';
import { GAMES } from '../../shared/games';
import type { Pokemon } from '../../shared/pokemon';
import { pokemonTypes } from '../../shared/pokemon';
import { pairingsIn } from '../../shared/team';
import type { TypeName } from '../../shared/types';
import { AllTypes, chartFor, isTypeName } from '../../shared/types';
import data from './pokedex.json?raw';

/** A reason that a Pokémon takes more than finding or evolving it. */
export interface HardToGet {
  readonly kind: 'legendary' | 'trade' | 'version' | 'endgame';
  readonly text: string;
}

/** A Pokémon as it is in one game. */
export interface DexEntry {
  /** PokéAPI's number, which its picture is named after. */
  readonly id: number;
  readonly name: string;
  /** What its Pokédex entry calls it, such as "Mouse Pokémon". */
  readonly kind: string;
  /** Shared by everything in the same evolution family. */
  readonly family: number;
  /** How many evolutions it is from the start of its family. */
  readonly stage: number;
  readonly types: readonly TypeName[];
  /** The types of the damaging attacks it can learn. */
  readonly learnable: readonly TypeName[];
  /** Empty when nothing is known to make it hard. */
  readonly hardToGet: readonly HardToGet[];
  /** The lowest that you can have it at, by finding, evolving or breeding it; null when that isn't known. */
  readonly level: number | null;
  /** The same without evolutions that take more than reaching a level, such as an item or friendship. */
  readonly plainLevel: number | null;
  /** Whether it takes more than a level to evolve into it, except from a baby Pokémon. */
  readonly takesMore: boolean;
}

type HardRow = readonly [
  rarity: 0 | 1 | 2,
  /** A bit for each of `GAMES` where it takes a trade: without DLC, then with. */
  trade: number,
  tradeWithDlc: number,
  /** The only versions to have it, by place in `GAMES`: without DLC, then with; empty if it's in all. */
  versions: readonly (readonly [game: number, only: string, onlyWithDlc: string])[],
  /** Where it waits for the end of the story, by place in `GAMES`: without DLC, then with. */
  endgame: readonly (readonly [game: number, wait: Wait, waitWithDlc: Wait])[],
];

/** 0 when it doesn't wait, or 1 when it does, plus 2 if raids have it sooner and 4 if it can be bred sooner. */
type Wait = 0 | 1 | 3 | 5 | 7;

/** One line of pokedex.json, written by scripts/update-pokedex.ts. */
type Row = readonly [
  id: number,
  name: string,
  /** Without the "Pokémon" that ends them all. */
  kind: string,
  family: number,
  stage: number,
  types: string,
  /** Earlier types, each with the last generation that had them, oldest first. */
  past: readonly (readonly [lastGeneration: number, types: string])[],
  /** For each of `GAMES`, a bit for each learnable type in `AllTypes` order; -1 when absent. */
  attacks: readonly number[],
  /** A bit for each of `GAMES` that has it only with DLC. */
  dlcOnly: number,
  /** For each of `GAMES`, the lowest level, or two where DLC changes it: without, then with; 0 if unknown. */
  levels: readonly (number | readonly [without: number, withDlc: number])[],
  /** The same without evolutions that take more than a level, by place in `GAMES`, where that differs. */
  plainLevels: readonly (readonly [game: number, without: number, withDlc: number])[],
  /** A bit for each of `GAMES` where it takes more than a level to evolve into it, except from a baby. */
  takesMore: number,
  hard?: HardRow,
];

const ABSENT = -1;
const ROWS = JSON.parse(data) as readonly Row[];
const NAMES: ReadonlyMap<number, string> = new Map(ROWS.map(([id, name]) => [id, name]));

const RARITIES = [null, 'Legendary', 'Mythical'] as const;
const WAITS: Readonly<Record<Wait, string | null>> = {
  0: null,
  1: 'Only after beating the game',
  3: 'Only after beating the game, except in raids',
  5: 'Only after beating the game, except by breeding',
  7: 'Only after beating the game, except in raids or by breeding',
};

function reasons(hard: HardRow | undefined, game: Game, index: number): readonly HardToGet[] {
  if (!hard) return [];
  const [rarityCode, trade, tradeWithDlc, versions, endgame] = hard;
  const rarity = RARITIES[rarityCode];
  const [, only, onlyWithDlc] = versions.find(([place]) => place === index) ?? [index, '', ''];
  const names = game.includesDlc ? onlyWithDlc : only;
  const [, wait, waitWithDlc] = endgame.find(([place]) => place === index) ?? [index, 0, 0];
  const waits = WAITS[game.includesDlc ? waitWithDlc : wait];
  const needsTrade = ((game.includesDlc ? tradeWithDlc : trade) & (1 << index)) !== 0;
  return [
    ...(rarity ? [{ kind: 'legendary', text: rarity } as const] : []),
    ...(needsTrade ? [{ kind: 'trade', text: 'Evolves by trading' } as const] : []),
    ...(names ? [{ kind: 'version', text: `Only in ${names}` } as const] : []),
    ...(waits ? [{ kind: 'endgame', text: waits } as const] : []),
  ];
}

function toLevel(known: Row[9][number], game: Game): number | null {
  const level = typeof known === 'number' ? known : known[game.includesDlc ? 1 : 0];
  return level === 0 ? null : level;
}

function toEntry(row: Row, game: Game): readonly DexEntry[] {
  const [id, name, kind, family, stage, currentTypes, past, attacks, dlcOnly, levels, plainLevels, takesMore, hard] = row;
  const index = GAMES.findIndex(({ id: gameId }) => gameId === game.id);
  const mask = attacks[index] ?? ABSENT;
  if (mask === ABSENT) return [];
  if (!game.includesDlc && (dlcOnly & (1 << index)) !== 0) return [];
  const [, types] = past.find(([last]) => game.generation <= last) ?? [null, currentTypes];
  const level = toLevel(levels[index] ?? 0, game);
  const plain = plainLevels.find(([place]) => place === index);
  const learnable = AllTypes.filter((_, bit) => (mask & (1 << bit)) !== 0).map((type) => type.name);
  return [
    {
      id,
      name,
      kind: `${kind} Pokémon`,
      family,
      stage,
      types: types.split('/').filter(isTypeName),
      learnable,
      hardToGet: reasons(hard, game, index),
      level,
      plainLevel: plain ? toLevel([plain[1], plain[2]], game) : level,
      takesMore: (takesMore & (1 << index)) !== 0,
    },
  ];
}

const loaded = new Map<Game, readonly DexEntry[]>();

/** Every Pokémon in a game, families together. */
export function pokedexFor(game: Game): readonly DexEntry[] {
  const known = loaded.get(game);
  if (known) return known;
  const entries = ROWS.flatMap((row) => toEntry(row, game));
  loaded.set(game, entries);
  return entries;
}

function combinationKey(types: readonly TypeName[]): string {
  return [...types].sort().join('/');
}

/** Works something out once for each game and highest level; null for no such level. */
function remembered<T>(
  workOut: (game: Game, maxLevel: number | null) => T,
): (game: Game, maxLevel?: number | null) => T {
  const known = new Map<Game, Map<number | null, T>>();
  return (game, maxLevel = null) => {
    const byLevel = known.get(game) ?? new Map<number | null, T>();
    known.set(game, byLevel);
    const before = byLevel.get(maxLevel);
    if (before !== undefined) return before;
    const result = workOut(game, maxLevel);
    byLevel.set(maxLevel, result);
    return result;
  };
}

/**
 * Those met by a level: caught, or evolved by level alone. What an item could evolve sooner is only met
 * where it is caught, if it is.
 */
function metBy(game: Game, maxLevel: number | null): readonly DexEntry[] {
  if (maxLevel === null) return pokedexFor(game);
  return pokedexFor(game).filter(({ level, plainLevel }) => {
    const met = plainLevel ?? level;
    return met !== null && met <= maxLevel;
  });
}

/** For each type combination met by the level, how many evolution families have it. */
const linesByTypes = remembered((game, maxLevel): ReadonlyMap<string, number> => {
  const byTypes = Map.groupBy(metBy(game, maxLevel), (entry) => combinationKey(entry.types));
  return new Map(
    [...byTypes].map(([key, entries]) => [key, new Set(entries.map(({ family }) => family)).size]),
  );
});

/** How many evolution families have a Pokémon with exactly these types, in any order. */
export function linesWith(types: readonly TypeName[], game: Game, maxLevel?: number | null): number {
  return linesByTypes(game, maxLevel).get(combinationKey(types)) ?? 0;
}

function linesOf(pairing: Pokemon, game: Game, maxLevel: number | null): number {
  return linesWith(pokemonTypes(pairing).map(({ name }) => name), game, maxLevel);
}

/** The single types and pairs that at least one Pokémon in the game has. */
export const pairingsFor = remembered((game, maxLevel): readonly Pokemon[] =>
  pairingsIn(chartFor(game.generation)).filter((pairing) => linesOf(pairing, game, maxLevel) > 0),
);

/** A combination is common with at least this many evolution lines. */
const COMMON_LINES = 3;

/** Those of `pairingsFor` that you can expect to meet, because many Pokémon have them. */
export const commonPairings = remembered(
  (game, maxLevel): ReadonlySet<Pokemon> =>
    new Set(
      pairingsFor(game, maxLevel).filter((pairing) => linesOf(pairing, game, maxLevel) >= COMMON_LINES),
    ),
);

/** Sorts the combinations with the most evolution lines first. */
export function byLines(
  pairings: readonly Pokemon[],
  game: Game,
  maxLevel: number | null,
): readonly Pokemon[] {
  return pairings.toSorted((a, b) => linesOf(b, game, maxLevel) - linesOf(a, game, maxLevel));
}

export function findPokemon(id: number, game: Game): DexEntry | undefined {
  return pokedexFor(game).find((entry) => entry.id === id);
}

/** A Pokémon's name, whether or not it is in the chosen game. */
export function nameOfPokemon(id: number): string | undefined {
  return NAMES.get(id);
}

/** Letters and digits only, so accents, spaces and punctuation don't matter. */
function plain(text: string): string {
  return text
    .normalize('NFD')
    .toLowerCase()
    .replace(/♀/g, 'f')
    .replace(/♂/g, 'm')
    .replace(/[^a-z0-9]/g, '');
}

/** Those whose name contains the text, in the order given; all of them for no text. */
export function filterByName<T extends { readonly name: string }>(entries: readonly T[], text: string): readonly T[] {
  const wanted = plain(text);
  return entries.filter(({ name }) => plain(name).includes(wanted));
}

/** Those whose name contains the text; names that start with it come first. */
export function searchByName<T extends { readonly name: string }>(
  entries: readonly T[],
  text: string,
  limit: number,
): readonly T[] {
  const wanted = plain(text);
  if (wanted === '') return [];
  const matches = filterByName(entries, text);
  const starts = matches.filter(({ name }) => plain(name).startsWith(wanted));
  return [...starts, ...matches.filter((entry) => !starts.includes(entry))].slice(0, limit);
}

/** Pokémon with exactly these types, in any order. */
export function withTypes(
  entries: readonly DexEntry[],
  types: readonly TypeName[],
): readonly DexEntry[] {
  return entries.filter(
    (entry) =>
      entry.types.length === types.length && entry.types.every((type) => types.includes(type)),
  );
}

/** Splits a list into evolution families, keeping its order. */
export function inFamilies(entries: readonly DexEntry[]): readonly (readonly DexEntry[])[] {
  return [...Map.groupBy(entries, (entry) => entry.family).values()];
}
