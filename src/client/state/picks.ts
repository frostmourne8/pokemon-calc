import type { ReadonlySignal, Signal } from '@preact/signals';
import { batch, computed, signal } from '@preact/signals';
import type { Game } from '../../shared/games';
import { DEFAULT_GAME, gameWithoutIt, withDlc } from '../../shared/games';
import type { Cutoffs } from '../../shared/matchups';
import { DEFAULT_CUTOFFS } from '../../shared/matchups';
import type { Pokemon } from '../../shared/pokemon';
import { buildOpponent, buildPokemon, MAX_ATTACKS, pokemonTypes } from '../../shared/pokemon';
import { pairingKey } from '../../shared/team';
import type { Type, TypeChart, TypeName } from '../../shared/types';
import { chartFor, toType } from '../../shared/types';
import type { DexEntry } from '../pokedex/pokedex';
import { commonPairings, findPokemon, nameOfPokemon, pairingsFor } from '../pokedex/pokedex';

/** What the user has chosen for one Pokémon; `type2` is only set when `type1` is. */
export interface Pick {
  readonly type1: TypeName | null;
  readonly type2: TypeName | null;
  readonly attacks: readonly TypeName[];
  /**
   * The number of the real Pokémon this is; missing for a custom entry. Its types then come from the
   * Pokédex, because they can differ between games.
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
export const chosenGame: Signal<Game> = signal<Game>(DEFAULT_GAME);
/** Counts only for games that have DLC. */
export const includeDlc: Signal<boolean> = signal(false);
export const game: ReadonlySignal<Game> = computed(() =>
  includeDlc.value ? withDlc(chosenGame.value) : chosenGame.value,
);
export const chart: ReadonlySignal<TypeChart> = computed(() => chartFor(game.value.generation));
/** The type combinations worth counting: those that a Pokémon in the game has. */
export const pairings: ReadonlySignal<readonly Pokemon[]> = computed(() =>
  pairingsFor(game.value),
);
export const common: ReadonlySignal<ReadonlySet<Pokemon>> = computed(() =>
  commonPairings(game.value),
);

export const pokemonPick: Signal<Pick> = signal<Pick>(EMPTY_PICK);
/** The opponent on the Pokémon tab; the Battle tab has its own. */
export const opponentPick: Signal<Pick> = signal<Pick>(EMPTY_PICK);
/** Whether the Pokémon tab is about one of yours or an opponent. */
export type PokemonView = 'own' | 'opponent';
export const pokemonView: Signal<PokemonView> = signal<PokemonView>('own');
/** Whether the Team tab suggests new Pokémon, or attacks for those on the team. */
export type SuggestionView = 'teammates' | 'attacks';
export const suggestionView: Signal<SuggestionView> = signal<SuggestionView>('teammates');
/** Which gaps suggestions should fill first. */
export type SuggestionGoal = 'total' | 'common';
export const suggestionGoal: Signal<SuggestionGoal> = signal<SuggestionGoal>('total');
/** Whether new Pokémon can use attacks besides a Pokémon's own types. */
export const suggestExtras: Signal<boolean> = signal(true);
/** The square chosen in the team's coverage grid, as a `pairingKey`. Not saved. */
export const coverageSquare: Signal<string | null> = signal<string | null>(null);
/** Someone being considered for the team, to show what adding them would change. Not saved. */
export const previewedMember: Signal<TeamMember | null> = signal<TeamMember | null>(null);
/** That square's type combination; undefined when none is chosen or the game doesn't have it. */
export const coveragePairing: ReadonlySignal<Pokemon | undefined> = computed(() =>
  pairings.value.find((pairing) => pairingKey(pokemonTypes(pairing)) === coverageSquare.value),
);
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

function isOwnType({ type1, type2 }: Pick, name: TypeName): boolean {
  return name === type1 || name === type2;
}

/** The chosen attacks that aren't its own types, which count without being chosen. */
export function extraAttacks(pick: Pick): readonly TypeName[] {
  return pick.attacks.filter((attack) => !isOwnType(pick, attack));
}

/** Adding an attack when there are four takes the place of an own type, if one is among them. */
export function toggleAttack(pick: Pick, name: TypeName): Pick {
  if (pick.attacks.includes(name)) {
    return { ...pick, attacks: pick.attacks.filter((attack) => attack !== name) };
  }
  if (pick.attacks.length < MAX_ATTACKS) return { ...pick, attacks: [...pick.attacks, name] };
  const replaced = pick.attacks.findLast((attack) => isOwnType(pick, attack));
  if (replaced === undefined) return pick;
  return { ...pick, attacks: [...pick.attacks.filter((attack) => attack !== replaced), name] };
}

export interface CurrentPick {
  /** The pick with the types and attacks it has in the chosen game. */
  readonly pick: Pick;
  /** Why it can't be used in the chosen game, if it can't. */
  readonly problem: string | null;
}

/** A pick as it is in the chosen game. The saved pick stays as it was. */
export function currentPick(pick: Pick): CurrentPick {
  const { species } = pick;
  const { find } = chart.value;
  const entry = species === undefined ? undefined : findPokemon(species, game.value);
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
    problem: missing === undefined ? null : `${missing} isn't in ${gameWithoutIt(game.value)}`,
  };
}

/** The attack types a pick can choose from: what a real Pokémon can learn, or else every type. */
export function attackChoices(pick: Pick): readonly Type[] {
  const { types } = chart.value;
  if (pick.species === undefined) return types;
  const learnable = findPokemon(pick.species, game.value)?.learnable;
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

/** What the pick is in the chosen game; null when it has no type or isn't in it. */
export function pickToPokemon(pick: Pick): Pokemon | null {
  return build(pick, buildPokemon);
}

/** Like `pickToPokemon`, but the chosen attacks are added to its own types. */
export function pickToOpponent(pick: Pick): Pokemon | null {
  return build(pick, buildOpponent);
}

/** Whether the same attacks count for both, in any order, however they were chosen. */
export function sameAttacks(a: Pick, b: Pick): boolean {
  const [used, others] = [a, b].map((pick) =>
    (pickToPokemon(pick)?.attacks.map(({ name }) => name) ?? pick.attacks).toSorted().join(),
  );
  return used === others;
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

const CUTOFF_STEP = 0.5;
/** 6× dealt for 0.375× taken: no matchup goes beyond it, except where the enemy can't hurt you. */
export const MAX_CUTOFF = 16;

/** Moves a cutoff to the next half. Saves from when any number could be typed may be between two. */
export function stepCutoff(which: keyof Cutoffs, direction: 'up' | 'down'): void {
  const steps = cutoffs.value[which] / CUTOFF_STEP;
  const next = direction === 'up' ? Math.floor(steps) + 1 : Math.ceil(steps) - 1;
  const value = Math.min(Math.max(next * CUTOFF_STEP, 0), MAX_CUTOFF);
  cutoffs.value = { ...cutoffs.value, [which]: value };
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
    suggestionView.value = 'teammates';
    suggestionGoal.value = 'total';
    suggestExtras.value = true;
    coverageSquare.value = null;
    previewedMember.value = null;
    attackLookup.value = EMPTY_LOOKUP;
    battleLeft.value = EMPTY_PICK;
    battleMember.value = null;
    battleRight.value = EMPTY_PICK;
    team.value = [];
    chosenGame.value = DEFAULT_GAME;
    includeDlc.value = false;
    cutoffs.value = DEFAULT_CUTOFFS;
  });
}
