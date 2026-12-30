import type { ReadonlySignal, Signal } from '@preact/signals';
import { computed, effect, signal } from '@preact/signals';
import { parseJson } from './json';
import { chosenGame } from './picks';
import { isRecord } from './storage';

/** The numbers of the Pokémon caught, by the id of the game. */
export type CaughtByGame = Readonly<Record<string, readonly number[]>>;

/** Kept apart from the picks, so that trouble with one doesn't lose the other. */
export const CAUGHT_KEY = 'pokemon-calc.caught';
/** Of files from when the lists were exported apart from the rest. */
const FILE_FORMAT = 'pokemon-calc-caught';
/** Raise this when the shape changes, in the browser or in files; older ones are then ignored. */
const VERSION = 1;

export const caught: Signal<CaughtByGame> = signal<CaughtByGame>({});
/** Those caught in the chosen game. Some may only be in its DLC. */
export const caughtHere: ReadonlySignal<ReadonlySet<number>> = computed(
  () => new Set(caught.value[chosenGame.value.id]),
);

export function toggleCaught(id: number): void {
  const ids = [...caughtHere.value];
  const next = caughtHere.value.has(id) ? ids.filter((other) => other !== id) : [...ids, id];
  caught.value = { ...caught.value, [chosenGame.value.id]: next };
}

/** How many are caught, over all games. */
export function countCaught(lists: CaughtByGame): number {
  return Object.values(lists).reduce((sum, ids) => sum + ids.length, 0);
}

export function isCaughtByGame(value: unknown): value is CaughtByGame {
  return (
    isRecord(value) &&
    !Array.isArray(value) &&
    Object.values(value).every((ids) => Array.isArray(ids) && ids.every(Number.isInteger))
  );
}

/** The lists in an exported file, or null when it isn't one. */
export function parseCaughtFile(text: string): CaughtByGame | null {
  const file = parseJson(text);
  if (!isRecord(file) || file.format !== FILE_FORMAT || file.version !== VERSION) return null;
  return isCaughtByGame(file.caught) && countCaught(file.caught) > 0 ? file.caught : null;
}

export function loadCaught(): void {
  try {
    const saved = parseJson(window.localStorage.getItem(CAUGHT_KEY) ?? '');
    if (isRecord(saved) && saved.version === VERSION && isCaughtByGame(saved.caught)) {
      caught.value = saved.caught;
    }
  } catch {
    // Blocked storage: start with nothing caught.
  }
}

/** Saves on every change and follows other browser tabs, like `startSavingPicks`. */
export function startSavingCaught(): () => void {
  function onStorage(event: StorageEvent): void {
    if (event.key === CAUGHT_KEY) loadCaught();
  }
  window.addEventListener('storage', onStorage);
  const stopSaving = effect(() => {
    const text = JSON.stringify({ version: VERSION, caught: caught.value });
    try {
      window.localStorage.setItem(CAUGHT_KEY, text);
    } catch {
      // Storage unavailable: the lists last for this page view.
    }
  });
  return () => {
    window.removeEventListener('storage', onStorage);
    stopSaving();
  };
}
