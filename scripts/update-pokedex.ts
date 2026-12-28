/**
 * Refreshes the Pokémon data and pixel art the app ships with, from PokéAPI's public files on GitHub.
 * Run by hand when a new game comes out: `pnpm update-pokedex`.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Generation, TypeName } from '../src/shared/types';
import { AllTypes, chartFor, effectiveness, GENERATIONS } from '../src/shared/types';

const CSV_URL = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/';
const SPRITE_URL = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
const DATA_FILE = fileURLToPath(new URL('../src/client/pokedex/pokedex.json', import.meta.url));
const SPRITE_DIR = fileURLToPath(new URL('../public/sprites/', import.meta.url));

const ENGLISH = '9';
const STATUS_MOVE = '1';

/** Their damage ignores type matchups (or, for Hidden Power, its type varies). */
const UNTYPED_MOVES: ReadonlySet<string> = new Set([
  'bide', 'comeuppance', 'counter', 'dragon-rage', 'endeavor', 'final-gambit', 'fissure',
  'guardian-of-alola', 'guillotine', 'hidden-power', 'horn-drill', 'metal-burst', 'mirror-coat',
  'natures-madness', 'night-shade', 'psywave', 'ruination', 'seismic-toss', 'sheer-cold',
  'sonic-boom', 'super-fang',
]);

/** Species that evolve only from a regional form of the one before. */
const EVOLVES_FROM_REGION: Readonly<Record<string, string>> = {
  obstagoon: 'galar',
  perrserker: 'galar',
  cursola: 'galar',
  sirfetchd: 'galar',
  'mr-rime': 'galar',
  runerigus: 'galar',
  sneasler: 'hisui',
  overqwil: 'hisui',
  clodsire: 'paldea',
};

type Row = Readonly<Record<string, string>>;

function parseLine(line: string): readonly string[] {
  return [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(
    ([, quoted, plain]) => quoted?.replaceAll('""', '"') ?? plain ?? '',
  );
}

async function readTable(name: string): Promise<readonly Row[]> {
  const response = await fetch(`${CSV_URL}${name}.csv`);
  if (!response.ok) throw new Error(`${name}.csv: ${response.status}`);
  const [header = '', ...lines] = (await response.text()).trim().split(/\r?\n/);
  const columns = parseLine(header);
  return lines.map((line) => {
    const values = parseLine(line);
    return Object.fromEntries(columns.map((column, i) => [column, values[i] ?? '']));
  });
}

function cell(row: Row, column: string): string {
  const value = row[column];
  if (value === undefined) throw new Error(`No column ${column}`);
  return value;
}

function groupBy(rows: readonly Row[], column: string): ReadonlyMap<string, readonly Row[]> {
  return Map.groupBy(rows, (row) => cell(row, column));
}

function must<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`Missing ${what}`);
  return value;
}

const [
  pokemonRows, speciesRows, typeRows, pastTypeRows, learnRows, moveRows, moveChangeRows, versionRows,
  typeNameRows, chartRows, pastChartRows, formRows, speciesNameRows, formNameRows,
] = await Promise.all(
  [
    'pokemon', 'pokemon_species', 'pokemon_types', 'pokemon_types_past', 'pokemon_moves', 'moves',
    'move_changelog', 'version_groups', 'types', 'type_efficacy', 'type_efficacy_past',
    'pokemon_forms', 'pokemon_species_names', 'pokemon_form_names',
  ].map(readTable),
) as [
  readonly Row[], readonly Row[], readonly Row[], readonly Row[], readonly Row[], readonly Row[],
  readonly Row[], readonly Row[], readonly Row[], readonly Row[], readonly Row[], readonly Row[],
  readonly Row[], readonly Row[],
];

const typeById = new Map<string, TypeName>();
for (const row of typeNameRows) {
  const type = AllTypes.find(({ label }) => label.toLowerCase() === cell(row, 'identifier'));
  if (type) typeById.set(cell(row, 'id'), type.name);
}

/** The value that applied in a generation, when older values are listed by the last one they held in. */
function pastRow(rows: readonly Row[], generation: number): number | null {
  const ends = rows.map((row) => Number(cell(row, 'generation_id'))).filter((end) => end >= generation);
  return ends.length === 0 ? null : Math.min(...ends);
}

function checkCharts(): void {
  const pairKey = (row: Row): string => `${cell(row, 'damage_type_id')}/${cell(row, 'target_type_id')}`;
  const past = Map.groupBy(pastChartRows, pairKey);
  for (const generation of GENERATIONS) {
    const { find } = chartFor(generation);
    for (const row of chartRows) {
      const attack = find(typeById.get(cell(row, 'damage_type_id')) ?? '');
      const target = find(typeById.get(cell(row, 'target_type_id')) ?? '');
      if (!attack || !target) continue;
      const older = past.get(pairKey(row)) ?? [];
      const end = pastRow(older, generation);
      const source = older.find((r) => Number(cell(r, 'generation_id')) === end) ?? row;
      const expected = Number(cell(source, 'damage_factor')) / 100;
      if (effectiveness(attack, target) !== expected) {
        throw new Error(`Gen ${generation}: ${attack.label} on ${target.label} should be ${expected}`);
      }
    }
  }
}

const generationOf = new Map(
  versionRows.map((row) => [cell(row, 'id'), Number(cell(row, 'generation_id'))]),
);
const versionOrder = new Map(versionRows.map((row) => [cell(row, 'id'), Number(cell(row, 'order'))]));
const moveChanges = groupBy(
  moveChangeRows.filter((row) => cell(row, 'type_id') !== ''),
  'move_id',
);
const moves = new Map(moveRows.map((row) => [cell(row, 'id'), row]));

/** The type a move had in a set of games, or null when it has none that counts. */
function moveType(moveId: string, versionGroup: string): TypeName | null {
  const move = must(moves.get(moveId), `move ${moveId}`);
  if (cell(move, 'damage_class_id') === STATUS_MOVE) return null;
  if (UNTYPED_MOVES.has(cell(move, 'identifier'))) return null;
  const order = (id: string): number => must(versionOrder.get(id), `games ${id}`);
  const [change] = (moveChanges.get(moveId) ?? [])
    .filter((row) => order(cell(row, 'changed_in_version_group_id')) > order(versionGroup))
    .sort(
      (a, b) =>
        order(cell(a, 'changed_in_version_group_id')) - order(cell(b, 'changed_in_version_group_id')),
    );
  return typeById.get(cell(change ?? move, 'type_id')) ?? null;
}

function toGeneration(number: number): Generation {
  return must(GENERATIONS.find((generation) => generation === number), `generation ${number}`);
}

type Learnset = Map<number, Set<TypeName>>;
const learnsets = new Map<string, Learnset>();
for (const row of learnRows) {
  const versionGroup = cell(row, 'version_group_id');
  const generation = must(generationOf.get(versionGroup), `games ${versionGroup}`);
  const learnset: Learnset = learnsets.get(cell(row, 'pokemon_id')) ?? new Map<number, Set<TypeName>>();
  learnsets.set(cell(row, 'pokemon_id'), learnset);
  const types = learnset.get(generation) ?? new Set<TypeName>();
  learnset.set(generation, types);
  if (cell(must(moves.get(cell(row, 'move_id')), 'move'), 'identifier') === 'sketch') {
    // Copies any move it sees.
    for (const { name } of chartFor(toGeneration(generation)).types) types.add(name);
  }
  const type = moveType(cell(row, 'move_id'), versionGroup);
  if (type) types.add(type);
}

const species = new Map(speciesRows.map((row) => [cell(row, 'id'), row]));
const pokemonBySpecies = groupBy(pokemonRows, 'species_id');
const typesByPokemon = groupBy(typeRows, 'pokemon_id');
const pastTypesByPokemon = groupBy(pastTypeRows, 'pokemon_id');

function typesText(rows: readonly Row[]): string {
  return [...rows]
    .sort((a, b) => Number(cell(a, 'slot')) - Number(cell(b, 'slot')))
    .map((row) => must(typeById.get(cell(row, 'type_id')), 'type'))
    .join('/');
}

function currentTypes(pokemon: Row): string {
  return typesText(typesByPokemon.get(cell(pokemon, 'id')) ?? []);
}

function pastTypes(pokemon: Row): readonly (readonly [number, string])[] {
  const byEnd = groupBy(pastTypesByPokemon.get(cell(pokemon, 'id')) ?? [], 'generation_id');
  return [...byEnd]
    .map(([end, rows]) => [Number(end), typesText(rows)] as const)
    .sort(([a], [b]) => a - b);
}

function region(pokemon: Row): string | undefined {
  return /-(alola|galar|hisui|paldea)/.exec(cell(pokemon, 'identifier'))?.[1];
}

/** The Pokémon this one evolves from, matching regional forms. */
function evolvesFrom(pokemon: Row): Row | undefined {
  const own = must(species.get(cell(pokemon, 'species_id')), 'species');
  const earlier = pokemonBySpecies.get(cell(own, 'evolves_from_species_id')) ?? [];
  const wanted = EVOLVES_FROM_REGION[cell(own, 'identifier')] ?? region(pokemon);
  return (
    earlier.find((row) => wanted !== undefined && region(row) === wanted) ??
    earlier.find((row) => cell(row, 'is_default') === '1')
  );
}

/** Damaging attack types it can have in a generation, or null when it isn't in those games. */
function learnable(pokemon: Row, generation: number): ReadonlySet<TypeName> | null {
  const own = learnsets.get(cell(pokemon, 'id'))?.get(generation);
  if (!own) return null;
  const earlier = evolvesFrom(pokemon);
  return new Set([...own, ...((earlier && learnable(earlier, generation)) ?? [])]);
}

function toMask(types: ReadonlySet<TypeName> | null): number {
  if (types === null) return -1;
  return AllTypes.reduce((mask, { name }, bit) => (types.has(name) ? mask | (1 << bit) : mask), 0);
}

function stage(pokemon: Row): number {
  let count = 0;
  let from = cell(must(species.get(cell(pokemon, 'species_id')), 'species'), 'evolves_from_species_id');
  while (from !== '') {
    count += 1;
    from = cell(must(species.get(from), 'species'), 'evolves_from_species_id');
  }
  return count;
}

const familyOf = new Map<string, number>();
for (const members of groupBy(speciesRows, 'evolution_chain_id').values()) {
  const first = Math.min(...members.map((row) => Number(cell(row, 'id'))));
  for (const row of members) familyOf.set(cell(row, 'id'), first);
}

const speciesNames = new Map(
  speciesNameRows
    .filter((row) => cell(row, 'local_language_id') === ENGLISH)
    .map((row) => [cell(row, 'pokemon_species_id'), cell(row, 'name')]),
);
const formNames = new Map(
  formNameRows
    .filter((row) => cell(row, 'local_language_id') === ENGLISH)
    .map((row) => [cell(row, 'pokemon_form_id'), cell(row, 'pokemon_name')]),
);
const defaultForms = new Map(
  formRows
    .filter((row) => cell(row, 'is_default') === '1')
    .map((row) => [cell(row, 'pokemon_id'), cell(row, 'id')]),
);

function nameOf(pokemon: Row): string {
  if (cell(pokemon, 'is_default') === '1') {
    return must(speciesNames.get(cell(pokemon, 'species_id')), 'species name');
  }
  const form = must(defaultForms.get(cell(pokemon, 'id')), 'form');
  return must(formNames.get(form), `name of ${cell(pokemon, 'identifier')}`);
}

/** The usual form of each species, then others whose types are new. */
function listed(forms: readonly Row[]): readonly Row[] {
  const usualFirst = [...forms].sort(
    (a, b) =>
      Number(cell(b, 'is_default')) - Number(cell(a, 'is_default')) ||
      Number(cell(a, 'id')) - Number(cell(b, 'id')),
  );
  const seen = new Set<string>();
  return usualFirst.filter((form) => {
    const types = currentTypes(form).split('/').sort().join('/');
    if (seen.has(types) || !learnsets.has(cell(form, 'id'))) return false;
    seen.add(types);
    return true;
  });
}

checkCharts();

const entries = [...pokemonBySpecies.values()]
  .flatMap(listed)
  .map((pokemon) => ({
    id: Number(cell(pokemon, 'id')),
    species: Number(cell(pokemon, 'species_id')),
    family: must(familyOf.get(cell(pokemon, 'species_id')), 'family'),
    stage: stage(pokemon),
    name: nameOf(pokemon),
    types: currentTypes(pokemon),
    past: pastTypes(pokemon),
    masks: GENERATIONS.map((generation: Generation) => toMask(learnable(pokemon, generation))),
  }))
  .sort((a, b) => a.family - b.family || a.stage - b.stage || a.species - b.species || a.id - b.id);

mkdirSync(SPRITE_DIR, { recursive: true });
const missing = entries.filter(({ id }) => !existsSync(`${SPRITE_DIR}${id}.png`));
const AT_ONCE = 24;
for (let start = 0; start < missing.length; start += AT_ONCE) {
  await Promise.all(
    missing.slice(start, start + AT_ONCE).map(async ({ id, name }) => {
      const response = await fetch(`${SPRITE_URL}${id}.png`);
      if (!response.ok) {
        console.warn(`No art for ${name} (${id}): ${response.status}`);
        return;
      }
      writeFileSync(`${SPRITE_DIR}${id}.png`, new Uint8Array(await response.arrayBuffer()));
    }),
  );
}

mkdirSync(fileURLToPath(new URL('.', new URL('../src/client/pokedex/pokedex.json', import.meta.url))), {
  recursive: true,
});
const lines = entries.map(({ id, name, family, stage: evolution, types, past, masks }) =>
  JSON.stringify([id, name, family, evolution, types, past, masks]),
);
writeFileSync(DATA_FILE, `[\n${lines.join(',\n')}\n]\n`);
console.log(`${entries.length} Pokémon, ${missing.length} new pictures`);
