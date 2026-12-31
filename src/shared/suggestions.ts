import type { Cutoffs } from './matchups';
import { attackMultiplier, bestAttacks, isGood, isGoodMatchup, isSuperEffective, matchupRatio, outdoes, withStrengths } from './matchups';
import type { AttackStrengths, Pokemon } from './pokemon';
import { buildPokemon, MAX_ATTACKS, pokemonTypes } from './pokemon';
import { pairingCoverage } from './team';
import type { Type } from './types';

export interface GapFill {
  /** The fewest of its attacks that fill as many gaps as four can. */
  readonly attacks: readonly Type[];
  /** How many gaps those attacks turn into good matchups. */
  readonly filled: number;
  /** How many of those are common. */
  readonly common: number;
  /** Whether they also cover the required combination; true when none is required. */
  readonly coversRequired: boolean;
}

export interface GapPriorities {
  /** Those that count as common. */
  readonly common?: ReadonlySet<Pokemon>;
  /** Fill the most common gaps, then the most of the rest. */
  readonly commonFirst?: boolean;
  /** Cover this above all if possible, whether or not it is a gap. It counts only if it is one. */
  readonly required?: Pokemon | undefined;
  /** Everyone there is to meet, gaps or not, which tells which attacks are weak. */
  readonly pairings?: readonly Pokemon[];
}

/** Positions of gaps, one bit each, because every set of four attacks is compared. */
type GapSet = Uint32Array;

const BITS = 32;

/** Adds up neighbouring bits, then pairs, then fours, all at once. */
function countBits(word: number): number {
  const pairs = word - ((word >>> 1) & 0x55555555);
  const fours = (pairs & 0x33333333) + ((pairs >>> 2) & 0x33333333);
  return Math.imul((fours + (fours >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}

function addTo(set: GapSet, position: number): void {
  const word = Math.floor(position / BITS);
  set[word] = (set[word] ?? 0) | (1 << (position % BITS));
}

function size(set: GapSet): number {
  return set.reduce((total, word) => total + countBits(word), 0);
}

/** How many are in both. Called for every set of attacks, so it makes no new set. */
function countShared(a: GapSet, b: GapSet): number {
  let total = 0;
  for (let i = 0; i < a.length; i += 1) total += countBits((a[i] ?? 0) & (b[i] ?? 0));
  return total;
}

function union(a: GapSet, b: GapSet): GapSet {
  return a.map((word, i) => word | (b[i] ?? 0));
}

function isWithin(inner: GapSet, outer: GapSet): boolean {
  return inner.every((word, i) => (word & ~(outer[i] ?? 0)) === 0);
}

interface Option {
  readonly attack: Type;
  readonly gaps: GapSet;
}

/** Drops attacks that never do better than another one; of equals, the first stays. */
function withoutPointless(options: readonly Option[]): readonly Option[] {
  return options.filter(
    ({ gaps }, index) =>
      size(gaps) > 0 &&
      !options.some(
        (other, i) =>
          i !== index && isWithin(gaps, other.gaps) && (i < index || !isWithin(other.gaps, gaps)),
      ),
  );
}

/** What to go by to leave out weak attacks: see `withStrengths`. */
export interface Strengths {
  readonly strengths: AttackStrengths;
  /** Those that take any slot that is left, whether or not they help. */
  readonly fillers: readonly Type[];
}

/** An attack that can be weak among others: see `withStrengths`. */
interface Rival extends Option {
  /** Where it is super effective. */
  readonly strongAgainst: GapSet;
  /** For each of them, by place, where it does much more damage. Null if none of them could make this one weak. */
  readonly outdoneBy: readonly GapSet[] | null;
  readonly kept: boolean;
  readonly filler: boolean;
}

/** The gaps that these attacks fill as a set, which can be fewer than each of them would alone. */
function filledTogether(places: readonly number[], rivals: readonly Rival[], none: GapSet): GapSet {
  const filled = none.slice();
  for (const place of places) {
    const rival = rivals[place];
    if (!rival) continue;
    const { gaps, strongAgainst, outdoneBy } = rival;
    const outdoneIn = (word: number): number => {
      let outdone = 0;
      for (const other of places) outdone |= outdoneBy?.[other]?.[word] ?? 0;
      return outdone;
    };
    const weak =
      outdoneBy !== null &&
      strongAgainst.some((word) => word !== 0) && strongAgainst.every((bits, word) => (bits & ~outdoneIn(word)) === 0);
    for (let word = 0; word < filled.length; word += 1) {
      const counted = (gaps[word] ?? 0) & (weak ? ~outdoneIn(word) : ~0);
      filled[word] = (filled[word] ?? 0) | counted;
    }
  }
  return filled;
}

interface Choice {
  readonly options: readonly Option[];
  readonly gaps: GapSet;
}

/** The best places so far by one score. */
interface Leader {
  readonly score: (gaps: GapSet) => number;
  best: readonly number[];
  bestScore: number;
  /** How many of them aren't fillers, of which fewer win a tie. */
  bestAdded: number;
}

/**
 * The best set by each of the scores, which keeps the kept ones and leaves no slot free that a filler would take.
 * What a set fills takes longest to work out, so that is done once for all of them.
 */
function bestTogether(
  rivals: readonly Rival[],
  none: GapSet,
  scores: readonly ((gaps: GapSet) => number)[],
): readonly Choice[] {
  const start = rivals.flatMap(({ kept }, place) => (kept ? [place] : []));
  const free = rivals.flatMap(({ kept }, place) => (kept ? [] : [place]));
  const fillers = rivals.filter(({ filler }) => filler).length;
  const countFillers = (places: readonly number[]): number => places.filter((place) => rivals[place]?.filler).length;
  const leaders = scores.map((score): Leader => ({ score, best: start, bestScore: -1, bestAdded: Infinity }));
  function extend(places: readonly number[], from: number): void {
    const found = countFillers(places);
    if (places.length >= MAX_ATTACKS || found === fillers) {
      const filled = filledTogether(places, rivals, none);
      const added = places.length - found;
      for (const leader of leaders) {
        const current = leader.score(filled);
        if (current > leader.bestScore || (current === leader.bestScore && added < leader.bestAdded)) {
          leader.best = places;
          leader.bestScore = current;
          leader.bestAdded = added;
        }
      }
    }
    if (places.length >= MAX_ATTACKS) return;
    for (let next = from; next < free.length; next += 1) {
      const place = free[next];
      if (place !== undefined) extend([...places, place], next + 1);
    }
  }
  extend(start, 0);
  return leaders.map(({ best }) => ({
    options: best.flatMap((place) => rivals[place] ?? []),
    gaps: filledTogether(best, rivals, none),
  }));
}

/** The best way to fill the slots that the kept ones leave free. */
function bestOptions(
  options: readonly Option[],
  kept: readonly Option[],
  none: GapSet,
  score: (gaps: GapSet) => number,
): readonly Option[] {
  const start = kept.reduce((set, option) => union(set, option.gaps), none);
  let best = kept;
  let bestScore = score(start);
  function extend(chosen: readonly Option[], gaps: GapSet, from: number): void {
    const current = score(gaps);
    if (current > bestScore || (current === bestScore && chosen.length < best.length)) {
      best = chosen;
      bestScore = current;
    }
    if (chosen.length === MAX_ATTACKS) return;
    options.slice(from).forEach((option, i) => {
      extend([...chosen, option], union(gaps, option.gaps), from + i + 1);
    });
  }
  extend(kept, start, 0);
  return best;
}

type FindGaps<Result> = (
  types: readonly Type[],
  learnable: readonly Type[],
  keep?: readonly Type[],
  strengths?: Strengths,
) => Result;

/**
 * Returns a function that finds the attacks with which a Pokémon of the given types would turn the
 * most gaps into good matchups, subject to the priorities. Attacks to keep are always among them. It
 * remembers what it works out, so use one for a whole list. With strengths, an attack that is weak among the
 * others doesn't count, and the attacks are all that it would have.
 */
export function gapFinder(
  gaps: readonly Pokemon[],
  cutoffs: Cutoffs,
  priorities?: GapPriorities,
): FindGaps<GapFill> {
  const find = gapFinders([gaps], cutoffs, priorities);
  return (...request) => {
    const [fill] = find(...request);
    return fill ?? { attacks: [], filled: 0, common: 0, coversRequired: false };
  };
}

/** Like `gapFinder`, but for several lists of gaps at once, in little more time than one takes. */
export function gapFinders(
  gapLists: readonly (readonly Pokemon[])[],
  cutoffs: Cutoffs,
  { common = new Set(), commonFirst = false, required, pairings = [] }: GapPriorities = {},
): FindGaps<readonly GapFill[]> {
  const enemies = [...new Set([...gapLists.flat(), ...(required ? [required] : []), ...pairings])];
  // The rest only tell which attacks are weak.
  const toFill = new Set([...gapLists.flat(), required]);
  const none: GapSet = new Uint32Array(Math.ceil(enemies.length / BITS));
  const setOf = (belongs: (enemy: Pokemon, index: number) => boolean): GapSet => {
    const set = none.slice();
    enemies.forEach((enemy, i) => {
      if (belongs(enemy, i)) addTo(set, i);
    });
    return set;
  };
  const requiredSet = setOf((enemy) => enemy === required);
  // Each priority outweighs everything after it.
  const step = enemies.length + 1;
  const targets = gapLists.map((list) => {
    const gaps = new Set(list);
    const gapSet = setOf((enemy) => gaps.has(enemy));
    const commonSet = setOf((enemy) => gaps.has(enemy) && common.has(enemy));
    const score = (covered: GapSet): number =>
      countShared(covered, gapSet) +
      (commonFirst ? countShared(covered, commonSet) * step : 0) +
      (required ? countShared(covered, requiredSet) * step * step : 0);
    return { gapSet, commonSet, score };
  });
  const scores = targets.map(({ score }) => score);
  const gapSets = new Map<string, GapSet>();
  const strongSets = new Map<Type, GapSet>();
  const multipliers = new Map<string, readonly number[]>();
  const damageTaken = new Map<string, readonly number[]>();
  const results = new Map<string, readonly GapFill[]>();

  function damageFromEnemies(pokemon: Pokemon, typesKey: string): readonly number[] {
    const known = damageTaken.get(typesKey);
    if (known) return known;
    const damage = enemies.map((enemy) => bestAttacks(enemy.attacks, enemy, pokemon).multiplier);
    damageTaken.set(typesKey, damage);
    return damage;
  }

  function multipliersOf(attack: Type, pokemon: Pokemon, typesKey: string): readonly number[] {
    const key = `${typesKey}:${attack.name}`;
    const known = multipliers.get(key);
    if (known) return known;
    const all = enemies.map((enemy) => attackMultiplier(attack, pokemon, enemy));
    multipliers.set(key, all);
    return all;
  }

  /** A matchup is good when any one attack makes it good, so each attack is worked out once. */
  function gapsFilledBy(attack: Type, pokemon: Pokemon, typesKey: string): GapSet {
    const key = `${typesKey}:${attack.name}`;
    const known = gapSets.get(key);
    if (known) return known;
    const filled = none.slice();
    const enemyDamage = damageFromEnemies(pokemon, typesKey);
    const damage = multipliersOf(attack, pokemon, typesKey);
    enemies.forEach((enemy, i) => {
      if (!toFill.has(enemy) || !isGood(matchupRatio(damage[i] ?? 0, enemyDamage[i] ?? 0), cutoffs)) return;
      addTo(filled, i);
    });
    gapSets.set(key, filled);
    return filled;
  }

  /** Finds where each of the others does much more damage than an attack; null if it can't be weak among any. */
  function comparer(
    all: readonly Type[],
    strengths: AttackStrengths,
    pokemon: Pokemon,
    typesKey: string,
  ): (attack: Type) => readonly GapSet[] | null {
    const damages = all.map((attack) => {
      const strength = strengths[attack.name]?.strength;
      return strength === undefined ? null : multipliersOf(attack, pokemon, typesKey).map((times) => times * strength);
    });
    const most = enemies.map((_, i) => damages.reduce((best, damage) => Math.max(best, damage?.[i] ?? 0), 0));
    return (attack) => {
      const own = damages[all.indexOf(attack)];
      const strong = strongAgainst(attack);
      const isStrong = (i: number): boolean => ((strong[Math.floor(i / BITS)] ?? 0) & (1 << (i % BITS))) !== 0;
      if (!own || own.some((damage, i) => isStrong(i) && !outdoes(most[i] ?? 0, damage))) return null;
      return damages.map((theirs) => (theirs ? setOf((_, i) => outdoes(theirs[i] ?? 0, own[i] ?? 0)) : none));
    };
  }

  function strongAgainst(attack: Type): GapSet {
    const known = strongSets.get(attack);
    if (known) return known;
    const strong = setOf((enemy) => isSuperEffective(attack, enemy));
    strongSets.set(attack, strong);
    return strong;
  }

  return (types, learnable, keep = [], known) => {
    const [type1, type2] = types;
    if (!type1) return targets.map(() => ({ attacks: [], filled: 0, common: 0, coversRequired: !required }));
    const typesKey = types.map((type) => type.name).join('/');
    const key = [types, learnable, keep, known?.fillers ?? []]
      .map((list) => list.map((type) => type.name).join())
      .concat(known ? JSON.stringify(known.strengths) : [])
      .join('|');
    const result = results.get(key);
    if (result) return result;
    const pokemon = buildPokemon(type1, type2, []);
    // Own types first, so that they win ties.
    const free = learnable.filter((type) => !keep.includes(type));
    const ordered = [
      ...free.filter((type) => types.includes(type)),
      ...free.filter((type) => !types.includes(type)),
    ];
    const toOption = (attack: Type): Option => ({
      attack,
      gaps: gapsFilledBy(attack, pokemon, typesKey),
    });
    function choose(): readonly Choice[] {
      if (!known) {
        const useful = withoutPointless(ordered.map(toOption));
        return scores.map((score) => {
          const options = bestOptions(useful, keep.map(toOption), none, score);
          return { options, gaps: options.reduce((set, option) => union(set, option.gaps), none) };
        });
      }
      const { strengths, fillers } = known;
      const all = [...new Set([...keep, ...fillers.filter((type) => !ordered.includes(type)), ...ordered])];
      const compare = comparer(all, strengths, pokemon, typesKey);
      const rivals = all.map((attack) => ({
        ...toOption(attack),
        strongAgainst: strongAgainst(attack),
        outdoneBy: compare(attack),
        kept: keep.includes(attack),
        filler: fillers.includes(attack),
      }));
      return bestTogether(rivals, none, scores);
    }
    const choices = choose();
    const fills = targets.flatMap(({ gapSet, commonSet }, i): readonly GapFill[] => {
      const choice = choices[i];
      if (!choice) return [];
      return [
        {
          attacks: choice.options.map(({ attack }) => attack),
          filled: countShared(choice.gaps, gapSet),
          common: countShared(choice.gaps, commonSet),
          coversRequired: !required || countShared(choice.gaps, requiredSet) > 0,
        },
      ];
    });
    results.set(key, fills);
    return fills;
  };
}

/** Better attacks for a Pokémon already on the team. The counts are what the whole team gains. */
export interface AttackUpgrade extends GapFill {
  /** Those it doesn't use yet. */
  readonly added: readonly Type[];
  /** Those that it uses now, but would have no slot for. */
  readonly dropped: readonly Type[];
}

interface UpgradeOptions extends GapPriorities {
  /** Attacks chosen for it besides its own types, which it keeps. */
  readonly extras: readonly Type[];
  /** Every attack type it could have. */
  readonly choices: readonly Type[];
  readonly pairings: readonly Pokemon[];
  readonly cutoffs: Cutoffs;
  /** How strong the attacks are that it would get. They only matter when it is known how strong its own are. */
  readonly strengths?: AttackStrengths | undefined;
}

/**
 * Finds the attacks that would make a member add the most to its team. One count can be negative if
 * the other matters more: making room for an attack can cost an own type.
 */
export function moreAttacks(
  team: readonly Pokemon[],
  index: number,
  { extras, choices, pairings, cutoffs, strengths, ...priorities }: UpgradeOptions,
): AttackUpgrade {
  const member = team[index];
  if (!member) throw new RangeError(`No team member ${index}`);
  const others = team.filter((_, i) => i !== index);
  const open = pairingCoverage(others, cutoffs, pairings)
    .filter(({ memberIndexes }) => memberIndexes.length === 0)
    .map(({ pairing }) => pairing);
  const now = open.filter((pairing) => isGoodMatchup(member, pairing, cutoffs));
  const known = member.strengths && {
    // One that it has stays as strong as it is, even if that isn't known.
    ...Object.fromEntries(
      Object.entries(strengths ?? {}).filter(([name]) => !member.attacks.some((attack) => attack.name === name)),
    ),
    ...member.strengths,
  };
  const best = gapFinder(open, cutoffs, { ...priorities, pairings })(
    pokemonTypes(member),
    choices,
    extras,
    known && { strengths: known, fillers: member.attacks },
  );
  const needed = known
    ? best.attacks
    : buildPokemon(member.type1, member.type2, best.attacks, member.learnable).attacks;
  // What it has goes only for want of room.
  const attacks = [...new Set([...needed, ...member.attacks])].slice(0, MAX_ATTACKS);
  const changed: Pokemon = { ...member, attacks };
  const next = known ? withStrengths(changed, known, pairings) : changed;
  const then = open.filter((pairing) => isGoodMatchup(next, pairing, cutoffs));
  const countCommon = (pairings: readonly Pokemon[]): number =>
    pairings.filter((pairing) => priorities.common?.has(pairing)).length;
  return {
    ...best,
    attacks,
    filled: then.length - now.length,
    common: countCommon(then) - countCommon(now),
    added: attacks.filter((attack) => !member.attacks.includes(attack)),
    dropped: member.attacks.filter((attack) => !attacks.includes(attack)),
  };
}
