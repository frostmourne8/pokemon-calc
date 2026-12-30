import { batch, effect } from '@preact/signals';
import type { Game } from '../../shared/games';
import { DEFAULT_GAME, findGame, mainGameOf } from '../../shared/games';
import type { Cutoffs } from '../../shared/matchups';
import { MAX_ATTACKS } from '../../shared/pokemon';
import { GENERATIONS, isTypeName } from '../../shared/types';
import type { Moveset } from './moveset';
import { moveTypes } from './moveset';
import type { BattleMember, Pick, TeamMember, TeamsByGame } from './picks';
import {
  battleLeft,
  battleMember,
  battleRight,
  cutoffs,
  chosenGame,
  includeDlc,
  isValidCutoff,
  isValidLevel,
  MAX_NAME_LENGTH,
  MAX_TEAM,
  otherTeams,
  pokemonMember,
  pokemonPick,
  suggestCaught,
  suggestExtras,
  chosenMaxLevel,
  suggestionGoal,
  suggestionView,
  team,
} from './picks';

export const STORAGE_KEY = 'pokemon-calc.picks';

/** Raise this when the saved shape changes; older saves are then ignored. */
const SAVE_VERSION = 1;

export interface Save {
  readonly version: typeof SAVE_VERSION;
  readonly pokemon: Pick;
  readonly battleLeft: Pick;
  readonly battleRight: Pick;
  /** Missing from saves made before battles knew about the team. */
  readonly battleMember?: unknown;
  /** Missing from saves made before the Pokémon tab knew about the team. */
  readonly pokemonMember?: unknown;
  /** The one for `game`. */
  readonly team: readonly TeamMember[];
  /** Missing from saves made when there was one team for every game. */
  readonly otherTeams?: unknown;
  readonly cutoffs: Cutoffs;
  /** Missing from saves made before there was a choice of games. */
  readonly game?: unknown;
  readonly includeDlc?: unknown;
  /** Only in saves made when the choice was between whole generations. */
  readonly generation?: unknown;
  readonly suggestionGoal?: unknown;
  readonly suggestExtras?: unknown;
  readonly suggestCaught?: unknown;
  readonly suggestMaxLevel?: unknown;
  readonly suggestionView?: unknown;
}

export function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null;
}

function isMoveset(value: unknown): value is Moveset {
  return (
    Array.isArray(value) &&
    value.length <= MAX_ATTACKS &&
    value.every(
      (move) =>
        isRecord(move) &&
        (move.filled === undefined || move.filled === true) &&
        (move.uncounted === true
          ? (move.type === null || isTypeName(move.type)) && typeof move.name === 'string'
          : move.uncounted === undefined &&
            isTypeName(move.type) &&
            (move.name === null || typeof move.name === 'string')),
    )
  );
}

function isPick(value: unknown): value is Pick {
  if (!isRecord(value)) return false;
  const { type1, type2, attacks, species, moveset } = value;
  const typesValid =
    type1 === null
      ? type2 === null
      : isTypeName(type1) && (type2 === null || (isTypeName(type2) && type2 !== type1));
  return (
    typesValid &&
    (species === undefined || Number.isInteger(species)) &&
    Array.isArray(attacks) &&
    attacks.length <= MAX_ATTACKS &&
    attacks.every(isTypeName) &&
    new Set(attacks).size === attacks.length &&
    (moveset === undefined || (isMoveset(moveset) && moveTypes(moveset).toSorted().join() === attacks.toSorted().join()))
  );
}

export function isTeamMember(value: unknown): value is TeamMember {
  if (!isPick(value)) return false;
  const name: unknown = 'name' in value ? value.name : undefined;
  return name === undefined || (typeof name === 'string' && name.length <= MAX_NAME_LENGTH);
}

function isTeam(value: unknown): value is readonly TeamMember[] {
  return Array.isArray(value) && value.length <= MAX_TEAM && value.every(isTeamMember);
}

/** Those that can be used; trouble with one doesn't lose the others. */
function toTeams(saved: unknown): TeamsByGame {
  if (!isRecord(saved)) return {};
  return Object.fromEntries(
    Object.entries(saved).flatMap(([id, members]) => (isTeam(members) ? [[id, members] as const] : [])),
  );
}

function isCutoffs(value: unknown): value is Cutoffs {
  return isRecord(value) && isValidCutoff(value.upper) && isValidCutoff(value.lower);
}

export function isSave(value: unknown): value is Save {
  return (
    isRecord(value) &&
    value.version === SAVE_VERSION &&
    isPick(value.pokemon) &&
    isPick(value.battleLeft) &&
    isPick(value.battleRight) &&
    isTeam(value.team) &&
    isCutoffs(value.cutoffs)
  );
}

function readSave(): Save | null {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null');
    return isSave(saved) ? saved : null;
  } catch {
    // Unreadable data or blocked storage: start from the defaults.
    return null;
  }
}

/** The saved choice, or null when it is missing or points at nobody. */
function toMember(saved: unknown, members: readonly TeamMember[]): BattleMember {
  if (saved === 'custom') return saved;
  return typeof saved === 'number' && members[saved] !== undefined ? saved : null;
}

function toGame(save: Save): Game {
  const generation = GENERATIONS.find((known) => known === save.generation);
  return findGame(save.game) ?? (generation ? mainGameOf(generation) : DEFAULT_GAME);
}

/** The team of the game that is loaded, and the others. One of a game that is no longer here stays put away. */
function splitTeams(save: Save, game: Game): { readonly own: readonly TeamMember[]; readonly others: TeamsByGame } {
  const others = toTeams(save.otherTeams);
  if (typeof save.game !== 'string' || save.game === game.id) return { own: save.team, others };
  const { [game.id]: own = [], ...rest } = others;
  return { own, others: { ...rest, [save.game]: save.team } };
}

export function loadSave(save: Save): void {
  const game = toGame(save);
  const { own, others } = splitTeams(save, game);
  batch(() => {
    pokemonPick.value = save.pokemon;
    battleLeft.value = save.battleLeft;
    battleRight.value = save.battleRight;
    team.value = own;
    otherTeams.value = others;
    battleMember.value = toMember(save.battleMember, own);
    pokemonMember.value = toMember(save.pokemonMember, own) ?? 'custom';
    cutoffs.value = save.cutoffs;
    chosenGame.value = game;
    includeDlc.value = save.includeDlc === true;
    suggestionGoal.value = save.suggestionGoal === 'common' ? 'common' : 'total';
    suggestExtras.value = save.suggestExtras !== false;
    suggestCaught.value = save.suggestCaught === true;
    chosenMaxLevel.value = isValidLevel(save.suggestMaxLevel) ? save.suggestMaxLevel : null;
    suggestionView.value = save.suggestionView === 'attacks' ? 'attacks' : 'teammates';
  });
}

export function loadPicks(): void {
  const save = readSave();
  if (save !== null) loadSave(save);
}

export function currentSave(): Save {
  return {
    version: SAVE_VERSION,
    pokemon: pokemonPick.value,
    battleLeft: battleLeft.value,
    battleRight: battleRight.value,
    battleMember: battleMember.value,
    pokemonMember: pokemonMember.value,
    team: team.value,
    otherTeams: otherTeams.value,
    cutoffs: cutoffs.value,
    game: chosenGame.value.id,
    includeDlc: includeDlc.value,
    suggestionGoal: suggestionGoal.value,
    suggestExtras: suggestExtras.value,
    suggestCaught: suggestCaught.value,
    suggestMaxLevel: chosenMaxLevel.value,
    suggestionView: suggestionView.value,
  };
}

/**
 * Saves on every change, and picks up changes saved by other browser tabs so that open tabs don't
 * overwrite each other. Returns a function that stops both.
 */
export function startSavingPicks(): () => void {
  function onStorage(event: StorageEvent): void {
    // Loading writes the same text back, which browsers don't report, so tabs never echo.
    if (event.key === STORAGE_KEY) loadPicks();
  }
  window.addEventListener('storage', onStorage);
  const stopSaving = effect(() => {
    const text = JSON.stringify(currentSave());
    try {
      window.localStorage.setItem(STORAGE_KEY, text);
    } catch {
      // Storage unavailable: the picks last for this page view.
    }
  });
  return () => {
    window.removeEventListener('storage', onStorage);
    stopSaving();
  };
}
