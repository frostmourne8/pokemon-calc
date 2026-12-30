import type { Pokemon } from './pokemon';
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

export function isGoodMatchup(pokemon: Pokemon, enemy: Pokemon, cutoffs: Cutoffs): boolean {
  return isGood(matchupAgainst(pokemon, enemy), cutoffs);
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
