import type { Cutoffs } from './matchups';
import { attackMultiplier, bestAttacks, isGood, matchupRatio } from './matchups';
import type { Pokemon } from './pokemon';
import { buildPokemon, MAX_ATTACKS } from './pokemon';
import type { Type } from './types';

export interface GapFill {
  /** The fewest of its attacks that fill as many gaps as four can. */
  readonly attacks: readonly Type[];
  /** How many gaps those attacks turn into good matchups. */
  readonly filled: number;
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

function size(set: GapSet): number {
  return set.reduce((total, word) => total + countBits(word), 0);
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

function bestOptions(options: readonly Option[], none: GapSet): readonly Option[] {
  let best: readonly Option[] = [];
  let bestSize = 0;
  function extend(chosen: readonly Option[], gaps: GapSet, from: number): void {
    const count = size(gaps);
    if (count > bestSize || (count === bestSize && chosen.length < best.length)) {
      best = chosen;
      bestSize = count;
    }
    if (chosen.length === MAX_ATTACKS) return;
    options.slice(from).forEach((option, i) => {
      extend([...chosen, option], union(gaps, option.gaps), from + i + 1);
    });
  }
  extend([], none, 0);
  return best;
}

/**
 * Returns a function that finds the attacks with which a Pokémon of the given types would turn the
 * most gaps into good matchups. It remembers what it works out, so use one for a whole list.
 */
export function gapFinder(
  gaps: readonly Pokemon[],
  cutoffs: Cutoffs,
): (types: readonly Type[], learnable: readonly Type[]) => GapFill {
  const none: GapSet = new Uint32Array(Math.ceil(gaps.length / BITS));
  const gapSets = new Map<string, GapSet>();
  const damageTaken = new Map<string, readonly number[]>();
  const results = new Map<string, GapFill>();

  function damageFromGaps(pokemon: Pokemon, typesKey: string): readonly number[] {
    const known = damageTaken.get(typesKey);
    if (known) return known;
    const damage = gaps.map((gap) => bestAttacks(gap.attacks, gap, pokemon).multiplier);
    damageTaken.set(typesKey, damage);
    return damage;
  }

  /** A matchup is good when any one attack makes it good, so each attack is worked out once. */
  function gapsFilledBy(attack: Type, pokemon: Pokemon, typesKey: string): GapSet {
    const key = `${typesKey}:${attack.name}`;
    const known = gapSets.get(key);
    if (known) return known;
    const filled = none.slice();
    const enemyDamage = damageFromGaps(pokemon, typesKey);
    gaps.forEach((gap, i) => {
      const ratio = matchupRatio(attackMultiplier(attack, pokemon, gap), enemyDamage[i] ?? 0);
      if (!isGood(ratio, cutoffs)) return;
      const word = Math.floor(i / BITS);
      filled[word] = (filled[word] ?? 0) | (1 << (i % BITS));
    });
    gapSets.set(key, filled);
    return filled;
  }

  return (types, learnable) => {
    const [type1, type2] = types;
    if (!type1) return { attacks: [], filled: 0 };
    const typesKey = types.map((type) => type.name).join('/');
    const key = `${typesKey}[${learnable.map((type) => type.name).join()}]`;
    const known = results.get(key);
    if (known) return known;
    const pokemon = buildPokemon(type1, type2, []);
    // Own types first, so that they win ties.
    const ordered = [
      ...learnable.filter((type) => types.includes(type)),
      ...learnable.filter((type) => !types.includes(type)),
    ];
    const chosen = bestOptions(
      withoutPointless(
        ordered.map((attack) => ({ attack, gaps: gapsFilledBy(attack, pokemon, typesKey) })),
      ),
      none,
    );
    const result = {
      attacks: chosen.map(({ attack }) => attack),
      filled: size(chosen.reduce((gapSet, option) => union(gapSet, option.gaps), none)),
    };
    results.set(key, result);
    return result;
  };
}
