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
  /** Shared by everything in the same evolution family. */
  readonly family: number;
  /** How many evolutions it is from the start of its family. */
  readonly stage: number;
  readonly types: readonly TypeName[];
  /** The types of the damaging attacks it can learn. */
  readonly learnable: readonly TypeName[];
  /** Empty when nothing is known to make it hard. */
  readonly hardToGet: readonly HardToGet[];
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
  family: number,
  stage: number,
  types: string,
  /** Earlier types, each with the last generation that had them, oldest first. */
  past: readonly (readonly [lastGeneration: number, types: string])[],
  /** For each of `GAMES`, a bit for each learnable type in `AllTypes` order; -1 when absent. */
  attacks: readonly number[],
  /** A bit for each of `GAMES` that has it only with DLC. */
  dlcOnly: number,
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

function toEntry(row: Row, game: Game): readonly DexEntry[] {
  const [id, name, family, stage, currentTypes, past, attacks, dlcOnly, hard] = row;
  const index = GAMES.findIndex(({ id: gameId }) => gameId === game.id);
  const mask = attacks[index] ?? ABSENT;
  if (mask === ABSENT) return [];
  if (!game.includesDlc && (dlcOnly & (1 << index)) !== 0) return [];
  const [, types] = past.find(([last]) => game.generation <= last) ?? [null, currentTypes];
  const learnable = AllTypes.filter((_, bit) => (mask & (1 << bit)) !== 0).map((type) => type.name);
  return [
    {
      id,
      name,
      family,
      stage,
      types: types.split('/').filter(isTypeName),
      learnable,
      hardToGet: reasons(hard, game, index),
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

const loadedPairings = new Map<Game, readonly Pokemon[]>();

/** The single types and pairs that at least one Pokémon in the game has. */
export function pairingsFor(game: Game): readonly Pokemon[] {
  const known = loadedPairings.get(game);
  if (known) return known;
  const existing = new Set(pokedexFor(game).map(({ types }) => combinationKey(types)));
  const pairings = pairingsIn(chartFor(game.generation)).filter((pairing) =>
    existing.has(combinationKey(pokemonTypes(pairing).map(({ name }) => name))),
  );
  loadedPairings.set(game, pairings);
  return pairings;
}

const loadedLines = new Map<Game, ReadonlyMap<string, number>>();

/** How many evolution families have a Pokémon with exactly these types, in any order. */
export function linesWith(types: readonly TypeName[], game: Game): number {
  let lines = loadedLines.get(game);
  if (!lines) {
    const byTypes = Map.groupBy(pokedexFor(game), (entry) => combinationKey(entry.types));
    lines = new Map(
      [...byTypes].map(([key, entries]) => [key, new Set(entries.map(({ family }) => family)).size]),
    );
    loadedLines.set(game, lines);
  }
  return lines.get(combinationKey(types)) ?? 0;
}

/** A combination is common with at least this many evolution lines. */
const COMMON_LINES = 3;

const loadedCommon = new Map<Game, ReadonlySet<Pokemon>>();

/** Those of `pairingsFor` that you can expect to meet, because many Pokémon have them. */
export function commonPairings(game: Game): ReadonlySet<Pokemon> {
  const known = loadedCommon.get(game);
  if (known) return known;
  const common = new Set(
    pairingsFor(game).filter(
      (pairing) =>
        linesWith(pokemonTypes(pairing).map(({ name }) => name), game) >= COMMON_LINES,
    ),
  );
  loadedCommon.set(game, common);
  return common;
}

/** Sorts the combinations with the most evolution lines first. */
export function byLines(pairings: readonly Pokemon[], game: Game): readonly Pokemon[] {
  const lines = (pairing: Pokemon): number =>
    linesWith(pokemonTypes(pairing).map(({ name }) => name), game);
  return pairings.toSorted((a, b) => lines(b) - lines(a));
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

/** Pokémon whose name contains the text; names that start with it come first. */
export function searchPokemon(
  entries: readonly DexEntry[],
  text: string,
  limit: number,
): readonly DexEntry[] {
  const wanted = plain(text);
  if (wanted === '') return [];
  const matches = entries.filter(({ name }) => plain(name).includes(wanted));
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
