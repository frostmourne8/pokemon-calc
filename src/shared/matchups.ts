import type { AttackStrengths, Pokemon } from './pokemon';
import { buildPokemon, pokemonTypes } from './pokemon';
import type { Type } from './types';
import { chartOf, effectiveness } from './types';

/**
 * Damage dealt relative to damage taken. `Infinity`: the enemy cannot damage you; `0`: you cannot
 * damage it; `null`: neither can damage the other.
 */
export type Ratio = number | null;

export interface TypeGroup<V extends Ratio = Ratio> {
  readonly value: V;
  readonly types: readonly Type[];
}

export interface Cutoffs {
  /** Matchups with a ratio of this or more are good. */
  readonly upper: number;
  /** Matchups with a ratio below this are bad. */
  readonly lower: number;
}

export interface AttackReport {
  readonly types: readonly Type[];
  readonly multiplier: number;
}

export interface Matchups {
  readonly good: readonly Type[];
  readonly bad: readonly Type[];
}

export interface AddedCoverage {
  readonly attack: Type;
  readonly targets: readonly Type[];
}

export const DEFAULT_CUTOFFS: Cutoffs = { upper: 3, lower: 0.5 };

/** The bonus for attacking with one of your own types. */
const SAME_TYPE_BONUS = 1.5;
const NO_BONUS = 1;

/** How much damage an attack type does to a Pokémon, before any same-type bonus. */
function defenceMultiplier(attack: Type, target: Pokemon): number {
  return pokemonTypes(target).reduce((total, type) => total * effectiveness(attack, type), 1);
}

export function attackMultiplier(attack: Type, source: Pokemon, target: Pokemon): number {
  const bonus = pokemonTypes(source).includes(attack) ? SAME_TYPE_BONUS : NO_BONUS;
  return defenceMultiplier(attack, target) * bonus;
}

/** Every type in the Pokémon's generation. */
function typesAround(pokemon: Pokemon): readonly Type[] {
  return chartOf(pokemon.type1).types;
}

/** Every attack type it could have. */
export function possibleAttacks(pokemon: Pokemon): readonly Type[] {
  return pokemon.learnable ?? typesAround(pokemon);
}

export function matchupRatio(own: number, enemy: number): Ratio {
  if (own === 0 && enemy === 0) return null;
  return own / enemy;
}

/** The attacks that do the most damage, with ties listed together. No attacks do no damage. */
export function bestAttacks(
  attacks: readonly Type[],
  source: Pokemon,
  target: Pokemon,
): AttackReport {
  const multiplier = Math.max(0, ...attacks.map((attack) => attackMultiplier(attack, source, target)));
  return {
    types: attacks.filter((attack) => attackMultiplier(attack, source, target) === multiplier),
    multiplier,
  };
}

function compareRatios(a: Ratio, b: Ratio): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return b - a;
}

/** Groups types by a value, highest first and `null` last. */
function groupTypes<V extends Ratio>(
  allTypes: readonly Type[],
  valueOf: (type: Type) => V,
): readonly TypeGroup<V>[] {
  const groups = new Map<V, Type[]>();
  for (const type of allTypes) {
    const value = valueOf(type);
    const group = groups.get(value);
    if (group) group.push(type);
    else groups.set(value, [type]);
  }
  return [...groups]
    .map(([value, types]) => ({ value, types }))
    .sort((a, b) => compareRatios(a.value, b.value));
}

/** A Pokémon of one type that attacks with that type. */
function pureType(type: Type): Pokemon {
  return buildPokemon(type, undefined, []);
}

function damageTo(target: Type, source: Pokemon, attacks: readonly Type[]): number {
  return bestAttacks(attacks, source, pureType(target)).multiplier;
}

/** Damage dealt relative to damage taken, each side using the best of its attacks. */
function ratioBetween(source: Pokemon, attacks: readonly Type[], enemy: Pokemon): Ratio {
  return matchupRatio(
    bestAttacks(attacks, source, enemy).multiplier,
    bestAttacks(enemy.attacks, enemy, source).multiplier,
  );
}

function ratioAgainst(target: Type, source: Pokemon, attacks: readonly Type[]): Ratio {
  return ratioBetween(source, attacks, pureType(target));
}

/** Never when you can't damage the enemy, even with a cutoff of 0. */
export function isGood(ratio: Ratio, cutoffs: Cutoffs): boolean {
  return ratio !== null && ratio > 0 && ratio >= cutoffs.upper;
}

/** Good wins if the cutoffs overlap. */
export function isBad(ratio: Ratio, cutoffs: Cutoffs): boolean {
  return ratio !== null && ratio < cutoffs.lower && !isGood(ratio, cutoffs);
}

/** Damage dealt relative to damage taken when both use the attacks they have. */
export function matchupAgainst(pokemon: Pokemon, enemy: Pokemon): Ratio {
  return ratioBetween(pokemon, pokemon.attacks, enemy);
}

/** What makes a matchup good: hitting hard, taking little, or some of both. */
export type Lean = 'offense' | 'defense' | 'balanced';

/** What each side does in an ordinary matchup: normal damage, with an attack of its own type. */
const ORDINARY = SAME_TYPE_BONUS;
/** One side counts for more when it is at least this many times as far from ordinary as the other. */
const LEANS = 2;

export function leanOf(pokemon: Pokemon, enemy: Pokemon): Lean {
  const offense = bestAttacks(pokemon.attacks, pokemon, enemy).multiplier / ORDINARY;
  const taken = bestAttacks(enemy.attacks, enemy, pokemon).multiplier / ORDINARY;
  // The defense is 1 / taken, so this is the offense divided by the defense. Zero if it takes none.
  const tilt = offense * taken;
  if (tilt >= LEANS) return 'offense';
  return tilt <= 1 / LEANS ? 'defense' : 'balanced';
}

/** How many times the damage another attack must do: a little less can be worth it for what else an attack does. */
const MUCH_MORE = 1.25;

/** Whether an attack does so much more damage that the other isn't worth using for its type. */
export function outdoes(damage: number, other: number): boolean {
  return damage > other && damage >= other * MUCH_MORE;
}

export function isSuperEffective(attack: Type, target: Pokemon): boolean {
  return defenceMultiplier(attack, target) > 1;
}

/** Null when its strength isn't known. */
function damageOf(attack: Type, pokemon: Pokemon, enemy: Pokemon): number | null {
  const strength = pokemon.strengths?.[attack.name]?.strength;
  return strength === undefined ? null : strength * attackMultiplier(attack, pokemon, enemy);
}

/** The other attack that does the most damage to an enemy, if that is much more. */
function betterAgainst(attack: Type, pokemon: Pokemon, enemy: Pokemon): Type | null {
  const damage = damageOf(attack, pokemon, enemy);
  if (damage === null) return null;
  let better: Type | null = null;
  let most = damage;
  for (const other of pokemon.attacks) {
    const theirs = damageOf(other, pokemon, enemy) ?? 0;
    if (theirs > most && outdoes(theirs, damage)) {
      better = other;
      most = theirs;
    }
  }
  return better;
}

/** The attack that most often beats this one where it is super effective; null unless one always does. */
function alwaysBeatenBy(attack: Type, pokemon: Pokemon, enemies: readonly Pokemon[]): Type | null {
  const times = new Map<Type, number>();
  for (const enemy of enemies) {
    if (!isSuperEffective(attack, enemy)) continue;
    const better = betterAgainst(attack, pokemon, enemy);
    if (!better) return null;
    times.set(better, (times.get(better) ?? 0) + 1);
  }
  const [most] = [...times].toSorted(([, a], [, b]) => b - a);
  return most?.[0] ?? null;
}

/**
 * The Pokémon with how strong its attacks are, and which of them are weak: against every one of the enemies that
 * they are super effective against, another one does much more damage. Work it out again for other attacks.
 */
export function withStrengths(pokemon: Pokemon, strengths: AttackStrengths, enemies: readonly Pokemon[]): Pokemon {
  const known = { ...pokemon, strengths };
  const weak = pokemon.attacks.flatMap((attack) => {
    const better = alwaysBeatenBy(attack, known, enemies);
    return better ? [[attack.name, better.name] as const] : [];
  });
  return { ...known, weak: Object.fromEntries(weak) };
}

/** A matchup that is only good for a weak attack. */
export interface Weakness {
  /** The attack that makes it good. */
  readonly attack: Type;
  readonly multiplier: number;
  /** The one that does much more damage all the same. */
  readonly better: Type;
  readonly betterMultiplier: number;
}

/** Finds what is only good for attacks that can be beaten and are, by one that does much more damage there. */
function restsOnBeaten(
  pokemon: Pokemon,
  enemy: Pokemon,
  cutoffs: Cutoffs,
  canBeBeaten: (attack: Type) => boolean,
): Weakness | null {
  const taken = bestAttacks(enemy.attacks, enemy, pokemon).multiplier;
  const good = pokemon.attacks
    .map((attack) => ({ attack, multiplier: attackMultiplier(attack, pokemon, enemy) }))
    .filter(({ multiplier }) => isGood(matchupRatio(multiplier, taken), cutoffs))
    .toSorted((a, b) => b.multiplier - a.multiplier)
    .map((hit) => ({ ...hit, better: canBeBeaten(hit.attack) ? betterAgainst(hit.attack, pokemon, enemy) : null }));
  const [first] = good;
  if (!first?.better || good.some(({ better }) => !better)) return null;
  return {
    attack: first.attack,
    multiplier: first.multiplier,
    better: first.better,
    betterMultiplier: attackMultiplier(first.better, pokemon, enemy),
  };
}

/**
 * Null when the matchup is good for an attack worth using, or for none. A weak attack still counts where it is good
 * without being super effective, if no other does much more there.
 */
export function weaknessOf(pokemon: Pokemon, enemy: Pokemon, cutoffs: Cutoffs): Weakness | null {
  const { weak = {} } = pokemon;
  if (Object.keys(weak).length === 0) return null;
  return restsOnBeaten(pokemon, enemy, cutoffs, ({ name }) => weak[name] !== undefined);
}

/** Whether it is good for an attack that the Pokémon would use: see `weaknessOf`. */
export function isGoodMatchup(pokemon: Pokemon, enemy: Pokemon, cutoffs: Cutoffs): boolean {
  return isGood(matchupAgainst(pokemon, enemy), cutoffs) && weaknessOf(pokemon, enemy, cutoffs) === null;
}

/**
 * Like `matchupAgainst`, but for the attack to use against this one enemy: where another does much more damage than
 * the one that makes it good, even if that isn't weak elsewhere.
 */
export function usedMatchup(pokemon: Pokemon, enemy: Pokemon, cutoffs: Cutoffs): Ratio {
  const beaten = pokemon.strengths ? restsOnBeaten(pokemon, enemy, cutoffs, () => true) : null;
  if (!beaten) return matchupAgainst(pokemon, enemy);
  return matchupRatio(beaten.betterMultiplier, bestAttacks(enemy.attacks, enemy, pokemon).multiplier);
}

/** Damage dealt to each type by the best of the given attacks. */
export function attackGroups(source: Pokemon, attacks: readonly Type[]): readonly TypeGroup<number>[] {
  return groupTypes(typesAround(source), (target) => damageTo(target, source, attacks));
}

/** Damage dealt relative to damage taken, against each type. */
export function ratioGroups(source: Pokemon, attacks: readonly Type[]): readonly TypeGroup[] {
  return groupTypes(typesAround(source), (target) => ratioAgainst(target, source, attacks));
}

/** Damage taken from each attack type. */
export function defences(pokemon: Pokemon): readonly TypeGroup<number>[] {
  return groupTypes(typesAround(pokemon), (attack) => defenceMultiplier(attack, pokemon));
}

function goodTargets(
  source: Pokemon,
  attacks: readonly Type[],
  cutoffs: Cutoffs,
): readonly Type[] {
  return typesAround(source).filter((target) => isGood(ratioAgainst(target, source, attacks), cutoffs));
}

export function matchups(pokemon: Pokemon, cutoffs: Cutoffs): Matchups {
  const good = goodTargets(pokemon, pokemon.attacks, cutoffs);
  const bad = typesAround(pokemon).filter((target) =>
    isBad(ratioAgainst(target, pokemon, pokemon.attacks), cutoffs),
  );
  return { good, bad };
}

/** Attack types the Pokémon lacks and could have that would each add at least one good matchup. */
export function addedCoverage(pokemon: Pokemon, cutoffs: Cutoffs): readonly AddedCoverage[] {
  const alreadyGood = goodTargets(pokemon, pokemon.attacks, cutoffs);
  return possibleAttacks(pokemon)
    .filter((attack) => !pokemon.attacks.includes(attack))
    .map((attack) => ({
      attack,
      targets: goodTargets(pokemon, [attack], cutoffs).filter((t) => !alreadyGood.includes(t)),
    }))
    .filter(({ targets }) => targets.length > 0);
}
