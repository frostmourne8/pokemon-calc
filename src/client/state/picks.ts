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
import type { Moveset } from './moveset';
import { addMove, moveTypes } from './moveset';
import { commonPairings, findPokemon, nameOfPokemon, pairingsFor } from '../pokedex/pokedex';

/** What the user has chosen for one Pokémon; `type2` is only set when `type1` is. */
export interface Pick {
  readonly type1: TypeName | null;
  readonly type2: TypeName | null;
  readonly attacks: readonly TypeName[];
  /**
   * The number of the real Pokémon this is; missing for one made up from types, as
   * older saves have. Its types then come from the
   * Pokédex, because they can differ between games.
   */
  readonly species?: number;
  /**
   * Its real attacks, of which `attacks` has the types that count. Then its own types count only if one of these has
   * them; without it, they fill the free slots.
   */
  readonly moveset?: Moveset;
}

export interface TeamMember extends Pick {
  /** As typed; blank or missing means unnamed. */
  readonly name?: string;
}

export const EMPTY_PICK: Pick = { type1: null, type2: null, attacks: [] };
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
export const MAX_LEVEL = 100;
/**
 * How far the user is: only what is met by this level counts, and new Pokémon and default attacks must be had
 * by it. Null for any.
 */
export const chosenMaxLevel: Signal<number | null> = signal<number | null>(null);
/** The type combinations worth counting: those of the Pokémon met by the max level. */
export const pairings: ReadonlySignal<readonly Pokemon[]> = computed(() =>
  pairingsFor(game.value, chosenMaxLevel.value),
);
export const common: ReadonlySignal<ReadonlySet<Pokemon>> = computed(() =>
  commonPairings(game.value, chosenMaxLevel.value),
);

export const pokemonPick: Signal<Pick> = signal<Pick>(EMPTY_PICK);
/** Whether the Team tab suggests new Pokémon, or attacks for those on the team. */
export type SuggestionView = 'teammates' | 'attacks';
export const suggestionView: Signal<SuggestionView> = signal<SuggestionView>('teammates');
/** Which gaps suggestions should fill first. */
export type SuggestionGoal = 'total' | 'common';
export const suggestionGoal: Signal<SuggestionGoal> = signal<SuggestionGoal>('total');
/** Whether suggested Pokémon can use attacks that they have to be taught, such as with a TM. */
export const suggestExtras: Signal<boolean> = signal(true);
/** Whether new Pokémon must be ones that the user has caught. */
export const suggestCaught: Signal<boolean> = signal(false);
/** The square chosen in the team's coverage grid, as a `pairingKey`. Not saved. */
export const coverageSquare: Signal<string | null> = signal<string | null>(null);
/** Someone being considered for the team, to show what adding them would change. Not saved. */
export const previewedMember: Signal<TeamMember | null> = signal<TeamMember | null>(null);
/** One way for someone new to join a full team. */
export interface Swap {
  /** The newcomer, with the best attacks for this place. */
  readonly member: TeamMember;
  /** What the team would cover more, or less when negative. */
  readonly all: number;
  readonly common: number;
}
/** Someone new for a full team, in the place of any of those on it. */
export interface SwapOffer {
  readonly id: number;
  readonly name: string;
  /** By place in the team. */
  readonly swaps: readonly Swap[];
  /** The places where it does the team good, best first. */
  readonly good: readonly number[];
  /** The place to show the swap for, if not the best. */
  readonly place?: number;
}
/** The one being pointed at. Not saved. */
export const pointedOffer: Signal<SwapOffer | null> = signal<SwapOffer | null>(null);
/** The one that was chosen, which stays until it is clear who makes way. Not saved. */
export const chosenOffer: Signal<SwapOffer | null> = signal<SwapOffer | null>(null);
export const shownOffer: ReadonlySignal<SwapOffer | null> = computed(() => chosenOffer.value ?? pointedOffer.value);
/** Whoever is being put together to add, which shows too while no other is considered. Not saved. */
export const joiningMember: Signal<TeamMember | null> = signal<TeamMember | null>(null);
/** That square's type combination; undefined when none is chosen or it is blank now. */
export const coveragePairing: ReadonlySignal<Pokemon | undefined> = computed(() =>
  pairings.value.find((pairing) => pairingKey(pokemonTypes(pairing)) === coverageSquare.value),
);
/** Which of yours the Pokémon tab shows; the custom entry there is `pokemonPick`. */
export type ShownMember = number | 'custom';
export const pokemonMember: Signal<ShownMember> = signal<ShownMember>('custom');
/** The opponent in a battle. */
export const battleRight: Signal<Pick> = signal<Pick>(EMPTY_PICK);
/** The team for the chosen game. */
export const team: Signal<readonly TeamMember[]> = signal<readonly TeamMember[]>([]);
export const isTeamFull: ReadonlySignal<boolean> = computed(() => team.value.length >= MAX_TEAM);
/** Teams by the id of their game. */
export type TeamsByGame = Readonly<Record<string, readonly TeamMember[]>>;
/** Goes up when a file is imported, which makes what is open about the old team pointless. */
export const importCount: Signal<number> = signal(0);
/** Those put away until their game is chosen again. */
export const otherTeams: Signal<TeamsByGame> = signal<TeamsByGame>({});
export const cutoffs: Signal<Cutoffs> = signal<Cutoffs>(DEFAULT_CUTOFFS);

/** Like `pokemonMember`, but a Pokémon found by name that is on the team is that member. */
export const shownMember: ReadonlySignal<ShownMember> = computed(() => {
  const { species } = pokemonPick.value;
  if (pokemonMember.value !== 'custom' || species === undefined) return pokemonMember.value;
  const place = team.value.findIndex((member) => member.species === species);
  return place === -1 ? 'custom' : place;
});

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

/** The pick with these attacks. */
export function withMoveset(pick: Pick, moveset: Moveset): Pick {
  return { ...pick, attacks: moveTypes(moveset), moveset };
}

/** Adds any attack of a type. If nothing else can make way, the last one that doesn't count does. */
function addType(moveset: Moveset, type: TypeName): Moveset {
  const move = { type, name: null };
  const last = moveset.findLastIndex(({ uncounted }) => uncounted);
  return addMove(moveset, move) ?? (last === -1 ? moveset : moveset.with(last, move));
}

/** The pick with attacks of these types, keeping the real attacks it has of them. */
export function withAttackTypes(pick: Pick, types: readonly TypeName[]): Pick {
  if (!pick.moveset) return { ...pick, attacks: types };
  const kept = pick.moveset.filter((move) => move.uncounted ?? types.includes(move.type));
  const known = moveTypes(kept);
  const added = types.filter((name) => !known.includes(name));
  return withMoveset(
    pick,
    added.reduce<Moveset>((moveset, type) => addType(moveset, type), kept),
  );
}

/**
 * Adds or removes an attack type. Where there are real attacks, own types fill the gaps, as they do
 * without.
 */
export function toggleAttack(pick: Pick, name: TypeName): Pick {
  const next = toggleAttackType(pick, name);
  if (!pick.moveset) return next;
  const learnable = attackChoices(pick);
  const own = [pick.type1, pick.type2].filter(
    (type) => type !== null && !next.attacks.includes(type) && learnable.some((choice) => choice.name === type),
  );
  const uncounted = pick.moveset.filter((move) => move.uncounted).length;
  const gaps = Math.max(0, MAX_ATTACKS - uncounted - next.attacks.length);
  return withAttackTypes(pick, [...next.attacks, ...own.filter((type) => type !== null).slice(0, gaps)]);
}

/** Adding an attack when there are four takes the place of one that was filled in, or else of an own type. */
function toggleAttackType(pick: Pick, name: TypeName): Pick {
  if (pick.attacks.includes(name)) {
    return { ...pick, attacks: pick.attacks.filter((attack) => attack !== name) };
  }
  if (pick.attacks.length < MAX_ATTACKS) return { ...pick, attacks: [...pick.attacks, name] };
  const replaced =
    pick.moveset?.findLast(({ type, filled, uncounted }) => filled && !uncounted && !isOwnType(pick, type))?.type ??
    pick.attacks.findLast((attack) => isOwnType(pick, attack));
  if (replaced === undefined) return pick;
  return { ...pick, attacks: [...pick.attacks.filter((attack) => attack !== replaced), name] };
}

export function isValidLevel(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_LEVEL;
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
    const moveset = pick.moveset?.filter((move) => move.uncounted ?? entry.learnable.includes(move.type));
    return { pick: { ...pickPokemon(entry), attacks, ...(moveset && { moveset }) }, problem: null };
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

/**
 * What the pick is in the chosen game, going by the types of its attacks alone; null when it has no type or
 * isn't in it. See `pickToPokemon` for one with the attacks that it really has.
 */
export function pickByTypes(pick: Pick): Pokemon | null {
  const pokemon = build(pick, buildPokemon);
  if (!pokemon || !pick.moveset) return pokemon;
  // Its own types don't fill the gaps then.
  const { attacks } = currentPick(pick).pick;
  return { ...pokemon, attacks: attacks.flatMap((name) => chart.value.find(name) ?? []) };
}

/** Like `pickByTypes`, but the chosen attacks are added to its own types. */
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

/**
 * Puts a Pokémon in the team as a new member, at the end or in place of who is there, and shows it on the
 * Pokémon tab. Gives the member.
 */
export function putInTeam(pick: Pick, position: number): TeamMember {
  const member = editMember(EMPTY_PICK, pick);
  batch(() => {
    if (position < team.value.length) updateTeamMember(position, member);
    else addToTeam(member);
    pokemonMember.value = position;
  });
  return member;
}

/** Shows what someone new for a full team would change, while it is pointed at or asked about. */
export function pointAt(offer: SwapOffer | null): void {
  pointedOffer.value = offer;
}

/** What the last swap did, and where it was made, which is where to say so. Not saved. */
export interface SwapNote {
  readonly text: string;
  readonly madeIn: 'team' | 'suggestions';
}
export const swapNote: Signal<SwapNote | null> = signal<SwapNote | null>(null);

/** Puts someone new in a member's place. */
export function makeSwap({ name, swaps }: SwapOffer, place: number, madeIn: SwapNote['madeIn']): void {
  const member = team.value[place];
  const swap = swaps[place];
  if (!member || !swap) return;
  batch(() => {
    swapNote.value = { text: `Replaced ${givenName(member) ?? `Pokémon ${place + 1}`} with ${name}.`, madeIn };
    dropOffers();
    // The square has served its purpose, so go back to showing everyone.
    coverageSquare.value = null;
    updateTeamMember(place, swap.member);
  });
}

/** Lets go of whoever was being looked at or chosen. */
export function dropOffers(): void {
  batch(() => {
    previewedMember.value = null;
    pointedOffer.value = null;
    chosenOffer.value = null;
  });
}

export function updateTeamMember(index: number, next: TeamMember): void {
  team.value = team.value.map((member, i) => (i === index ? next : member));
}

/** Where a chosen member is after one is removed, which may be that one. */
function afterRemoval(chosen: ShownMember, removed: number): ShownMember {
  if (chosen === 'custom' || chosen < removed) return chosen;
  return chosen === removed ? 'custom' : chosen - 1;
}

export function removeTeamMember(index: number): void {
  batch(() => {
    team.value = team.value.filter((_, i) => i !== index);
    pokemonMember.value = afterRemoval(pokemonMember.value, index);
  });
}

export function replaceTeam(next: readonly TeamMember[]): void {
  batch(() => {
    team.value = next;
    pokemonMember.value = 'custom';
  });
}

/** Every game's team, by the id of the game, without empty ones. */
export function allTeams(): TeamsByGame {
  const teams = { ...otherTeams.value, [chosenGame.value.id]: team.value };
  return Object.fromEntries(Object.entries(teams).filter(([, members]) => members.length > 0));
}

/** Changes the game, putting its team in place of the current one, which is kept for its own game. */
export function chooseGame(next: Game): void {
  const { id } = chosenGame.value;
  if (next.id === id) return;
  batch(() => {
    const { [next.id]: nextTeam = [], ...rest } = otherTeams.value;
    otherTeams.value = team.value.length === 0 ? rest : { ...rest, [id]: team.value };
    chosenGame.value = next;
    replaceTeam(nextTeam);
    dropOffers();
    swapNote.value = null;
  });
}

/** Restores the initial state. */
export function resetPicks(): void {
  batch(() => {
    pokemonPick.value = EMPTY_PICK;
    pokemonMember.value = 'custom';
    suggestionView.value = 'teammates';
    suggestionGoal.value = 'total';
    suggestExtras.value = true;
    suggestCaught.value = false;
    chosenMaxLevel.value = null;
    coverageSquare.value = null;
    dropOffers();
    swapNote.value = null;
    battleRight.value = EMPTY_PICK;
    team.value = [];
    otherTeams.value = {};
    chosenGame.value = DEFAULT_GAME;
    includeDlc.value = false;
    cutoffs.value = DEFAULT_CUTOFFS;
  });
}
