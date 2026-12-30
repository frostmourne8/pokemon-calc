import type { Pokemon } from '../shared/pokemon';
import { pokemonTypes } from '../shared/pokemon';
import type { Type } from '../shared/types';
import type { SuggestOptions } from './pokedex/teammates';
import { commonPairings, pairingsFor } from './pokedex/pokedex';
import type { SuggestionGoal } from './state/picks';

export function typeNames(types: readonly Type[], separator: string): string {
  return types.map((type) => type.label).join(separator);
}

export function pairingName(pairing: Pokemon): string {
  return typeNames(pokemonTypes(pairing), '/');
}

/** Goes before "coverage" and "type combinations". */
export function kindOf(goal: SuggestionGoal): string {
  return goal === 'common' ? 'common ' : '';
}

/** Why there are no gaps to fill. */
export function noGaps({ goal, game, maxLevel }: SuggestOptions): string {
  const total = goal === 'common' ? commonPairings(game, maxLevel).size : pairingsFor(game, maxLevel).length;
  if (total === 0) return `There are no ${kindOf(goal)}type combinations to cover by level ${maxLevel}.`;
  return `Your team already covers ${goal === 'common' ? 'every common combination' : 'everything'}.`;
}
