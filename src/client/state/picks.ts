import type { Signal } from '@preact/signals';
import { batch, signal } from '@preact/signals';
import type { Cutoffs } from '../../shared/matchups';
import { DEFAULT_CUTOFFS } from '../../shared/matchups';
import type { Pokemon } from '../../shared/pokemon';
import { buildOpponent, buildPokemon, MAX_ATTACKS } from '../../shared/pokemon';
import type { TypeName } from '../../shared/types';
import { toType } from '../../shared/types';

/** What the user has chosen for one Pokémon; `type2` is only set when `type1` is. */
export interface Pick {
  readonly type1: TypeName | null;
  readonly type2: TypeName | null;
  readonly attacks: readonly TypeName[];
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
export const MAX_NAME_LENGTH = 20;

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

export function toggleType(pick: Pick, name: TypeName): Pick {
  if (pick.type1 === name) return { ...pick, type1: pick.type2, type2: null };
  if (pick.type2 === name) return { ...pick, type2: null };
  if (pick.type1 === null) return { ...pick, type1: name };
  return pick.type2 === null ? { ...pick, type2: name } : pick;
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

export function pickToPokemon(pick: Pick): Pokemon | null {
  if (pick.type1 === null) return null;
  const type2 = pick.type2 === null ? undefined : toType(pick.type2);
  return buildPokemon(toType(pick.type1), type2, pick.attacks.map(toType));
}

/** Like `pickToPokemon`, but the chosen attacks are added to its own types. */
export function pickToOpponent(pick: Pick): Pokemon | null {
  if (pick.type1 === null) return null;
  const type2 = pick.type2 === null ? undefined : toType(pick.type2);
  return buildOpponent(toType(pick.type1), type2, pick.attacks.map(toType));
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
  if (team.value.length < MAX_TEAM) team.value = [...team.value, EMPTY_PICK];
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
    resetCutoffs();
  });
}
