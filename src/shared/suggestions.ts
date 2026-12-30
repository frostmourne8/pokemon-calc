import type { Cutoffs } from './matchups';
import { attackMultiplier, bestAttacks, isGood, isGoodMatchup, matchupRatio } from './matchups';
import type { Pokemon } from './pokemon';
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
}

/** Positions of gaps, one bit each, because every set of four attacks is compared. */
type GapSet = Uint32Array;

const BITS = 32;

function countBits(word: number): number {
  let rest = word;
  let count = 0;
  while (rest !== 0) {
    rest &= rest - 1;
    count += 1;
  }
  return count;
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
  return a.reduce((total, word, i) => total + countBits(word & (b[i] ?? 0)), 0);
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

/**
 * Returns a function that finds the attacks with which a Pokémon of the given types would turn the
 * most gaps into good matchups, subject to the priorities. Attacks to keep are always among them. It
 * remembers what it works out, so use one for a whole list.
 */
export function gapFinder(
  gaps: readonly Pokemon[],
  cutoffs: Cutoffs,
  { common = new Set(), commonFirst = false, required }: GapPriorities = {},
): (types: readonly Type[], learnable: readonly Type[], keep?: readonly Type[]) => GapFill {
  const enemies = required && !gaps.includes(required) ? [...gaps, required] : gaps;
  const none: GapSet = new Uint32Array(Math.ceil(enemies.length / BITS));
  const setOf = (belongs: (enemy: Pokemon, index: number) => boolean): GapSet => {
    const set = none.slice();
    enemies.forEach((enemy, i) => {
      if (belongs(enemy, i)) addTo(set, i);
    });
    return set;
  };
  const gapSet = setOf((_, i) => i < gaps.length);
  const commonSet = setOf((enemy, i) => i < gaps.length && common.has(enemy));
  const requiredSet = setOf((enemy) => enemy === required);
  // Each priority outweighs everything after it.
  const step = gaps.length + 1;
  const score = (covered: GapSet): number =>
    countShared(covered, gapSet) +
    (commonFirst ? countShared(covered, commonSet) * step : 0) +
    countShared(covered, requiredSet) * step * step;
  const gapSets = new Map<string, GapSet>();
  const damageTaken = new Map<string, readonly number[]>();
  const results = new Map<string, GapFill>();

  function damageFromEnemies(pokemon: Pokemon, typesKey: string): readonly number[] {
    const known = damageTaken.get(typesKey);
    if (known) return known;
    const damage = enemies.map((enemy) => bestAttacks(enemy.attacks, enemy, pokemon).multiplier);
    damageTaken.set(typesKey, damage);
    return damage;
  }

  /** A matchup is good when any one attack makes it good, so each attack is worked out once. */
  function gapsFilledBy(attack: Type, pokemon: Pokemon, typesKey: string): GapSet {
    const key = `${typesKey}:${attack.name}`;
    const known = gapSets.get(key);
    if (known) return known;
    const filled = none.slice();
    const enemyDamage = damageFromEnemies(pokemon, typesKey);
    enemies.forEach((enemy, i) => {
      const ratio = matchupRatio(attackMultiplier(attack, pokemon, enemy), enemyDamage[i] ?? 0);
      if (!isGood(ratio, cutoffs)) return;
      addTo(filled, i);
    });
    gapSets.set(key, filled);
    return filled;
  }

  return (types, learnable, keep = []) => {
    const [type1, type2] = types;
    if (!type1) return { attacks: [], filled: 0, common: 0, coversRequired: !required };
    const typesKey = types.map((type) => type.name).join('/');
    const key = [types, learnable, keep]
      .map((list) => list.map((type) => type.name).join())
      .join('|');
    const known = results.get(key);
    if (known) return known;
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
    const chosen = bestOptions(
      withoutPointless(ordered.map(toOption)),
      keep.map(toOption),
      none,
      score,
    );
    const covered = chosen.reduce((set, option) => union(set, option.gaps), none);
    const result = {
      attacks: chosen.map(({ attack }) => attack),
      filled: countShared(covered, gapSet),
      common: countShared(covered, commonSet),
      coversRequired: !required || countShared(covered, requiredSet) > 0,
    };
    results.set(key, result);
    return result;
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
}

/**
 * Finds the attacks that would make a member add the most to its team. One count can be negative if
 * the other matters more: making room for an attack can cost an own type.
 */
export function moreAttacks(
  team: readonly Pokemon[],
  index: number,
  { extras, choices, pairings, cutoffs, ...priorities }: UpgradeOptions,
): AttackUpgrade {
  const member = team[index];
  if (!member) throw new RangeError(`No team member ${index}`);
  const others = team.filter((_, i) => i !== index);
  const open = pairingCoverage(others, cutoffs, pairings)
    .filter(({ memberIndexes }) => memberIndexes.length === 0)
    .map(({ pairing }) => pairing);
  const now = open.filter((pairing) => isGoodMatchup(member, pairing, cutoffs));
  const best = gapFinder(open, cutoffs, priorities)(pokemonTypes(member), choices, extras);
  const needed = buildPokemon(member.type1, member.type2, best.attacks, member.learnable).attacks;
  // What it has goes only for want of room.
  const attacks = [...new Set([...needed, ...member.attacks])].slice(0, MAX_ATTACKS);
  const then = open.filter((pairing) => isGoodMatchup({ ...member, attacks }, pairing, cutoffs));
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
