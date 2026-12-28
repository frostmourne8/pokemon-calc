import type { Pokemon } from '../shared/pokemon';
import { pokemonTypes } from '../shared/pokemon';
import type { Type } from '../shared/types';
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

export function alreadyCovered(goal: SuggestionGoal): string {
  return `Your team already covers ${goal === 'common' ? 'every common combination' : 'everything'}.`;
}
