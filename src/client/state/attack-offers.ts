import { isBad, isGood, isGoodMatchup, matchupAgainst } from '../../shared/matchups';
import type { Pokemon } from '../../shared/pokemon';
import { MAX_ATTACKS } from '../../shared/pokemon';
import type { TypeName } from '../../shared/types';
import type { Pick } from './picks';
import { attackChoices, currentPick, cutoffs, extraAttacks, pairings, toggleAttack } from './picks';
import { pickToPokemon } from './pick-attacks';
import { isFull } from './moveset';
import { chooseMove } from './real-attacks';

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

/** Against each type combination, or with `others` what the team as a whole covers. */
function countMatchups(pick: Pick, others?: readonly Pokemon[]): { readonly good: number; readonly bad: number } {
  const pokemon = pickToPokemon(pick);
  if (!pokemon) return { good: 0, bad: 0 };
  if (others) {
    const open = pairings.value.filter((pairing) => !others.some((one) => isGoodMatchup(one, pairing, cutoffs.value)));
    return { good: open.filter((pairing) => isGoodMatchup(pokemon, pairing, cutoffs.value)).length, bad: 0 };
  }
  const ratios = pairings.value.map((pairing) => matchupAgainst(pokemon, pairing));
  return {
    good: ratios.filter((ratio) => isGood(ratio, cutoffs.value)).length,
    bad: ratios.filter((ratio) => isBad(ratio, cutoffs.value)).length,
  };
}

/** Without `others` it goes by the Pokémon alone; with them, by what it would add to that team. */
export function attackOffers(pick: Pick, others?: readonly Pokemon[]): AttackOffers {
  const current = currentPick(pick).pick;
  const before = countMatchups(current, others);
  const { moveset } = current;
  const extras = extraAttacks(current);
  const chosen = moveset ? current.attacks : extras;
  const full = moveset ? isFull(moveset) : extras.length >= MAX_ATTACKS;
  function offer(name: TypeName): Offer {
    if (full || chosen.includes(name)) return NOTHING;
    const after = countMatchups(
      moveset ? chooseMove(current, { type: name, name: null }) : toggleAttack(current, name),
      others,
    );
    return { good: Math.max(0, after.good - before.good), fixed: Math.max(0, before.bad - after.bad) };
  }
  const choices = attackChoices(current).filter(
    ({ name }) => moveset !== undefined || (name !== current.type1 && name !== current.type2),
  );
  return { offers: new Map(choices.map(({ name }) => [name, offer(name)])), full };
}
