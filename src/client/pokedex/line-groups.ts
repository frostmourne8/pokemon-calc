import type { DexEntry } from './pokedex';

type Family = readonly DexEntry[];

/** Those of an evolution line that are shown together. */
export interface LineCard {
  readonly members: Family;
  /** Those of the same line on other cards that come before them. */
  readonly earlier: Family;
  /** The rest of the line: what they evolve into, and other kinds of the same stage. */
  readonly later: Family;
}

/** Cards that go under one heading. */
export interface LineGroup {
  readonly name: string;
  readonly cards: readonly LineCard[];
  /** Everything in it, along with those that no card in it shows until it is opened. */
  readonly entries: Family;
}

const BAND = 10;
/** Few are only had later than this, so they go together. */
const LAST_BAND = 60;

function bandOf(level: number | null): number {
  if (level === null) return Infinity;
  return Math.min(Math.floor(level / BAND) * BAND, LAST_BAND);
}

function bandName(start: number): string {
  if (start === Infinity) return 'No known level';
  if (start === LAST_BAND) return `Level ${start} and up`;
  return `Level ${Math.max(start, 1)}–${start + BAND - 1}`;
}

/** The level it evolves at if that takes an item or the like, or else the one to catch it or evolve it at. */
export function usualLevel({ level, plainLevel, takesMore }: DexEntry): number | null {
  return takesMore ? level : (plainLevel ?? level);
}

interface BandCard extends LineCard {
  readonly band: number;
  readonly entries: Family;
}

/** The level group that has what it evolves from, which it is tucked away with; null if none does. */
function hostOf(entry: DexEntry, placed: Family): number | null {
  const before = placed.filter(({ stage }) => stage < entry.stage);
  const last = Math.max(...before.map(({ stage }) => stage));
  const bands = before.filter(({ stage }) => stage === last).map((other) => bandOf(usualLevel(other)));
  const own = bandOf(entry.level);
  return bands.includes(own) ? own : (bands.at(-1) ?? null);
}

/** Splits a line into a card for each level group that any of it is in. */
function toCards(line: Family, showAll: boolean): readonly BandCard[] {
  const isPlaced = ({ level, plainLevel, takesMore }: DexEntry): boolean =>
    !takesMore && (plainLevel !== null || level === null);
  const placed = line.filter(isPlaced);
  const hosts = new Map(
    line.filter((entry) => !isPlaced(entry)).map((entry) => [entry, hostOf(entry, placed)]),
  );
  const isTucked = (entry: DexEntry): boolean => !showAll && typeof hosts.get(entry) === 'number';
  return [
    ...Map.groupBy(line, (entry) => hosts.get(entry) ?? bandOf(usualLevel(entry))),
  ].map(([band, entries]) => {
    const members = entries.filter((entry) => !isTucked(entry));
    const first = Math.min(...members.map(({ stage }) => stage));
    const others = line.filter((entry) => !members.includes(entry));
    return {
      band,
      entries,
      earlier: others.filter(({ stage }) => stage < first),
      members,
      later: others.filter(({ stage }) => stage >= first),
    };
  });
}

function lowestLevel({ members }: LineCard): number {
  return Math.min(...members.map((entry) => usualLevel(entry) ?? 0));
}

/**
 * Groups Pokémon by the level each can first be caught at or evolve at, lowest first. Those that take
 * an item or the like to evolve are just with the rest of their line, unless all are to be shown.
 */
export function byLevel(families: readonly Family[], showAll = false): readonly LineGroup[] {
  return [...Map.groupBy(families.flatMap((line) => toCards(line, showAll)), ({ band }) => band)]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([band, cards]) => ({
      name: bandName(band),
      cards: cards.toSorted((a, b) => lowestLevel(a) - lowestLevel(b)),
      entries: cards.flatMap(({ entries }) => entries),
    }));
}
