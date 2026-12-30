import type { JSX } from 'preact';
import { suggestExtras, suggestionGoal, suggestionView } from '../state/picks';
import { kindOf } from '../suggestion-text';
import { Help } from './Help';

/** What the numbers mean and how to use the list, for whoever wants to know. */
export function SuggestionHelp(): JSX.Element {
  const kind = kindOf(suggestionGoal.value);
  const forTeammates = suggestionView.value === 'teammates';
  const attacks = suggestExtras.value
    ? 'the best attacks it can learn by leveling up or be taught'
    : 'the best attacks it learns by leveling up';
  return (
    <Help about="suggestions">
      {forTeammates ? (
        <>
          <p>{`Each number is how many more ${kind}type combinations a Pokémon would cover with ${attacks}. Choose one to add it to your team with those.`}</p>
          <p>Faded ones add nothing, or don't fit the square, level or caught list you're filtering by.</p>
        </>
      ) : (
        <p>{`Each number is how many more ${kind}type combinations your team would cover. Attacks you chose stay, and none are here that it only learns after the max level. Choose one to teach it.`}</p>
      )}
      <p>
        Extra attacks are those a Pokémon has to be taught, with a TM, TR or HM or by a tutor. They count at any max
        level, since it isn't known when you can get them.
      </p>
      <p>Choose a square in the grid or an uncovered common to see only what covers it.</p>
    </Help>
  );
}
