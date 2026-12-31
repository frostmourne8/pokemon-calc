import type { AttackStrengths, KnownAttack } from '../../shared/pokemon';
import { MAX_ATTACKS } from '../../shared/pokemon';
import type { TypeName } from '../../shared/types';
import type { Attack, AttackDetails, Learned } from '../pokedex/attacks';
import { isMachine } from '../pokedex/attacks';
import { averageHits } from '../pokedex/hits';
import { faintsUser, takesTwoTurns } from '../pokedex/move-costs';
import { isUntyped } from '../pokedex/untyped-moves';
import type { CountedMove, Move } from './moveset';
import { addChosen } from './moveset';
import type { Pick } from './picks';
import { attackChoices, chosenMaxLevel, currentPick, includeDlc, pickByTypes, withMoveset } from './picks';

/** Whether type matchups apply to its damage. */
export function countsByType({ kind, type, name }: Attack): boolean {
  return type !== null && kind !== 'status' && !isUntyped(name);
}

/** An attack as one to choose. */
export function toMove(attack: Attack): Move {
  const { type, name } = attack;
  return type !== null && countsByType(attack) ? { type, name } : { type, name, uncounted: true };
}

/** An attack that waits for the end of the story, or for DLC you don't have. */
function isLate(note: string | null): boolean {
  return note === 'after the story' || (note === 'DLC' && !includeDlc.value);
}

/** Whether it is learned by leveling up further than the max level. */
export function isBeyond(level: number | null): boolean {
  return level !== null && chosenMaxLevel.value !== null && level > chosenMaxLevel.value;
}

/** Which attacks a Pokémon can have besides those it learns by leveling up, by their `how`. */
export type Taught = (how: string) => boolean;

/** Those with a TM, but none while there is a max level: nobody knows by when it can be had. */
const byDefault: Taught = (how) => chosenMaxLevel.value === null && isMachine(how);

/** Finds the attacks that are there to start with. Those it learns after the max level aren't, even if taught. */
function readiness({ sections }: AttackDetails, taught: Taught): (learned: Learned) => boolean {
  const beyond = new Set(
    sections.flatMap(({ attacks }) => attacks.filter(({ level }) => isBeyond(level)).map(({ attack }) => attack.name)),
  );
  return ({ attack, how, level, note }) =>
    level === null ? taught(how) && !isLate(note) && !beyond.has(attack.name) : !isBeyond(level);
}

interface Usable {
  readonly type: TypeName;
  readonly name: string;
  /** See `strengthOf`. */
  readonly strength: number;
  /** See `knownStrength`. */
  readonly known: number | null;
  /** Whether it can be there to start with. */
  readonly ready: boolean;
  readonly beyond: boolean;
}

/** Its power for each turn it takes, with all of its hits, and the stat that it goes by. */
export function strengthOf({ name, kind, power, about }: Attack, { stats }: AttackDetails): number {
  const labels = kind === 'physical' ? ['Attack'] : ['Sp. Atk', 'Special'];
  const stat = stats.find(({ label }) => labels.includes(label))?.value ?? 1;
  return (((power ?? 0) * averageHits(about)) / (takesTwoTurns(name) ? 2 : 1)) * stat;
}

/** To compare it with others. Null when its power varies; fainting for it is worth as little as can be. */
export function knownStrength(attack: Attack, details: AttackDetails): number | null {
  if (attack.power === null) return null;
  return faintsUser(attack.name) ? 0 : strengthOf(attack, details);
}

interface Compared extends Omit<KnownAttack, 'strength'> {
  readonly type: TypeName;
  readonly strength: number | null;
}

/** The strongest of each type, without the types where that isn't known. */
function strongestByType(attacks: readonly Compared[]): AttackStrengths {
  const strengths: Partial<Record<TypeName, KnownAttack>> = {};
  const unknown = new Set(attacks.filter(({ strength }) => strength === null).map(({ type }) => type));
  for (const { type, name, strength } of attacks) {
    if (strength === null || unknown.has(type)) continue;
    if (strength > (strengths[type]?.strength ?? -1)) strengths[type] = { name, strength };
  }
  return strengths;
}

/** How strong the attacks are that it has. */
export function strengthsOf({ moveset = [] }: Pick, details: AttackDetails): AttackStrengths {
  const known = new Map(details.sections.flatMap(({ attacks }) => attacks.map(({ attack }) => [attack.name, attack])));
  return strongestByType(
    moveset.flatMap(({ type, name, uncounted }): readonly Compared[] => {
      if (uncounted) return [];
      const attack = name === null ? undefined : known.get(name);
      return [{ type, name: name ?? '', strength: attack ? knownStrength(attack, details) : null }];
    }),
  );
}

/** Each way to have an attack that counts, soonest first. */
function usableAttacks(pick: Pick, details: AttackDetails, taught: Taught = byDefault): readonly Usable[] {
  const { sections } = details;
  const isReady = readiness(details, taught);
  const choices = new Set(attackChoices(pick).map(({ name }) => name));
  return sections.flatMap(({ attacks }) =>
    attacks.flatMap((learned) => {
      const { attack } = learned;
      const { type, name } = attack;
      if (type === null || !choices.has(type) || !countsByType(attack)) return [];
      const strength = strengthOf(attack, details);
      // Below all others, even those whose power varies, but still in order.
      return [
        {
          type,
          name,
          strength: faintsUser(name) ? strength - Number.MAX_SAFE_INTEGER : strength,
          known: knownStrength(attack, details),
          ready: isReady(learned),
          beyond: isBeyond(learned.level),
        },
      ];
    }),
  );
}

/** Without the attacks that it learns after the max level, even if it can be taught them: nobody knows when. */
function withinReach(usable: readonly Usable[]): readonly Usable[] {
  const beyond = new Set(usable.filter((move) => move.beyond).map(({ name }) => name));
  return usable.filter((move) => move.ready || !beyond.has(move.name));
}

/**
 * A real Pokémon with real attacks: the ones chosen for it, or by default the strongest it can have of each of
 * its own types, then of other types in the order that it learns them, and then status moves. An attack it
 * learns after the max level is never given, so a chosen type with no other goes without a name.
 */
export function realAttacks(pick: Pick, details: AttackDetails, taught: Taught = byDefault): Pick {
  const { pick: current, problem } = currentPick(pick);
  if (problem !== null) return pick;
  const usable = usableAttacks(current, details, taught);
  const ready = usable.filter((move) => move.ready);
  /** With those that may take a TM or an egg, for want of anything sooner. */
  const possible = withinReach(usable);
  const names = new Set(usable.map(({ name }) => name));
  const taken = new Set(current.moveset?.map(({ name }) => name));

  function strongest(type: TypeName, from: readonly Usable[]): string | null {
    const free = from.filter((move) => move.type === type && !taken.has(move.name));
    // The first of equals, which it has soonest.
    return free.toSorted((a, b) => b.strength - a.strength)[0]?.name ?? null;
  }
  function take(type: TypeName): CountedMove {
    const name = strongest(type, ready) ?? strongest(type, possible);
    if (name !== null) taken.add(name);
    return { type, name };
  }

  if (current.moveset) {
    const learned = new Set(details.sections.flatMap(({ attacks }) => attacks.map(({ attack }) => attack.name)));
    return withMoveset(
      pick,
      current.moveset.flatMap((move): readonly Move[] => {
        if (move.uncounted) return learned.has(move.name) ? [move] : [];
        return [move.name !== null && names.has(move.name) ? move : take(move.type)];
      }),
    );
  }
  const own = [current.type1, current.type2].filter((type) => type !== null);
  const used = pickByTypes(current)?.attacks.map(({ name }) => name) ?? [];
  const inOrder = [...used.filter((type) => own.includes(type)), ...used.filter((type) => !own.includes(type))];
  const { attacks: chosen } = current;
  const found = new Set(ready.map(({ type }) => type));
  const wanted = inOrder.filter(
    (type) => found.has(type) || (chosen.includes(type) && strongest(type, possible) !== null),
  );
  const attacks = [...new Set([...wanted, ...found])]
    .slice(0, MAX_ATTACKS)
    .map((type): Move => (chosen.includes(type) ? take(type) : { ...take(type), filled: true }));
  const isReady = readiness(details, taught);
  const others = new Map(
    details.sections
      .flatMap((section) => section.attacks)
      .filter((learned) => !countsByType(learned.attack) && isReady(learned))
      .map(({ attack }) => [attack.name, { ...toMove(attack), filled: true } as const]),
  );
  return withMoveset(pick, [...attacks, ...others.values()].slice(0, MAX_ATTACKS));
}

/** The types of the attacks that it can have to start with, in the order that it learns them. */
export function typesAtStart(pick: Pick, details: AttackDetails, taught: Taught): readonly TypeName[] {
  return [...new Set(usableAttacks(pick, details, taught).flatMap(({ type, ready }) => (ready ? [type] : [])))];
}

/** How strong the attacks are that it would have of each type: the strongest it can have to start with. */
export function strengthsAtStart(pick: Pick, details: AttackDetails, taught: Taught): AttackStrengths {
  const best = new Map<TypeName, Usable>();
  for (const move of usableAttacks(pick, details, taught)) {
    if (move.ready && move.strength > (best.get(move.type)?.strength ?? -Infinity)) best.set(move.type, move);
  }
  return strongestByType([...best.values()].map(({ type, name, known }) => ({ type, name, strength: known })));
}

/** The first way that it can learn an attack, such as `Lv. 20`; null for none. */
export function wayToLearn(name: string, details: AttackDetails, taught: Taught): string | null {
  const isReady = readiness(details, taught);
  const ways = details.sections.flatMap(({ attacks }) => attacks.filter(({ attack }) => attack.name === name));
  return ways.find(isReady)?.how ?? null;
}

/** Whether it has the attack, or there is a place for it. */
export function canChoose({ moveset = [] }: Pick, move: Move): boolean {
  return moveset.some(({ name }) => name === move.name) || addChosen(moveset, move) !== null;
}

/** Adds an attack, or takes it out if it is there. Nothing changes when there is no room. */
export function chooseMove(pick: Pick, move: Move): Pick {
  const moveset = pick.moveset ?? [];
  const place = moveset.findIndex(({ name }) => name === move.name);
  if (move.name !== null && place !== -1) return removeMove(pick, place);
  const next = addChosen(moveset, move);
  return next ? withMoveset(pick, next) : pick;
}

export function removeMove(pick: Pick, place: number): Pick {
  return withMoveset(pick, (pick.moveset ?? []).toSpliced(place, 1));
}

/** Whether both have the same attacks, in any order. */
export function sameMoves(a: Pick, b: Pick): boolean {
  const [these, those] = [a, b].map(({ moveset = [] }) =>
    moveset
      .map(({ type, name }) => `${type} ${name ?? ''}`)
      .toSorted()
      .join(),
  );
  return these === those;
}
