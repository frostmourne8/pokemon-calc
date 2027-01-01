import type { ReadonlySignal } from '@preact/signals';
import { signal } from '@preact/signals';
import type { Game } from '../../shared/games';
import type { TypeName } from '../../shared/types';
import { isTypeName } from '../../shared/types';
import { nameOfPokemon } from './pokedex';

export type AttackKind = 'status' | 'physical' | 'special';

/** An attack as it is in one game. */
export interface Attack {
  readonly name: string;
  /** Null for the few with none, such as Curse before Gen 5. */
  readonly type: TypeName | null;
  readonly kind: AttackKind;
  /** Null when it does no damage, or as much as something else decides. */
  readonly power: number | null;
  /** PP, or seconds to wait where there is a cooldown. */
  readonly uses: number;
  /** What else it does, in a sentence or two. */
  readonly about: string;
}

/** Its power and the stat that goes with it. */
export function powerText({ kind, power }: Attack): string {
  if (kind === 'status') return 'Status';
  return `${power ?? '—'} ${kind === 'physical' ? 'Atk' : 'Sp. Atk'}`;
}

export interface Learned {
  readonly attack: Attack;
  /** Short: a level, a TM or a way. */
  readonly how: string;
  /** 0 for on evolving, and null for other ways than leveling up. */
  readonly level: number | null;
  /** What else to know about learning it. */
  readonly note: string | null;
}

export interface AttackSection {
  readonly title: string;
  readonly attacks: readonly Learned[];
}

export interface AttackDetails {
  readonly stats: readonly { readonly label: string; readonly value: number }[];
  /** Without empty ones. */
  readonly sections: readonly AttackSection[];
  readonly usesCooldown: boolean;
}

type MoveRow = readonly [
  name: string,
  type: string,
  kind: 0 | 1 | 2,
  power: number,
  uses: number,
  machine: string,
  about: string,
  /** Set when the machine waits for the end of the story. */
  late?: 1,
];

/** Moves are places in the list of them. */
type PokemonRow = readonly [
  id: number,
  stats: readonly number[],
  /** Who it evolves from in this game; 0 for nobody. */
  from: number,
  /** Pairs of a move and a level, which is 0 for on evolving. */
  levels: readonly number[],
  machines: readonly number[],
  /** Pairs of a move and a place in `WAYS`. */
  others: readonly number[],
];

export interface GameAttacks {
  readonly gameId: string;
  readonly moves: readonly MoveRow[];
  readonly pokemon: ReadonlyMap<number, PokemonRow>;
}

const KINDS = ['status', 'physical', 'special'] as const;
const STATS = ['HP', 'Attack', 'Defense', 'Sp. Atk', 'Sp. Def', 'Speed'];
/** Gen 1 has one for both. */
const STATS_WITH_SPECIAL = ['HP', 'Attack', 'Defense', 'Special', 'Speed'];
/** In the order of scripts/update-pokedex.ts. */
const WAYS = ['Reminder', 'Tutor', 'Egg', 'Form', 'Special'];
const MACHINE_KINDS = ['TM', 'TR', 'HM'];
/** The first TM that came with DLC. */
const FIRST_DLC_TM: Readonly<Record<string, number>> = { 'scarlet-violet': 172, 'legends-za': 108 };

const files = import.meta.glob<string>('./attacks/*.json', { query: '?raw', import: 'default' });
const loading = new Map<string, Promise<GameAttacks>>();
const loaded = signal<ReadonlyMap<string, GameAttacks>>(new Map());
/** Those that are there, by the id of the game. */
export const loadedAttacks: ReadonlySignal<ReadonlyMap<string, GameAttacks>> = loaded;

async function readFile(gameId: string): Promise<GameAttacks> {
  const file = files[`./attacks/${gameId}.json`];
  if (!file) throw new Error(`No attacks for ${gameId}`);
  const { moves, pokemon } = JSON.parse(await file()) as {
    readonly moves: readonly MoveRow[];
    readonly pokemon: readonly PokemonRow[];
  };
  const attacks = { gameId, moves, pokemon: new Map(pokemon.map((row) => [row[0], row])) };
  loaded.value = new Map([...loaded.value, [gameId, attacks]]);
  return attacks;
}

/** A game's attacks, loaded the first time they are asked for; a failure can be tried again. */
export function loadAttacks({ id }: Game): Promise<GameAttacks> {
  const known = loading.get(id) ?? readFile(id);
  loading.set(id, known);
  known.catch(() => {
    loading.delete(id);
  });
  return known;
}

function pairs(numbers: readonly number[]): readonly (readonly [first: number, second: number])[] {
  return Array.from({ length: numbers.length / 2 }, (_, index) => [
    numbers[index * 2] ?? 0,
    numbers[index * 2 + 1] ?? 0,
  ]);
}

function levelText(level: number): string {
  return level === 0 ? 'Evo.' : `Lv. ${level}`;
}

/** Whether an attack comes from a TM, TR or HM, by its `how`. */
export function isMachine(how: string): boolean {
  return /^(TM|TR|HM)\d/.test(how);
}

/** Whether an attack is taught, with a TM, TR or HM or by a tutor, by its `how`. */
export function isTaught(how: string): boolean {
  return isMachine(how) || how === 'Tutor';
}

/** Sorts TMs before TRs and HMs, by number. */
function machineOrder(machine: string): number {
  return MACHINE_KINDS.indexOf(machine.slice(0, 2)) * 1000 + Number(machine.slice(2));
}

/** "From TMs and TRs", with the kinds that the game has. */
function machineTitle(moves: readonly MoveRow[]): string {
  const kinds = new Set(moves.map(([, , , , , machine]) => machine.slice(0, 2)));
  return `From ${MACHINE_KINDS.filter((kind) => kinds.has(kind)).map((kind) => `${kind}s`).join(' and ')}`;
}

function toAttack([name, type, kind, power, uses, , about]: MoveRow): Attack {
  return { name, type: isTypeName(type) ? type : null, kind: KINDS[kind], power: power || null, uses, about };
}

/** An attack of the game by its name. */
export function findAttack({ moves }: GameAttacks, name: string): Attack | null {
  const move = moves.find(([one]) => one === name);
  return move ? toAttack(move) : null;
}

/** What a Pokémon evolves into next in the game, whichever way. */
export function evolutionIds({ pokemon }: GameAttacks, id: number): readonly number[] {
  return [...pokemon.values()].flatMap(([own, , from]) => (from === id ? [own] : []));
}

/** What a Pokémon evolves from in the game. */
export function evolvesFrom({ pokemon }: GameAttacks, id: number): number | null {
  return pokemon.get(id)?.[2] ?? null;
}

const knownDetails = new WeakMap<GameAttacks, Map<number, AttackDetails | null>>();

/** The base stats of a Pokémon and every attack it can have, by how it learns it. */
export function attackDetails(attacks: GameAttacks, id: number): AttackDetails | null {
  const known = knownDetails.get(attacks) ?? new Map<number, AttackDetails | null>();
  knownDetails.set(attacks, known);
  const details = known.get(id);
  if (details !== undefined) return details;
  const worked = workOutDetails(attacks, id);
  known.set(id, worked);
  return worked;
}

function workOutDetails({ gameId, moves, pokemon }: GameAttacks, id: number): AttackDetails | null {
  const row = pokemon.get(id);
  if (!row) return null;
  const [, stats, from, levels, machines, others] = row;

  function toLearned(
    place: number,
    how: string,
    { level = null, note = null }: Partial<Pick<Learned, 'level' | 'note'>> = {},
  ): readonly Learned[] {
    const move = moves[place];
    return move ? [{ attack: toAttack(move), how, level, note }] : [];
  }
  const machineOf = (place: number): string => moves[place]?.[5] ?? '';
  function machineNote(place: number): string | null {
    if (moves[place]?.[7]) return 'after the story';
    const number = Number(machineOf(place).slice(2));
    return number >= (FIRST_DLC_TM[gameId] ?? Infinity) ? 'DLC' : null;
  }

  const known = new Set([...pairs(levels).map(([place]) => place), ...machines]);
  const otherWays = pairs(others)
    .filter(([place]) => !known.has(place))
    .toSorted(([, a], [, b]) => a - b);
  for (const [place] of otherWays) known.add(place);

  /** What it keeps from before it evolved. */
  function fromEarlier(earlierId: number): readonly Learned[] {
    const earlier = pokemon.get(earlierId);
    if (!earlier) return [];
    const [, , next, itsLevels, itsMachines, itsOthers] = earlier;
    const ways = [
      ...pairs(itsLevels).map(([place, level]) => [place, levelText(level), level] as const),
      ...itsMachines.map((place) => [place, machineOf(place), null] as const),
      ...pairs(itsOthers).map(([place, way]) => [place, WAYS[way] ?? '', null] as const),
    ];
    const learned = ways.flatMap(([place, how, level]) => {
      if (known.has(place)) return [];
      known.add(place);
      return toLearned(place, how, { level, note: `as ${nameOfPokemon(earlierId) ?? 'an earlier stage'}` });
    });
    return [...learned, ...fromEarlier(next)];
  }

  const sections = [
    {
      title: 'By leveling up',
      attacks: pairs(levels).flatMap(([place, level]) => toLearned(place, levelText(level), { level })),
    },
    {
      title: machineTitle(moves),
      attacks: machines
        .toSorted((a, b) => machineOrder(machineOf(a)) - machineOrder(machineOf(b)))
        .flatMap((place) => toLearned(place, machineOf(place), { note: machineNote(place) })),
    },
    {
      title: 'Other ways',
      attacks: [
        ...otherWays.flatMap(([place, way]) => toLearned(place, WAYS[way] ?? '')),
        ...fromEarlier(from),
      ],
    },
  ];
  const labels = stats.length === STATS.length ? STATS : STATS_WITH_SPECIAL;
  return {
    stats: stats.map((value, index) => ({ label: labels[index] ?? '', value })),
    sections: sections.filter(({ attacks }) => attacks.length > 0),
    usesCooldown: gameId === 'legends-za',
  };
}
