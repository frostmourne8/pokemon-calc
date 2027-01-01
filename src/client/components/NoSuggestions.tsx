import type { JSX } from 'preact';
import type { SuggestOptions, Suggestions } from '../pokedex/teammates';
import { caughtHere } from '../state/caught';
import { suggestCaught, suggestExtras } from '../state/picks';
import { kindOf, noGaps, pairingName } from '../suggestion-text';

interface NoSuggestionsProps {
  readonly options: SuggestOptions;
  readonly found: Pick<Suggestions<unknown>, 'gapCount' | 'canCover'>;
  /** Whether they would have to do more than someone on the team. */
  readonly replacing?: boolean;
}

/** Why there is nobody to suggest. */
export function NoSuggestions({ options, found, replacing = false }: NoSuggestionsProps): JSX.Element {
  const { game, goal, maxLevel, required } = options;
  const caught = suggestCaught.value ? caughtHere.value : null;
  if (caught?.size === 0) {
    return (
      <p>
        {`You haven't checked off any Pokémon in ${game.name}. Do that on the `}
        <a href="/caught">Caught</a> tab.
      </p>
    );
  }
  if (found.gapCount === 0) return <p>{noGaps(options)}</p>;
  const byLevel = maxLevel === null ? '' : ` ${caught ? 'and' : 'you'} can have by level ${maxLevel}`;
  const nobody = `No Pokémon${caught ? ` you've caught${replacing ? ', evolved or not,' : ''}` : ''}${byLevel}`;
  const limit = suggestExtras.value ? 'at this cutoff' : 'without extra attacks';
  const adds = `adds any ${kindOf(goal)}coverage${replacing ? ' in place of anyone' : ''}`;
  if (!required) return <p>{`${nobody} ${adds} ${limit}.`}</p>;
  return (
    <p>
      {found.canCover
        ? `${nobody} that covers ${pairingName(required)} ${adds}.`
        : `${nobody} covers ${pairingName(required)} ${limit}.`}
    </p>
  );
}
