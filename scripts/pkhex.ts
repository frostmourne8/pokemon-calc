/**
 * Where Pokémon are in the games that PokéAPI has no places for, from the tables that PKHeX takes out of
 * the games themselves: https://github.com/kwsch/PKHeX (GPL-3.0). Only the levels end up in the app.
 * The version is fixed, because the layout of the tables is only described by the code that reads them.
 */
const PKHEX_URL =
  'https://raw.githubusercontent.com/kwsch/PKHeX/393742353e7f679f5be8838b30acfd362e05bf98/PKHeX.Core/';
const TABLES = 'Resources/legality/wild/';
const LISTS = 'Legality/Encounters/Data/';

export interface Spot {
  /** The number in the National Pokédex. */
  readonly species: number;
  /** The number the games give its form; 0 is the usual one. */
  readonly form: number;
  readonly level: number;
  readonly needsDlc: boolean;
  /** Whether it waits for the end of the story. */
  readonly late: boolean;
}

async function fetchFile(path: string): Promise<Response> {
  const response = await fetch(`${PKHEX_URL}${path}`);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response;
}

async function readTable(path: string): Promise<Buffer> {
  return Buffer.from(await (await fetchFile(`${TABLES}${path}.pkl`)).arrayBuffer());
}

/** Splits a file into the areas in it. Where each starts takes 4 bytes, or 2 in newer files. */
function areasIn(file: Buffer, offsetSize: 2 | 4 = 4): readonly Buffer[] {
  const startOf = (index: number): number => file.readUIntLE(4 + index * offsetSize, offsetSize);
  return Array.from({ length: file.readUInt16LE(2) }, (_, index) =>
    file.subarray(startOf(index), startOf(index + 1)),
  );
}

function rowsIn(data: Buffer, size: number): readonly Buffer[] {
  if (data.length % size !== 0) throw new Error(`${data.length} bytes aren't rows of ${size}`);
  return Array.from({ length: data.length / size }, (_, index) =>
    data.subarray(index * size, (index + 1) * size),
  );
}

interface Where {
  readonly needsDlc: boolean;
  readonly late: boolean;
}

const ANYWHERE: Where = { needsDlc: false, late: false };

/** Most rows start the same way; the lowest level is in a different place for each kind. */
function toSpot(row: Buffer, levelAt: number, where: Where): Spot {
  return { species: row.readUInt16LE(0), form: row.readUInt8(2), level: row.readUInt8(levelAt), ...where };
}

function numbers(text: string): readonly number[] {
  return text.split(',').map(Number);
}

/** Gifts, trades and one-time encounters, which PKHeX lists in its code in one of these ways. */
function spotsInCode(code: string, whereIs: (location: number) => Where): readonly Spot[] {
  return code.split('\n').flatMap((line): readonly Spot[] => {
    const entry = /^\s*new\((.*)$/.exec(line)?.[1];
    if (entry === undefined) return [];
    const field = (name: string): number | undefined => {
      const value = new RegExp(`\\b${name} = (\\d+)`).exec(entry)?.[1];
      return value === undefined ? undefined : Number(value);
    };
    const where = whereIs(field('Location') ?? 0);
    const form = field('Form') ?? 0;
    // new(TradeNames, 00, SV, species, level)
    const trade = /^TradeNames, *\d+, *SV, *(\d+, *\d+)\)/.exec(entry)?.[1];
    if (trade !== undefined) {
      const [species = 0, level = 0] = numbers(trade);
      return [{ species, form, level, ...where }];
    }
    // new(species, form, level, …) or new(TradeNames, 0, species, form, level)
    const inOrder = /^(?:TradeNames, *\d+, *)?(\d+, *\d+, *\d+)\b/.exec(entry)?.[1];
    if (inOrder !== undefined) {
      const [species = 0, ownForm = 0, level = 0] = numbers(inOrder);
      return [{ species, form: ownForm, level, ...where }];
    }
    const species = field('Species');
    const level = field('Level');
    if (species === undefined || level === undefined) throw new Error(`Can't read ${line.trim()}`);
    return [{ species, form, level, ...where }];
  });
}

async function readCode(path: string, whereIs: (location: number) => Where): Promise<readonly Spot[]> {
  return spotsInCode(await (await fetchFile(`${LISTS}${path}.cs`)).text(), whereIs);
}

const KITAKAMI = 132;
const BLUEBERRY = 172;

/** Places in Scarlet/Violet are numbered in order: Paldea, Kitakami, then Blueberry Academy, which waits. */
function inScarlet(location: number): Where {
  return { needsDlc: location >= KITAKAMI, late: location >= BLUEBERRY };
}

/** Raids with five stars or more wait for the end of the story, wherever they are. */
function raids(file: Buffer, where: Where): readonly Spot[] {
  return rowsIn(file, 24).map((row) =>
    toSpot(row, 7, { ...where, late: where.late || row.readUInt8(18) >= 5 }),
  );
}

async function scarletViolet(): Promise<readonly Spot[]> {
  const [wild, fixed, paldea, kitakami, blueberry, listed] = await Promise.all([
    readTable('Gen9/encounter_wild_paldea'),
    readTable('Gen9/encounter_fixed_paldea'),
    readTable('Gen9/encounter_gem_paldea'),
    readTable('Gen9/encounter_gem_kitakami'),
    readTable('Gen9/encounter_gem_blueberry'),
    readCode('Gen9/Encounters9', inScarlet),
  ]);
  return [
    ...areasIn(wild).flatMap((area) =>
      rowsIn(area.subarray(4), 8).map((row) => toSpot(row, 4, inScarlet(area.readUInt8(0)))),
    ),
    ...rowsIn(fixed, 20).map((row) => toSpot(row, 3, inScarlet(row.readUInt8(16)))),
    ...raids(paldea, ANYWHERE),
    ...raids(kitakami, inScarlet(KITAKAMI)),
    ...raids(blueberry, inScarlet(BLUEBERRY)),
    ...listed,
  ];
}

async function legendsZa(): Promise<readonly Spot[]> {
  // Hyperspace comes with the DLC, once the story is over.
  const hyperspace: Where = { needsDlc: true, late: true };
  const [wild, beyond, listed] = await Promise.all([
    readTable('Gen9/encounter_za'),
    readTable('Gen9/encounter_hyperspace_za'),
    readCode('Gen9/Encounters9a', () => ANYWHERE),
  ]);
  const spots = (file: Buffer, where: Where): readonly Spot[] =>
    areasIn(file, 2).flatMap((area) => rowsIn(area.subarray(4), 8).map((row) => toSpot(row, 4, where)));
  return [...spots(wild, ANYWHERE), ...spots(beyond, hyperspace), ...listed];
}

async function legendsArceus(): Promise<readonly Spot[]> {
  const [wild, listed] = await Promise.all([
    readTable('Gen8/encounter_la'),
    readCode('Gen8/Encounters8a', () => ANYWHERE),
  ]);
  const spots = areasIn(wild).flatMap((area) => {
    // A list of locations, made even, then the kind of place and how many rows there are.
    const start = Math.ceil((area.readUInt8(0) + 1) / 2) * 2;
    const rows = area.subarray(start + 2, start + 2 + area.readUInt8(start + 1) * 8);
    return rowsIn(rows, 8).map((row) => toSpot(row, 4, ANYWHERE));
  });
  return [...spots, ...listed];
}

async function brilliantDiamond(): Promise<readonly Spot[]> {
  const [listed, ...files] = await Promise.all([
    readCode('Gen8/Encounters8b', () => ANYWHERE),
    ...['bd', 'sp', 'bd_underground', 'sp_underground'].map((name) =>
      readTable(`Gen8/encounter_${name}`),
    ),
  ]);
  const spots = files.flatMap(rowsInAreas).map((row) => {
    // The form shares two bytes with the species.
    const both = row.readUInt16LE(0);
    return { species: both & 0x3ff, form: both >> 11, level: row.readUInt8(2), ...ANYWHERE };
  });
  return [...spots, ...listed];
}

function rowsInAreas(file: Buffer): readonly Buffer[] {
  return areasIn(file).flatMap((area) => rowsIn(area.subarray(4), 4));
}

/** By the id of the game. */
export async function readSpots(): Promise<ReadonlyMap<string, readonly Spot[]>> {
  const [scarlet, za, arceus, diamond] = await Promise.all([
    scarletViolet(), legendsZa(), legendsArceus(), brilliantDiamond(),
  ]);
  const games = new Map([
    ['scarlet-violet', scarlet],
    ['legends-za', za],
    ['legends-arceus', arceus],
    ['brilliant-diamond', diamond],
  ]);
  for (const [game, spots] of games) {
    const wrong = spots.find(({ species, level }) => species < 1 || level < 1 || level > 100);
    if (wrong) throw new Error(`${game}: can't be right: ${JSON.stringify(wrong)}`);
  }
  return games;
}
