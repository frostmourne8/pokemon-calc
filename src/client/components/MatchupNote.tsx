import type { JSX } from 'preact';

/** What a pale green square means, for the help of a grid. */
export function WeakNote({ kind }: { readonly kind: 'good' | 'covered' }): JSX.Element {
  return (
    <p>
      {`Pale green is weakly ${kind}: the only attack with the right type is a weak one. An attack is weak, marked with one bar of three, if the Pokémon's other attacks do at least 25% more damage everywhere that it is super effective.`}
    </p>
  );
}

/** What the numbers that the cutoffs are compared with mean, for the help of a grid. */
export function MatchupNote(): JSX.Element {
  return (
    <p>
      Each matchup compares the damage you deal with the damage you take. At 2× you hit twice as hard
      as you get hit.
    </p>
  );
}
