import type { JSX } from 'preact';

/** What the numbers that the cutoffs are compared with mean, for the help of a grid. */
export function MatchupNote(): JSX.Element {
  return (
    <p>
      Each matchup compares the damage you deal with the damage you take. At 2× you hit twice as hard
      as you get hit.
    </p>
  );
}
