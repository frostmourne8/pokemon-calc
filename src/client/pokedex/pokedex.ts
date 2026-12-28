import type { Generation, TypeName } from '../../shared/types';
import { AllTypes, GENERATIONS, isTypeName } from '../../shared/types';
import data from './pokedex.json?raw';

/** A Pokémon as it is in one generation. */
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
}

/** One line of pokedex.json, written by scripts/update-pokedex.ts. */
type Row = readonly [
  id: number,
  name: string,
  family: number,
  stage: number,
  types: string,
  /** Earlier types, each with the last generation that had them, oldest first. */
  past: readonly (readonly [lastGeneration: number, types: string])[],
  /** For each generation, a bit for each learnable type in `AllTypes` order; -1 when absent. */
  attacks: readonly number[],
];

const ABSENT = -1;
const ROWS = JSON.parse(data) as readonly Row[];
const NAMES: ReadonlyMap<number, string> = new Map(ROWS.map(([id, name]) => [id, name]));

function toEntry(row: Row, generation: Generation): readonly DexEntry[] {
  const [id, name, family, stage, currentTypes, past, attacks] = row;
  const mask = attacks[GENERATIONS.indexOf(generation)] ?? ABSENT;
  if (mask === ABSENT) return [];
  const [, types] = past.find(([last]) => generation <= last) ?? [null, currentTypes];
  const learnable = AllTypes.filter((_, bit) => (mask & (1 << bit)) !== 0).map((type) => type.name);
  return [{ id, name, family, stage, types: types.split('/').filter(isTypeName), learnable }];
}

const loaded = new Map<Generation, readonly DexEntry[]>();

/** Every Pokémon in a generation's games, families together. */
export function pokedexFor(generation: Generation): readonly DexEntry[] {
  const known = loaded.get(generation);
  if (known) return known;
  const entries = ROWS.flatMap((row) => toEntry(row, generation));
  loaded.set(generation, entries);
  return entries;
}

export function findPokemon(id: number, generation: Generation): DexEntry | undefined {
  return pokedexFor(generation).find((entry) => entry.id === id);
}

/** A Pokémon's name, whether or not it is in the chosen generation. */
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
