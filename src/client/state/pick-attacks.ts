import type { ReadonlySignal } from '@preact/signals';
import { computed } from '@preact/signals';
import { withStrengths } from '../../shared/matchups';
import type { AttackStrengths, Pokemon } from '../../shared/pokemon';
import type { TypeName } from '../../shared/types';
import type { AttackDetails, GameAttacks } from '../pokedex/attacks';
import { attackDetails, isTaught, loadedAttacks } from '../pokedex/attacks';
import type { DexEntry } from '../pokedex/pokedex';
import type { AttackSource } from '../pokedex/teammates';
import type { Move } from './moveset';
import type { Pick } from './picks';
import { chosenMaxLevel, game, includeDlc, pairings, pickByTypes, pickPokemon, withAttackTypes, withMoveset } from './picks';
import type { Taught } from './real-attacks';
import { realAttacks, strengthsAtStart, strengthsOf, typesAtStart, wayToLearn } from './real-attacks';

/** The attacks of the chosen game; null until a page has loaded them. */
export const gameAttacks: ReadonlySignal<GameAttacks | null> = computed(
  () => loadedAttacks.value.get(game.value.id) ?? null,
);

function detailsOf({ species }: Pick): AttackDetails | null {
  return gameAttacks.value && species !== undefined ? attackDetails(gameAttacks.value, species) : null;
}

/** With the attacks that a real Pokémon has, by default if none were chosen. Any other pick stays as it is. */
export function withRealAttacks<Kind extends Pick>(pick: Kind): Kind {
  const details = detailsOf(pick);
  return details ? { ...pick, ...realAttacks(pick, details) } : pick;
}

/** What the pick is in the chosen game with the attacks that it has; null when it has no type or isn't in it. */
export function pickToPokemon(pick: Pick): Pokemon | null {
  const details = detailsOf(pick);
  const real = withRealAttacks(pick);
  const pokemon = pickByTypes(real);
  return pokemon && details ? withStrengths(pokemon, strengthsOf(real, details), pairings.value) : pokemon;
}

/** With extras, all that it can be taught counts as well as what it learns by leveling up. */
function taughtWith(useExtras: boolean): Taught {
  return (how) => useExtras && isTaught(how);
}

/** The attack types that a real Pokémon can learn by the max level; null for any other, or while that isn't known. */
export function typesToLearn(pick: Pick, useExtras: boolean): readonly TypeName[] | null {
  const details = detailsOf(pick);
  return details && typesAtStart(pick, details, taughtWith(useExtras));
}

/** How strong an attack it can learn of each of those types; null under the same conditions. */
export function strengthsToLearn(pick: Pick, useExtras: boolean): AttackStrengths | null {
  const details = detailsOf(pick);
  return details && strengthsAtStart(pick, details, taughtWith(useExtras));
}

/** A real Pokémon with attacks of these types: those it has, and for the rest the strongest that it can learn. */
export function withLearned(pick: Pick, types: readonly TypeName[], useExtras: boolean): Pick {
  const next = withAttackTypes(withRealAttacks(pick), types);
  const details = detailsOf(pick);
  return details ? realAttacks(next, details, taughtWith(useExtras)) : next;
}

/** How a Pokémon learns an attack, such as `Lv. 20` or `TM08`; null if it can't, or that isn't known. */
export function howToLearn(pick: Pick, name: string, useExtras: boolean): string | null {
  const details = detailsOf(pick);
  return details && wayToLearn(name, details, taughtWith(useExtras));
}

/** Whether attacks of the same types count for both, in any order. */
export function sameAttacks(a: Pick, b: Pick): boolean {
  const [used, others] = [a, b].map((pick) =>
    (pickToPokemon(pick)?.attacks.map(({ name }) => name) ?? pick.attacks)
      .toSorted()
      .join(),
  );
  return used === others;
}

/** What is kept of a suggested Pokémon while nothing that it depends on changes. */
interface Known {
  readonly types: Map<number, readonly TypeName[]>;
  readonly strengths: Map<number, AttackStrengths | null>;
  readonly picks: Map<string, Pick>;
}

/** Filled as they are asked for, and new when anything that they depend on changes. */
const known = computed(() => {
  const none = (): Known => ({ types: new Map(), strengths: new Map(), picks: new Map() });
  return {
    leveled: none(),
    all: none(),
    dependsOn: [gameAttacks.value, game.value, chosenMaxLevel.value, includeDlc.value],
  };
});

/**
 * What suggested Pokémon attack with, going by the max level: what they learn by leveling up, and with extras
 * also what they can be taught. That can be at any level, since nobody knows when a TM or tutor can be had.
 */
export function suggestedAttacks(useExtras: boolean): AttackSource {
  const { types, strengths, picks } = known.value[useExtras ? 'all' : 'leveled'];
  const taught = taughtWith(useExtras);

  function findTypes(entry: DexEntry): readonly TypeName[] {
    const pick = pickPokemon(entry);
    const details = detailsOf(pick);
    // Until its attacks are known, it goes by its own types.
    return details ? typesAtStart(pick, details, taught) : entry.types.filter((type) => entry.learnable.includes(type));
  }
  function build(entry: DexEntry, attacks: readonly TypeName[]): Pick {
    const chosen = { ...pickPokemon(entry), attacks };
    const details = detailsOf(chosen);
    const pick = details ? realAttacks(chosen, details, taught) : chosen;
    // You didn't choose them, so they can make way for those that you do.
    return pick.moveset ? withMoveset(pick, pick.moveset.map((move): Move => ({ ...move, filled: true }))) : pick;
  }
  return {
    typesFor: (entry) => {
      const found = types.get(entry.id) ?? findTypes(entry);
      types.set(entry.id, found);
      return found;
    },
    strengthsFor: (entry) => {
      const found = strengths.get(entry.id);
      if (found !== undefined) return found;
      const worked = strengthsToLearn(pickPokemon(entry), useExtras);
      strengths.set(entry.id, worked);
      return worked;
    },
    toPick: (entry, attacks) => {
      const key = `${entry.id} ${attacks.join()}`;
      const found = picks.get(key) ?? build(entry, attacks);
      picks.set(key, found);
      return found;
    },
  };
}
