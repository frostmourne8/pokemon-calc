import type { ReadonlySignal, Signal } from '@preact/signals';
import { batch, computed, signal } from '@preact/signals';
import type { Cutoffs } from '../../shared/matchups';
import { DEFAULT_CUTOFFS } from '../../shared/matchups';
import type { Pokemon } from '../../shared/pokemon';
import { buildOpponent, buildPokemon, MAX_ATTACKS } from '../../shared/pokemon';
import type { Generation, Type, TypeChart, TypeName } from '../../shared/types';
import { chartFor, LATEST_GENERATION, toType } from '../../shared/types';
import type { DexEntry } from '../pokedex/pokedex';
import { findPokemon, nameOfPokemon } from '../pokedex/pokedex';

/** What the user has chosen for one Pokémon; `type2` is only set when `type1` is. */
export interface Pick {
  readonly type1: TypeName | null;
  readonly type2: TypeName | null;
  readonly attacks: readonly TypeName[];
  /**
   * The number of the real Pokémon this is; missing for a custom entry. Its types then come from the
   * Pokédex, because they can differ between generations.
   */
  readonly species?: number;
}

export interface TeamMember extends Pick {
  /** As typed; blank or missing means unnamed. */
  readonly name?: string;
}

export interface AttackLookup {
  readonly attack: TypeName | null;
  /** Compare with the damage the enemy does back, rather than showing damage dealt alone. */
  readonly countEnemy: boolean;
}

export const EMPTY_PICK: Pick = { type1: null, type2: null, attacks: [] };
export const EMPTY_LOOKUP: AttackLookup = { attack: null, countEnemy: false };
export const MAX_TEAM = 6;
/** Room for the longest Pokémon name. */
export const MAX_NAME_LENGTH = 30;

/** The games the whole app is about. */
export const generation: Signal<Generation> = signal<Generation>(LATEST_GENERATION);
export const chart: ReadonlySignal<TypeChart> = computed(() => chartFor(generation.value));

export const pokemonPick: Signal<Pick> = signal<Pick>(EMPTY_PICK);
/** The opponent on the Pokémon tab; the Battle tab has its own. */
export const opponentPick: Signal<Pick> = signal<Pick>(EMPTY_PICK);
/** Whether the Pokémon tab is about one of yours or an opponent. */
export type PokemonView = 'own' | 'opponent';
export const pokemonView: Signal<PokemonView> = signal<PokemonView>('own');
export const attackLookup: Signal<AttackLookup> = signal<AttackLookup>(EMPTY_LOOKUP);
export const battleLeft: Signal<Pick> = signal<Pick>(EMPTY_PICK);
/** A team position, the custom entry (`battleLeft`), or null while nothing has been chosen. */
export type BattleMember = number | 'custom' | null;

export const battleMember: Signal<BattleMember> = signal<BattleMember>(null);
/** Which of yours the Pokémon tab shows; the custom entry there is `pokemonPick`. */
export type ShownMember = number | 'custom';
export const pokemonMember: Signal<ShownMember> = signal<ShownMember>('custom');
export const battleRight: Signal<Pick> = signal<Pick>(EMPTY_PICK);
export const team: Signal<readonly TeamMember[]> = signal<readonly TeamMember[]>([]);
export const cutoffs: Signal<Cutoffs> = signal<Cutoffs>(DEFAULT_CUTOFFS);

/** Changing the types by hand makes a real Pokémon a custom entry. */
export function toggleType({ type1, type2, attacks }: Pick, name: TypeName): Pick {
  if (type1 === name) return { type1: type2, type2: null, attacks };
  if (type2 === name) return { type1, type2: null, attacks };
  if (type1 === null) return { type1: name, type2: null, attacks };
  return { type1, type2: type2 ?? name, attacks };
}

/** A real Pokémon, before any attacks are chosen for it. */
export function pickPokemon({ id, types }: DexEntry): Pick {
  return { type1: types[0] ?? null, type2: types[1] ?? null, attacks: [], species: id };
}

export function toggleAttack(pick: Pick, name: TypeName): Pick {
  if (pick.attacks.includes(name)) {
    return { ...pick, attacks: pick.attacks.filter((attack) => attack !== name) };
  }
  if (pick.attacks.length >= MAX_ATTACKS) return pick;
  return { ...pick, attacks: [...pick.attacks, name] };
}

/** Whether two lists hold the same attacks, in any order. */
export function sameAttacks(a: readonly TypeName[], b: readonly TypeName[]): boolean {
  return a.length === b.length && a.every((attack) => b.includes(attack));
}

export interface CurrentPick {
  /** The pick with the types and attacks it has in the chosen generation. */
  readonly pick: Pick;
  /** Why it can't be used in the chosen generation, if it can't. */
  readonly problem: string | null;
}

/** A pick as it is in the chosen generation. The saved pick stays as it was. */
export function currentPick(pick: Pick): CurrentPick {
  const { species } = pick;
  const { find } = chart.value;
  const entry = species === undefined ? undefined : findPokemon(species, generation.value);
  if (entry) {
    const attacks = pick.attacks.filter((attack) => entry.learnable.includes(attack));
    return { pick: { ...pickPokemon(entry), attacks }, problem: null };
  }
  const chosen = [pick.type1, pick.type2].filter((type) => type !== null);
  const [type1 = null, type2 = null] = chosen.filter((type) => find(type));
  const missing =
    (species === undefined ? undefined : nameOfPokemon(species)) ??
    chosen.filter((type) => !find(type)).map((type) => toType(type).label)[0];
  return {
    pick: { ...pick, type1, type2, attacks: pick.attacks.filter((attack) => find(attack)) },
    problem: missing === undefined ? null : `${missing} isn't in Gen ${generation.value}`,
  };
}

/** The attack types a pick can choose from: what a real Pokémon can learn, or else every type. */
export function attackChoices(pick: Pick): readonly Type[] {
  const { types } = chart.value;
  if (pick.species === undefined) return types;
  const learnable = findPokemon(pick.species, generation.value)?.learnable;
  return learnable ? types.filter(({ name }) => learnable.includes(name)) : types;
}

function build(saved: Pick, builder: typeof buildPokemon): Pokemon | null {
  const { pick, problem } = currentPick(saved);
  if (pick.type1 === null || problem !== null) return null;
  const { find } = chart.value;
  const type1 = find(pick.type1);
  if (!type1) return null;
  return builder(
    type1,
    pick.type2 === null ? undefined : find(pick.type2),
    pick.attacks.flatMap((attack) => find(attack) ?? []),
    pick.species === undefined ? undefined : attackChoices(pick),
  );
}

/** What the pick is in the chosen generation; null when it has no type or isn't in those games. */
export function pickToPokemon(pick: Pick): Pokemon | null {
  return build(pick, buildPokemon);
}

/** Like `pickToPokemon`, but the chosen attacks are added to its own types. */
export function pickToOpponent(pick: Pick): Pokemon | null {
  return build(pick, buildOpponent);
}

/** The name the user gave, or null when it is missing or blank. */
export function givenName(member: TeamMember): string | null {
  const name = member.name?.trim() ?? '';
  return name === '' ? null : name;
}

/** A team member's name, or its types when it has none. */
export function memberLabel(member: TeamMember): string {
  const types = [member.type1, member.type2].filter((type) => type !== null);
  const typeLabels = types.map((type) => toType(type).label).join('/');
  return givenName(member) ?? (typeLabels || 'No type yet');
}

export function isValidCutoff(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/** Applies a typed-in cutoff; returns false and changes nothing when it isn't usable. */
export function setCutoff(which: keyof Cutoffs, text: string): boolean {
  const value = text.trim() === '' ? null : Number(text);
  if (!isValidCutoff(value)) return false;
  cutoffs.value = { ...cutoffs.value, [which]: value };
  return true;
}

export function resetCutoffs(): void {
  cutoffs.value = DEFAULT_CUTOFFS;
}

export function resetUpperCutoff(): void {
  cutoffs.value = { ...cutoffs.value, upper: DEFAULT_CUTOFFS.upper };
}

export function addTeamMember(): void {
  addToTeam(EMPTY_PICK);
}

/**
 * A member after a change to its types, attacks or Pokémon. A newly chosen Pokémon gives it its name,
 * which goes again if the member stops being that Pokémon.
 */
export function editMember(member: TeamMember, next: Pick): TeamMember {
  const { species } = next;
  const oldName = member.species === undefined ? undefined : nameOfPokemon(member.species);
  let { name } = member;
  if (species !== undefined && species !== member.species) name = nameOfPokemon(species);
  else if (species === undefined && name === oldName) name = undefined;
  return { ...next, ...(name === undefined ? {} : { name }) };
}

/** Adds a member if there is room. */
export function addToTeam(member: TeamMember): void {
  if (team.value.length < MAX_TEAM) team.value = [...team.value, member];
}

export function updateTeamMember(index: number, next: TeamMember): void {
  team.value = team.value.map((member, i) => (i === index ? next : member));
}

/** Where a chosen member is after one is removed; `fallback` when it was the one removed. */
function afterRemoval<T extends string | null>(chosen: number | T, removed: number, fallback: T): number | T {
  if (typeof chosen !== 'number' || chosen < removed) return chosen;
  return chosen === removed ? fallback : chosen - 1;
}

export function removeTeamMember(index: number): void {
  batch(() => {
    team.value = team.value.filter((_, i) => i !== index);
    battleMember.value = afterRemoval<'custom' | null>(battleMember.value, index, null);
    pokemonMember.value = afterRemoval<'custom'>(pokemonMember.value, index, 'custom');
  });
}

export function replaceTeam(next: readonly TeamMember[]): void {
  batch(() => {
    team.value = next;
    battleMember.value = null;
    pokemonMember.value = 'custom';
  });
}

/** Restores the initial state. */
export function resetPicks(): void {
  batch(() => {
    pokemonPick.value = EMPTY_PICK;
    pokemonMember.value = 'custom';
    opponentPick.value = EMPTY_PICK;
    pokemonView.value = 'own';
    attackLookup.value = EMPTY_LOOKUP;
    battleLeft.value = EMPTY_PICK;
    battleMember.value = null;
    battleRight.value = EMPTY_PICK;
    team.value = [];
    generation.value = LATEST_GENERATION;
    resetCutoffs();
  });
}
