/**
 * Refreshes the Pokémon data and pixel art the app ships with, from PokéAPI's public files on GitHub.
 * Run by hand when a new game comes out: `pnpm update-pokedex`.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Game } from '../src/shared/games';
import { GAMES } from '../src/shared/games';
import type { TypeName } from '../src/shared/types';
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
  typeNameRows, chartRows, pastChartRows, formRows, speciesNameRows, formNameRows, dexGameRows,
  dexNumberRows, evolutionRows, encounterRows, titleRows, titleNameRows,
  conditionRows, encounterConditionRows,
] = await Promise.all(
  [
    'pokemon', 'pokemon_species', 'pokemon_types', 'pokemon_types_past', 'pokemon_moves', 'moves',
    'move_changelog', 'version_groups', 'types', 'type_efficacy', 'type_efficacy_past',
    'pokemon_forms', 'pokemon_species_names', 'pokemon_form_names', 'pokedex_version_groups',
    'pokemon_dex_numbers', 'pokemon_evolution', 'encounters', 'versions', 'version_names',
    'encounter_condition_values', 'encounter_condition_value_map',
  ].map(readTable),
) as [
  readonly Row[], readonly Row[], readonly Row[], readonly Row[], readonly Row[], readonly Row[],
  readonly Row[], readonly Row[], readonly Row[], readonly Row[], readonly Row[], readonly Row[],
  readonly Row[], readonly Row[], readonly Row[], readonly Row[], readonly Row[], readonly Row[],
  readonly Row[], readonly Row[], readonly Row[], readonly Row[],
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

const gameOf = new Map(
  versionRows.flatMap((row) => {
    const name = cell(row, 'identifier');
    const game = GAMES.find(({ versionGroups, dlc = [] }: Game) =>
      [...versionGroups, ...dlc].includes(name),
    );
    return game ? [[cell(row, 'id'), game] as const] : [];
  }),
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

type Learnset = Map<Game, Set<TypeName>>;
const learnsets = new Map<string, Learnset>();
for (const row of learnRows) {
  const versionGroup = cell(row, 'version_group_id');
  const game = must(gameOf.get(versionGroup), `games ${versionGroup} in src/shared/games.ts`);
  const learnset: Learnset = learnsets.get(cell(row, 'pokemon_id')) ?? new Map<Game, Set<TypeName>>();
  learnsets.set(cell(row, 'pokemon_id'), learnset);
  const types = learnset.get(game) ?? new Set<TypeName>();
  learnset.set(game, types);
  if (cell(must(moves.get(cell(row, 'move_id')), 'move'), 'identifier') === 'sketch') {
    // Copies any move it sees.
    for (const { name } of chartFor(game.generation).types) types.add(name);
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

/** Damaging attack types it can have in a game, or null when it isn't in it. */
function learnable(pokemon: Row, game: Game): ReadonlySet<TypeName> | null {
  const own = learnsets.get(cell(pokemon, 'id'))?.get(game);
  if (!own) return null;
  const earlier = evolvesFrom(pokemon);
  return new Set([...own, ...((earlier && learnable(earlier, game)) ?? [])]);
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

interface Listed {
  readonly pokemon: Row;
  readonly games: ReadonlySet<Game>;
}

/** In each game, the usual form of each species, then others whose types are new. */
function listed(forms: readonly Row[]): readonly Listed[] {
  const usualFirst = [...forms].sort(
    (a, b) =>
      Number(cell(b, 'is_default')) - Number(cell(a, 'is_default')) ||
      Number(cell(a, 'id')) - Number(cell(b, 'id')),
  );
  const seen = new Set<string>();
  return usualFirst.flatMap((pokemon) => {
    const types = currentTypes(pokemon).split('/').sort().join('/');
    const games = GAMES.filter(
      (game) =>
        learnsets.get(cell(pokemon, 'id'))?.has(game) === true && !seen.has(`${game.id} ${types}`),
    );
    for (const game of games) seen.add(`${game.id} ${types}`);
    return games.length === 0 ? [] : [{ pokemon, games: new Set<Game>(games) }];
  });
}

/**
 * New Mega Evolutions in Legends: Z-A itself, which PokéAPI says came with its DLC. The DLC's own are
 * listed at https://serebii.net/legendsz-a/dlc-megaevolutions.shtml.
 */
const NOT_FROM_DLC: ReadonlySet<string> = new Set([
  'clefable-mega', 'victreebel-mega', 'starmie-mega', 'dragonite-mega', 'meganium-mega',
  'feraligatr-mega', 'skarmory-mega', 'froslass-mega', 'emboar-mega', 'excadrill-mega',
  'scolipede-mega', 'scrafty-mega', 'eelektross-mega', 'chandelure-mega', 'chesnaught-mega',
  'delphox-mega', 'greninja-mega', 'pyroar-mega', 'floette-mega', 'malamar-mega',
  'barbaracle-mega', 'dragalge-mega', 'hawlucha-mega', 'zygarde-mega', 'drampa-mega',
  'falinks-mega',
]);

/**
 * For games with DLC, forms that need it (or a transfer) though another form of the same species is in
 * the game itself. PokéAPI doesn't say, so these come from https://www.serebii.net: its pages on trades
 * and gifts in each game, and on each Pokémon. For Legends: Z-A it lists no source for Galarian Slowking
 * or Hisuian Sliggoo and Goodra; they are taken to be like the forms beside them.
 */
const FORMS_FROM_DLC: Readonly<Record<string, readonly string[]>> = {
  'sword-shield': [
    'raichu-alola', 'vulpix-alola', 'ninetales-alola', 'diglett-alola', 'dugtrio-alola',
    'meowth-alola', 'persian-alola', 'ponyta', 'rapidash', 'farfetchd', 'weezing', 'corsola',
    'zigzagoon', 'linoone', 'darumaka', 'darmanitan-standard', 'darmanitan-zen', 'stunfisk',
  ],
  'scarlet-violet': [
    'raichu-alola', 'diglett-alola', 'dugtrio-alola', 'meowth-alola', 'persian-alola',
    'growlithe-hisui', 'arcanine-hisui', 'slowpoke-galar', 'slowbro-galar', 'slowking-galar',
    'grimer-alola', 'muk-alola', 'voltorb-hisui', 'electrode-hisui', 'tauros', 'qwilfish-hisui',
    'sneasel-hisui', 'lilligant-hisui', 'zorua-hisui', 'zoroark-hisui', 'braviary-hisui',
    'sliggoo-hisui', 'goodra-hisui', 'avalugg-hisui',
  ],
  'legends-za': [
    'slowbro-galar', 'slowking-galar', 'sliggoo-hisui', 'goodra-hisui', 'avalugg-hisui',
  ],
};

/** In the game itself though its Pokédex leaves them out: a trade there gives a Wooper that evolves into it. */
const NOT_IN_DEX: Readonly<Record<string, readonly string[]>> = { 'scarlet-violet': ['quagsire'] };

/** A name PokéAPI has changed would quietly stop counting. */
function checkFormNames(): void {
  const known = new Set(pokemonRows.map((row) => cell(row, 'identifier')));
  const named = [...Object.values(FORMS_FROM_DLC), ...Object.values(NOT_IN_DEX)].flat();
  const unknown = named.filter((name) => !known.has(name));
  if (unknown.length > 0) throw new Error(`No Pokémon called ${unknown.join(', ')}`);
}

const versionIds = new Map(versionRows.map((row) => [cell(row, 'identifier'), cell(row, 'id')]));

/** The species in the Pokédex that a game comes with; null for games without DLC. */
function baseSpecies(game: Game): ReadonlySet<string> | null {
  if (!game.dlc) return null;
  const dexesOf = (names: readonly string[]): readonly string[] => {
    const ids = names.map((name) => must(versionIds.get(name), `games ${name}`));
    return dexGameRows
      .filter((row) => ids.includes(cell(row, 'version_group_id')))
      .map((row) => cell(row, 'pokedex_id'));
  };
  const extra = dexesOf(game.dlc);
  const base = dexesOf(game.versionGroups).filter((dex) => !extra.includes(dex));
  const found = dexNumberRows.filter((row) => base.includes(cell(row, 'pokedex_id')));
  if (found.length === 0) throw new Error(`No Pokédex for ${game.id}`);
  return new Set(found.map((row) => cell(row, 'species_id')));
}

const baseSpeciesOf = new Map<string, ReadonlySet<string> | null>(GAMES.map((game) => [game.id, baseSpecies(game)]));
const formById = new Map(formRows.map((row) => [cell(row, 'id'), row]));

function needsDlc(pokemon: Row, game: Game): boolean {
  const base = baseSpeciesOf.get(game.id);
  if (!base) return false;
  const identifier = cell(pokemon, 'identifier');
  if (NOT_IN_DEX[game.id]?.includes(identifier)) return false;
  if (FORMS_FROM_DLC[game.id]?.includes(identifier)) return true;
  if (!base.has(cell(pokemon, 'species_id'))) return true;
  const form = must(formById.get(defaultForms.get(cell(pokemon, 'id')) ?? ''), 'form');
  const introducedIn = cell(form, 'introduced_in_version_group_id');
  return (
    (game.dlc ?? []).some((name) => versionIds.get(name) === introducedIn) &&
    !NOT_FROM_DLC.has(identifier)
  );
}

const TRADE = '2';

/** A form that differs only by region, such as Alolan, is found and evolves in its own way. */
function sameRegion(pokemon: Row): readonly Row[] {
  return (pokemonBySpecies.get(cell(pokemon, 'species_id')) ?? []).filter(
    (other) => region(other) === region(pokemon),
  );
}

const pokemonById = new Map(pokemonRows.map((row) => [cell(row, 'id'), row]));

/** By title, such as Sword or one of its DLCs, the known places to get Pokémon. */
const placesByTitle = groupBy(encounterRows, 'version_id');

const conditionNames = new Map(conditionRows.map((row) => [cell(row, 'id'), cell(row, 'identifier')]));
const conditionsByPlace = new Map(
  [...groupBy(encounterConditionRows, 'encounter_id')].map(([place, rows]) => [
    place,
    rows.map((row) => conditionNames.get(cell(row, 'encounter_condition_value_id')) ?? ''),
  ]),
);

/** Conditions that are only met once the story is over. */
const AFTER_STORY = new Set([
  'story-progress-hall-of-fame',
  'story-progress-beat-elite-four-round-two',
  'story-progress-national-dex',
  'story-progress-beat-red',
  'defeated-ghetsis',
]);
const FOG = 'weather-fog';
/** The places data lists fog before the Hall of Fame too, but it waits for the Champion. The DLC may differ. */
const FOG_WAITS = new Set(['sword', 'shield']);
const RAID = 'max-den-rating-';
/** Dens only reach five stars for the Champion. */
const LATE_RAID = 'max-den-rating-5-star';

type When = 'soon' | 'late' | 'raid' | 'late raid';

/** When in the story a place can first be used, with raids kept apart from everything else. */
function whenOpen(place: Row, title: Row): When {
  const conditions = conditionsByPlace.get(cell(place, 'id')) ?? [];
  if (conditions.includes(LATE_RAID)) return 'late raid';
  if (conditions.some((name) => name.startsWith(RAID))) return 'raid';
  if (conditions.includes(FOG) && FOG_WAITS.has(cell(title, 'identifier'))) return 'late';
  // Places that are the same before and after are listed as both, or as neither.
  if (conditions.includes('story-progress-before-hall-of-fame')) return 'soon';
  return conditions.some((name) => AFTER_STORY.has(name)) ? 'late' : 'soon';
}

interface Title {
  readonly name: string;
  /** Which can be found, given, or traded for with someone in the game. */
  readonly found: ReadonlySet<string>;
  /** Those, and any that they evolve into or breed. */
  readonly obtainable: ReadonlySet<string>;
  /** Those that start from a place that opens at the given time. */
  readonly from: Readonly<Record<When, ReadonlySet<string>>>;
  /** The same, without breeding. */
  readonly unbred: Readonly<Record<When, ReadonlySet<string>>>;
}

const knownEvolutions = new Map<Row, readonly Row[]>();

function evolutionsBefore(pokemon: Row): readonly Row[] {
  const known = knownEvolutions.get(pokemon);
  if (known) return known;
  const earlier = evolvesFrom(pokemon);
  const all = earlier ? [earlier, ...evolutionsBefore(earlier)] : [];
  knownEvolutions.set(pokemon, all);
  return all;
}

/** These, and any that they evolve into or breed. */
function withRelatives(found: ReadonlySet<string>, canBreed: boolean): ReadonlySet<string> {
  const bred = [...found].flatMap((id) =>
    canBreed ? evolutionsBefore(must(pokemonById.get(id), `Pokémon ${id}`)) : [],
  );
  const start = new Set([...found, ...bred.map((pokemon) => cell(pokemon, 'id'))]);
  const evolved = pokemonRows.filter((pokemon) =>
    evolutionsBefore(pokemon).some((earlier) => start.has(cell(earlier, 'id'))),
  );
  return new Set([...start, ...evolved.map((pokemon) => cell(pokemon, 'id'))]);
}

function toTitle(row: Row, game: Game, withDlc: boolean): Title {
  const suffix = `-${cell(row, 'identifier')}`;
  const extras = (withDlc ? (game.dlc ?? []) : []).flatMap((name) =>
    titleRows.filter(
      (other) =>
        cell(other, 'version_group_id') === versionIds.get(name) &&
        cell(other, 'identifier').endsWith(suffix),
    ),
  );
  const places = [row, ...extras].flatMap((title) =>
    (placesByTitle.get(cell(title, 'id')) ?? []).map((place) => ({
      id: cell(place, 'pokemon_id'),
      when: whenOpen(place, title),
    })),
  );
  const found = new Set(places.map(({ id }) => id));
  const canBreed = game.generation > 1 && game.id !== 'lets-go';
  const from = (breeding: boolean): Title['from'] => {
    const at = (time: When): ReadonlySet<string> =>
      withRelatives(new Set(places.filter(({ when }) => when === time).map(({ id }) => id)), breeding);
    return { soon: at('soon'), late: at('late'), raid: at('raid'), 'late raid': at('late raid') };
  };
  return {
    name: must(
      titleNameRows.find(
        (name) =>
          cell(name, 'version_id') === cell(row, 'id') && cell(name, 'local_language_id') === ENGLISH,
      ),
      `name of ${suffix}`,
    ).name ?? '',
    found,
    obtainable: withRelatives(found, canBreed),
    from: from(canBreed),
    unbred: from(false),
  };
}

/** The titles that make up a game, in the sets they came out in, leaving out any without places. */
function titlesOf(game: Game, withDlc: boolean): readonly (readonly Title[])[] {
  return game.versionGroups
    .filter((name) => !name.endsWith('-japan'))
    .map((name) =>
      titleRows
        .filter((row) => cell(row, 'version_group_id') === versionIds.get(name))
        .map((row) => toTitle(row, game, withDlc)),
    )
    .filter((titles) => titles.every(({ found }) => found.size > 0));
}

const titlesByGame = GAMES.map((game: Game) => ({
  base: titlesOf(game, false),
  full: titlesOf(game, true),
}));

/** The names of the only titles to have it, if no pair has it in both; otherwise empty. */
function onlyIn(pokemon: Row, sets: readonly (readonly Title[])[]): string {
  const ids = sameRegion(pokemon).map((form) => cell(form, 'id'));
  const having = sets.map((titles) =>
    titles.filter(({ obtainable }) => ids.some((id) => obtainable.has(id))),
  );
  const pairs = having.filter((_, index) => (sets[index]?.length ?? 0) > 1);
  const isSplit = pairs.some(({ length }) => length === 1) && pairs.every(({ length }) => length < 2);
  if (!isSplit) return '';
  return new Intl.ListFormat('en-GB').format(having.flat().map(({ name }) => name));
}

/** Whether it waits for the end of the story in every title that has it, as `Wait` in pokedex.ts. */
function waits(pokemon: Row, sets: readonly (readonly Title[])[]): number {
  const ids = sameRegion(pokemon).map((form) => cell(form, 'id'));
  const titles = sets.flat();
  const opens = (how: 'from' | 'unbred', when: When): boolean =>
    titles.some((title) => ids.some((id) => title[how][when].has(id)));
  const bredSooner = opens('from', 'soon');
  // Some, such as Cleffa, are only ever bred, so they go by their parents.
  const onlyBred = !opens('unbred', 'late');
  if (!opens('from', 'late') || opens('unbred', 'soon') || (onlyBred && bredSooner)) return 0;
  return 1 + (opens('from', 'raid') ? 2 : 0) + (bredSooner ? 4 : 0);
}

/** Whether only a trade with someone gets it: no other way to evolve in the game, and nowhere to find it. */
function needsTrade(pokemon: Row, game: Game, sets: readonly (readonly Title[])[]): boolean {
  // Pokémon don't evolve in Champions; they are recruited as they are.
  if (game.id === 'champions') return false;
  const ids = sameRegion(pokemon).map((form) => cell(form, 'id'));
  if (sets.flat().some(({ found }) => ids.some((id) => found.has(id)))) return false;
  const groups = game.versionGroups.map((name) => must(versionIds.get(name), `games ${name}`));
  const last = Math.max(...groups.map((id) => must(versionOrder.get(id), `games ${id}`)));
  const rows = evolutionRows.filter(
    (row) => cell(row, 'evolved_species_id') === cell(pokemon, 'species_id'),
  );
  const formOf = (row: Row): string => {
    const form = formById.get(cell(row, 'evolved_pokemon_form_id'));
    return form ? cell(form, 'pokemon_id') : '';
  };
  const own = rows.filter((row) => ids.includes(formOf(row)));
  const ways = (own.length > 0 ? own : rows.filter((row) => formOf(row) === '')).filter((row) => {
    const since = cell(row, 'version_group_id');
    // Other ways than the usual one are only for the games they are listed with.
    return cell(row, 'is_default') === '1'
      ? must(versionOrder.get(since), `games ${since}`) <= last
      : groups.includes(since);
  });
  return ways.length > 0 && ways.every((row) => cell(row, 'evolution_trigger_id') === TRADE);
}

/** Why it is hard to get, as `HardRow` in src/client/pokedex/pokedex.ts; null when nothing says so. */
function hardToGet(pokemon: Row, games: ReadonlySet<Game>): unknown {
  const own = must(species.get(cell(pokemon, 'species_id')), 'species');
  const rarity =
    cell(own, 'is_legendary') === '1' ? 1 : cell(own, 'is_mythical') === '1' ? 2 : 0;
  const tradeBits = (which: 'base' | 'full'): number =>
    GAMES.reduce((bits, game, index) => {
      const sets = must(titlesByGame[index], game.id)[which];
      return games.has(game) && needsTrade(pokemon, game, sets) ? bits | (1 << index) : bits;
    }, 0);
  const versions = GAMES.flatMap((game, index) => {
    if (!games.has(game)) return [];
    const { base, full } = must(titlesByGame[index], game.id);
    const names = [onlyIn(pokemon, base), onlyIn(pokemon, full)];
    return names.some((text) => text !== '') ? [[index, ...names]] : [];
  });
  const endgame = GAMES.flatMap((game, index) => {
    if (!games.has(game)) return [];
    const { base, full } = must(titlesByGame[index], game.id);
    const codes = [waits(pokemon, base), waits(pokemon, full)];
    return codes.some((code) => code !== 0) ? [[index, ...codes]] : [];
  });
  const trades = [tradeBits('base'), tradeBits('full')];
  const isEasy =
    rarity === 0 &&
    trades.every((bits) => bits === 0) &&
    versions.length === 0 &&
    endgame.length === 0;
  return isEasy ? null : [rarity, ...trades, versions, endgame];
}

checkCharts();
checkFormNames();

const entries = [...pokemonBySpecies.values()]
  .flatMap(listed)
  .map(({ pokemon, games }) => ({
    id: Number(cell(pokemon, 'id')),
    species: Number(cell(pokemon, 'species_id')),
    family: must(familyOf.get(cell(pokemon, 'species_id')), 'family'),
    stage: stage(pokemon),
    name: nameOf(pokemon),
    types: currentTypes(pokemon),
    past: pastTypes(pokemon),
    masks: GAMES.map((game) => toMask(games.has(game) ? learnable(pokemon, game) : null)),
    dlcOnly: GAMES.reduce(
      (bits, game, index) =>
        games.has(game) && needsDlc(pokemon, game) ? bits | (1 << index) : bits,
      0,
    ),
    hard: hardToGet(pokemon, games),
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
const lines = entries.map(({ id, name, family, stage: evolution, types, past, masks, dlcOnly, hard }) =>
  JSON.stringify([id, name, family, evolution, types, past, masks, dlcOnly, ...(hard ? [hard] : [])]),
);
writeFileSync(DATA_FILE, `[\n${lines.join(',\n')}\n]\n`);
console.log(`${entries.length} Pokémon, ${missing.length} new pictures`);
