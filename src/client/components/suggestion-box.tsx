import type { Pokemon } from '../../shared/pokemon';
import type { Limits, Suggestion } from '../pokedex/teammates';
import { isCaught, isEvolved } from '../pokedex/teammates';
import type { SuggestionGoal } from '../state/picks';
import { pairingName } from '../suggestion-text';
import { HardToGetMarks } from './HardToGet';
import type { FamilyMember } from './PokemonFamilies';
import { SuggestionCounts } from './SuggestionCounts';

interface BoxOptions {
  /** What choosing it does and adds, for screen readers. The rest of what the box shows comes after. */
  readonly label: string;
  /** What its larger count is of. */
  readonly counts: 'unique' | 'total';
  readonly goal: SuggestionGoal;
  readonly required: Pokemon | undefined;
  readonly limits: Limits;
  readonly best: Suggestion | undefined;
}

/** How a suggested Pokémon looks, without what it does. */
export function suggestionBox(
  suggestion: Suggestion,
  { label, counts, goal, required, limits, best }: BoxOptions,
): Omit<FamilyMember, 'onChoose'> {
  const { entry, types, coversRequired, adds, available } = suggestion;
  const { level } = entry;
  const notes = [
    ...(required && !coversRequired ? [`but doesn't cover ${pairingName(required)}`] : []),
    ...(level === null ? [] : [`from level ${level}`]),
    ...(isCaught(entry, limits) ? [] : [isEvolved(entry, limits) ? "not caught, but evolves from one you've caught" : 'not caught']),
    ...entry.hardToGet.map(({ text }) => `${text.charAt(0).toLowerCase()}${text.slice(1)}`),
  ];
  return {
    id: entry.id,
    name: entry.name,
    types,
    stage: entry.stage,
    label: [label, ...notes].join(', '),
    note: <SuggestionCounts fill={suggestion} goal={goal} counts={counts} />,
    corner: level === null ? undefined : `Lv. ${level}`,
    marks: <HardToGetMarks reasons={entry.hardToGet} />,
    ...(suggestion === best ? { look: 'best' as const } : {}),
    ...(coversRequired && adds && available ? {} : { look: 'dimmed' as const }),
  };
}
