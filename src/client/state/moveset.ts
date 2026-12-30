import { MAX_ATTACKS } from '../../shared/pokemon';
import type { TypeName } from '../../shared/types';

/** One of up to four attacks. */
export type Move = CountedMove | UncountedMove;

/** One whose damage goes by its type. */
export interface CountedMove {
  readonly type: TypeName;
  /** Null when only the type was chosen, such as for a suggestion; any attack of the type will do. */
  readonly name: string | null;
  /** It was there to start with, rather than chosen, so it makes way for one that is. */
  readonly filled?: true;
  readonly uncounted?: never;
}

/** One that takes a slot but has no part in matchups: it does no damage, or the same whatever the types. */
export interface UncountedMove {
  /** Null for the few with none. */
  readonly type: TypeName | null;
  readonly name: string;
  /** As for one that counts. */
  readonly filled?: true;
  readonly uncounted: true;
}

export type Moveset = readonly Move[];

/** The types that count, each once. */
export function moveTypes(moveset: Moveset): readonly TypeName[] {
  return [...new Set(moveset.flatMap((move) => (move.uncounted ? [] : [move.type])))];
}

/** The last attack whose type is there twice, so that the matchups don't need it; -1 for none. */
function spareMove(moveset: Moveset): number {
  return moveset.findLastIndex(
    (move, index) =>
      !move.uncounted && moveset.some((one, i) => i !== index && !one.uncounted && one.type === move.type),
  );
}

/**
 * Adds an attack. When there are four it takes the place of one of its type, or else of one whose type is
 * there twice, since then nothing is lost. Null when neither is there.
 */
export function addMove(moveset: Moveset, move: Move): Moveset | null {
  if (moveset.length < MAX_ATTACKS) return [...moveset, move];
  const sameType = move.uncounted
    ? -1
    : moveset.findLastIndex(({ type, uncounted }) => !uncounted && type === move.type);
  const place = sameType === -1 ? spareMove(moveset) : sameType;
  return place === -1 ? null : moveset.with(place, move);
}

/** Adds an attack that was chosen, for which one that was only filled in makes way if need be. */
export function addChosen(moveset: Moveset, move: Move): Moveset | null {
  const added = addMove(moveset, move);
  if (added) return added;
  const place = moveset.findLastIndex(({ filled }) => filled);
  return place === -1 ? null : moveset.with(place, move);
}

/** Whether there is only room for other attacks of the types it has. */
export function isFull(moveset: Moveset): boolean {
  return moveset.length >= MAX_ATTACKS && spareMove(moveset) === -1 && !moveset.some(({ filled }) => filled);
}
