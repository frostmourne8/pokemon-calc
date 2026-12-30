/**
 * What each attack does in each game: its type, kind, power and PP, and its effect in a sentence or two.
 * PokéAPI doesn't record what changed in the newest games, so most come from Pokémon Showdown (MIT licence):
 * https://github.com/smogon/pokemon-showdown. It has neither Legends game, so those come from Serebii.
 */
const SHOWDOWN_URL =
  'https://raw.githubusercontent.com/smogon/pokemon-showdown/3d04c821e98f0eb57591433cd517e0a25963319e/data/';

export type Kind = 'status' | 'physical' | 'special';

export interface MoveFacts {
  /** In English, lower case; null when it had none of today's types. */
  readonly type: string | null;
  readonly kind: Kind;
  /** 0 when it does no damage, or as much as something else decides. */
  readonly power: number;
  /** Uses, or seconds to wait where `usesCooldown`. */
  readonly pp: number;
  /** Its effect, in English. */
  readonly about: string;
}

/** By the attack's name in letters and digits only, such as "dragonclaw". */
export type MoveTable = ReadonlyMap<string, MoveFacts>;

export function moveKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.text();
}

type Fields = Readonly<Record<string, string>>;
type RawTable = ReadonlyMap<string, Fields>;

/** Reads the plain values out of Showdown's code without running it. */
async function readShowdown(path: string): Promise<RawTable> {
  const table = new Map<string, Record<string, string>>();
  let current: Record<string, string> = {};
  for (const line of (await fetchText(`${SHOWDOWN_URL}${path}`)).split(/\r?\n/)) {
    const key = /^\t"?(\w+)"?: \{/.exec(line)?.[1];
    if (key !== undefined) {
      current = {};
      table.set(key, current);
    }
    const [, field, value] = /^\t\t(basePower|pp|category|type): "?([^",]+)"?,/.exec(line) ?? [];
    if (field !== undefined && value !== undefined) current[field] = value;
  }
  return table;
}

/**
 * Reads the short descriptions: under "newest" those of the newest game, and under the name of an older
 * one, such as "gen4", those that were different then.
 */
async function readDescriptions(): Promise<ReadonlyMap<string, RawTable>> {
  const tables = new Map<string, Map<string, Fields>>();
  let key = '';
  let version = 'newest';
  for (const line of (await fetchText(`${SHOWDOWN_URL}text/moves.ts`)).split(/\r?\n/)) {
    const nextKey = /^\t"?(\w+)"?: \{/.exec(line)?.[1];
    const nextVersion = /^\t\t(\w+): \{/.exec(line)?.[1];
    if (nextKey !== undefined) key = nextKey;
    if (nextVersion !== undefined) version = nextVersion;
    else if (nextKey !== undefined || line.startsWith('\t\t}')) version = 'newest';
    const text = /^\t+shortDesc: ("(?:[^"\\]|\\.)*")/.exec(line)?.[1];
    if (text === undefined) continue;
    const table = tables.get(version) ?? new Map<string, Fields>();
    tables.set(version, table.set(key, { about: (JSON.parse(text) as string).trim().replaceAll('Pokemon', 'Pokémon') }));
  }
  return tables;
}

/** Older games list only what differs from the next newer ones. */
function withChanges(newer: RawTable, changes: RawTable): RawTable {
  const keys = new Set([...newer.keys(), ...changes.keys()]);
  return new Map([...keys].map((key) => [key, { ...newer.get(key), ...changes.get(key) }]));
}

/** Until Gen 4 the type decided whether an attack was special. */
const SPECIAL_TYPES = new Set(['fire', 'water', 'grass', 'electric', 'ice', 'psychic', 'dragon', 'dark']);

function toFacts(fields: Fields, generation: number): MoveFacts | null {
  const { basePower, pp, category, type, about = '' } = fields;
  if (basePower === undefined || pp === undefined || category === undefined || type === undefined) return null;
  const typeName = type === '???' ? null : type.toLowerCase();
  const isStatus = category === 'Status';
  const byType = generation <= 3 && typeName !== null;
  const isSpecial = byType ? SPECIAL_TYPES.has(typeName) : category === 'Special';
  const power = Number(basePower);
  return {
    type: typeName,
    kind: isStatus ? 'status' : isSpecial ? 'special' : 'physical',
    // Some with no power of their own are given 1.
    power: power <= 1 ? 0 : power,
    pp: Number(pp),
    about,
  };
}

function toMoveTable(raw: RawTable, generation: number): MoveTable {
  return new Map(
    [...raw].flatMap(([key, fields]) => {
      const facts = toFacts(fields, generation);
      return facts ? [[key, facts] as const] : [];
    }),
  );
}

const SEREBII_KINDS: Readonly<Record<string, Kind>> = {
  physical: 'physical',
  special: 'special',
  other: 'status',
};

/** A table of name, type, kind, PP or cooldown, power, and last its description from the game. */
async function readSerebii(path: string): Promise<MoveTable> {
  const page = await fetchText(`https://www.serebii.net/${path}`);
  return new Map(
    page.split('<tr').flatMap((row): readonly (readonly [string, MoveFacts])[] => {
      const cells = [...row.matchAll(/<td[^>]*>(.*?)<\/td>/gs)].map(([, content = '']) => content);
      const [name = '', type = '', kind = '', pp = '', power = ''] = cells;
      const typeName = /type\/(\w+)\.gif/.exec(type)?.[1];
      const kindName = SEREBII_KINDS[/type\/(\w+)\.png/.exec(kind)?.[1] ?? ''];
      if (typeName === undefined || kindName === undefined) return [];
      const text = (cell: string): string =>
        cell.replace(/<[^>]+>/g, '').replaceAll('&eacute;', 'é').replace(/\s+/g, ' ').trim();
      const uses = Number(text(pp));
      if (!(uses > 0)) throw new Error(`${path}: can't read ${text(name)}`);
      const facts = { type: typeName, kind: kindName, power: Number(text(power)) || 0, pp: uses };
      return [[moveKey(text(name)), { ...facts, about: text(cells.at(-1) ?? '') }]];
    }),
  );
}

/** By the id of the game. */
export async function readMoves(): Promise<ReadonlyMap<string, MoveTable>> {
  const older = [8, 7, 6, 5, 4, 3, 2, 1];
  const [texts, newest, letsGo, diamond, arceus, za, ...changes] = await Promise.all([
    readDescriptions(),
    readShowdown('moves.ts'),
    readShowdown('mods/gen7letsgo/moves.ts'),
    readShowdown('mods/gen8bdsp/moves.ts'),
    readSerebii('legendsarceus/attacks.shtml'),
    readSerebii('legendsz-a/attacks.shtml'),
    ...older.map((generation) => readShowdown(`mods/gen${generation}/moves.ts`)),
  ]);
  const described = (table: RawTable, version: string): RawTable => withChanges(table, texts.get(version) ?? new Map());
  const raw = new Map([[9, described(newest, 'newest')]]);
  older.forEach((generation, index) => {
    const change = described(changes[index] ?? new Map(), `gen${generation}`);
    raw.set(generation, withChanges(raw.get(generation + 1) ?? new Map(), change));
  });
  const of = (generation: number, more: RawTable = new Map()): MoveTable =>
    toMoveTable(withChanges(raw.get(generation) ?? new Map(), more), generation);
  return new Map([
    ...[1, 2, 3, 4, 5, 6].map((generation) => [`gen-${generation}`, of(generation)] as const),
    ['sun-moon', of(7)],
    ['lets-go', of(7, described(letsGo, 'gen7letsgo'))],
    ['sword-shield', of(8)],
    ['brilliant-diamond', of(8, described(diamond, 'gen8bdsp'))],
    ['legends-arceus', arceus],
    ['scarlet-violet', of(9)],
    ['legends-za', za],
  ]);
}
