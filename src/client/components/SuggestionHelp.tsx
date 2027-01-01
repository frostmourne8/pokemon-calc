import type { JSX } from 'preact';
import { isTeamFull, suggestCaught, suggestExtras, suggestionGoal, suggestionView } from '../state/picks';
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
      {forTeammates && isTeamFull.value ? (
        <>
          <p>{`Your team is full, so these take someone's place. Each number is how many more ${kind}type combinations your team would cover after the best swap: what the new one adds with ${attacks}, less what only the old one covered.`}</p>
          <p>Point at one to see the swap in the grid, and in your team what replacing each member would do. Those worth replacing are framed. Point at one beside &quot;Replaces&quot; to see that swap instead, or press it to make it.</p>
          <p>Choose one, and then who on your team makes way. That one is gone then, with its attacks and name.</p>
          {suggestCaught.value && <p>What those you&apos;ve caught can evolve into counts as caught here.</p>}
          <p>Faded ones add nothing, or don&apos;t fit the square, level or caught list you&apos;re filtering by.</p>
        </>
      ) : forTeammates ? (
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
