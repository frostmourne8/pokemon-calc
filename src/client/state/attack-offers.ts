import { isBad, isGoodMatchup, matchupAgainst } from '../../shared/matchups';
import type { Pokemon } from '../../shared/pokemon';
import { MAX_ATTACKS } from '../../shared/pokemon';
import type { TypeName } from '../../shared/types';
import type { Pick } from './picks';
import { attackChoices, currentPick, cutoffs, extraAttacks, pairings, toggleAttack } from './picks';
import { pickToPokemon } from './pick-attacks';
import { isFull } from './moveset';
import type { Move } from './moveset';
import { canChoose, chooseMove } from './real-attacks';

/** What an attack would change, in type combinations. */
export interface Offer {
  /** How many more it would be good against. */
  readonly good: number;
  /** How many fewer it would be bad against. */
  readonly fixed: number;
}

export interface AttackOffers {
  /**
   * For each attack type it can have, or for a made-up Pokémon only those besides its own, which count
   * already. An own type of that can make way, which the numbers allow for. Nothing for those chosen already.
   */
  readonly offers: ReadonlyMap<TypeName, Offer>;
  /** The same for one attack, which can be too weak to change anything. */
  readonly offerFor: (type: TypeName, name: string) => Offer;
  /** No more types can be added. */
  readonly full: boolean;
}

export const NOTHING: Offer = { good: 0, fixed: 0 };

export function helps({ good, fixed }: Offer): boolean {
  return good > 0 || fixed > 0;
}

/** The name of an attack or type, with what it would do, for screen readers. */
export function offerLabel(name: string, { good, fixed }: Offer): string {
  return [
    name,
    ...(good > 0 ? [`adds ${good} good`] : []),
    ...(fixed > 0 ? [`fixes ${fixed} bad`] : []),
  ].join(', ');
}

interface MatchupCounts {
  readonly good: number;
  readonly bad: number;
}

/** Against each of these. Bad ones only matter for a Pokémon alone. */
function countMatchups(pick: Pick, open: readonly Pokemon[], alone: boolean): MatchupCounts {
  const pokemon = pickToPokemon(pick);
  if (!pokemon) return { good: 0, bad: 0 };
  return {
    good: open.filter((pairing) => isGoodMatchup(pokemon, pairing, cutoffs.value)).length,
    bad: alone ? open.filter((pairing) => isBad(matchupAgainst(pokemon, pairing), cutoffs.value)).length : 0,
  };
}

/** Without `others` it goes by the Pokémon alone; with them, by what it would add to that team. */
export function attackOffers(pick: Pick, others?: readonly Pokemon[]): AttackOffers {
  const current = currentPick(pick).pick;
  const alone = others === undefined;
  const open = alone
    ? pairings.value
    : pairings.value.filter((pairing) => !others.some((one) => isGoodMatchup(one, pairing, cutoffs.value)));
  const before = countMatchups(current, open, alone);
  const { moveset } = current;
  const extras = extraAttacks(current);
  const chosen = moveset ? current.attacks : extras;
  const full = moveset ? isFull(moveset) : extras.length >= MAX_ATTACKS;
  function compare(next: Pick): Offer {
    const after = countMatchups(next, open, alone);
    return { good: Math.max(0, after.good - before.good), fixed: Math.max(0, before.bad - after.bad) };
  }
  function offer(name: TypeName): Offer {
    if (full || chosen.includes(name)) return NOTHING;
    return compare(moveset ? chooseMove(current, { type: name, name: null }) : toggleAttack(current, name));
  }
  /** One of a type that it has can still be stronger. */
  function offerFor(type: TypeName, name: string): Offer {
    const move: Move = { type, name };
    if (moveset?.some((one) => one.name === name) || !canChoose(current, move)) return NOTHING;
    return compare(chooseMove(current, move));
  }
  const choices = attackChoices(current).filter(
    ({ name }) => moveset !== undefined || (name !== current.type1 && name !== current.type2),
  );
  return { offers: new Map(choices.map(({ name }) => [name, offer(name)])), offerFor, full };
}
