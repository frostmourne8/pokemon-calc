import { batch, effect } from '@preact/signals';
import type { Game } from '../../shared/games';
import { DEFAULT_GAME, findGame, mainGameOf } from '../../shared/games';
import type { Cutoffs } from '../../shared/matchups';
import { MAX_ATTACKS } from '../../shared/pokemon';
import { GENERATIONS, isTypeName } from '../../shared/types';
import type { AttackLookup, BattleMember, Pick, TeamMember } from './picks';
import {
  attackLookup,
  battleLeft,
  battleMember,
  battleRight,
  cutoffs,
  EMPTY_PICK,
  chosenGame,
  includeDlc,
  isValidCutoff,
  MAX_NAME_LENGTH,
  MAX_TEAM,
  opponentPick,
  pokemonMember,
  pokemonPick,
  pokemonView,
  suggestExtras,
  suggestionGoal,
  suggestionView,
  team,
} from './picks';

export const STORAGE_KEY = 'pokemon-calc.picks';

/** Raise this when the saved shape changes; older saves are then ignored. */
const SAVE_VERSION = 1;

interface Save {
  readonly version: typeof SAVE_VERSION;
  readonly pokemon: Pick;
  /** Missing from saves made before the Pokémon tab had an opponent view, like `pokemonView`. */
  readonly opponent?: unknown;
  readonly pokemonView?: unknown;
  readonly attackLookup: AttackLookup;
  readonly battleLeft: Pick;
  readonly battleRight: Pick;
  /** Missing from saves made before battles knew about the team. */
  readonly battleMember?: unknown;
  /** Missing from saves made before the Pokémon tab knew about the team. */
  readonly pokemonMember?: unknown;
  readonly team: readonly TeamMember[];
  readonly cutoffs: Cutoffs;
  /** Missing from saves made before there was a choice of games. */
  readonly game?: unknown;
  readonly includeDlc?: unknown;
  /** Only in saves made when the choice was between whole generations. */
  readonly generation?: unknown;
  readonly suggestionGoal?: unknown;
  readonly suggestExtras?: unknown;
  readonly suggestionView?: unknown;
}

export function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null;
}

function isPick(value: unknown): value is Pick {
  if (!isRecord(value)) return false;
  const { type1, type2, attacks, species } = value;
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
    new Set(attacks).size === attacks.length
  );
}

export function isTeamMember(value: unknown): value is TeamMember {
  if (!isPick(value)) return false;
  const name: unknown = 'name' in value ? value.name : undefined;
  return name === undefined || (typeof name === 'string' && name.length <= MAX_NAME_LENGTH);
}

function isAttackLookup(value: unknown): value is AttackLookup {
  return (
    isRecord(value) &&
    (value.attack === null || isTypeName(value.attack)) &&
    typeof value.countEnemy === 'boolean'
  );
}

function isCutoffs(value: unknown): value is Cutoffs {
  return isRecord(value) && isValidCutoff(value.upper) && isValidCutoff(value.lower);
}

function isSave(value: unknown): value is Save {
  return (
    isRecord(value) &&
    value.version === SAVE_VERSION &&
    isPick(value.pokemon) &&
    isAttackLookup(value.attackLookup) &&
    isPick(value.battleLeft) &&
    isPick(value.battleRight) &&
    Array.isArray(value.team) &&
    value.team.length <= MAX_TEAM &&
    value.team.every(isTeamMember) &&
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

export function loadPicks(): void {
  const save = readSave();
  if (save === null) return;
  batch(() => {
    pokemonPick.value = save.pokemon;
    opponentPick.value = isPick(save.opponent) ? save.opponent : EMPTY_PICK;
    pokemonView.value = save.pokemonView === 'opponent' ? 'opponent' : 'own';
    attackLookup.value = save.attackLookup;
    battleLeft.value = save.battleLeft;
    battleRight.value = save.battleRight;
    team.value = save.team;
    battleMember.value = toMember(save.battleMember, save.team);
    pokemonMember.value = toMember(save.pokemonMember, save.team) ?? 'custom';
    cutoffs.value = save.cutoffs;
    chosenGame.value = toGame(save);
    includeDlc.value = save.includeDlc === true;
    suggestionGoal.value = save.suggestionGoal === 'common' ? 'common' : 'total';
    suggestExtras.value = save.suggestExtras !== false;
    suggestionView.value = save.suggestionView === 'attacks' ? 'attacks' : 'teammates';
  });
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
    const save: Save = {
      version: SAVE_VERSION,
      pokemon: pokemonPick.value,
      opponent: opponentPick.value,
      pokemonView: pokemonView.value,
      attackLookup: attackLookup.value,
      battleLeft: battleLeft.value,
      battleRight: battleRight.value,
      battleMember: battleMember.value,
      pokemonMember: pokemonMember.value,
      team: team.value,
      cutoffs: cutoffs.value,
      game: chosenGame.value.id,
      includeDlc: includeDlc.value,
      suggestionGoal: suggestionGoal.value,
      suggestExtras: suggestExtras.value,
      suggestionView: suggestionView.value,
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {
      // Storage unavailable: the picks last for this page view.
    }
  });
  return () => {
    window.removeEventListener('storage', onStorage);
    stopSaving();
  };
}
