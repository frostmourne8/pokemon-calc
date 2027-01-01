import { useSignal } from '@preact/signals';
import type { JSX } from 'preact';
import { useEffect, useMemo } from 'preact/hooks';
import { gameWithoutIt } from '../../shared/games';
import { pokemonTypes } from '../../shared/pokemon';
import type { Replacement, ReplacementLine, SuggestOptions } from '../pokedex/teammates';
import { suggestReplacements } from '../pokedex/teammates';
import { pokedexFor } from '../pokedex/pokedex';
import { caughtHere } from '../state/caught';
import { evolvedFromCaught } from '../state/evolve';
import type { SwapOffer } from '../state/picks';
import {
  chosenOffer,
  dropOffers,
  givenName,
  makeSwap,
  pointAt,
  suggestCaught,
  suggestExtras,
  swapNote,
  team,
} from '../state/picks';
import { gameAttacks, pickToPokemon, suggestedAttacks } from '../state/pick-attacks';
import { pairingName } from '../suggestion-text';
import { ListHeading } from './ListHeading';
import { NoSuggestions } from './NoSuggestions';
import type { Family, FamilyMember } from './PokemonFamilies';
import { PokemonFamilies } from './PokemonFamilies';
import { suggestionBox } from './suggestion-box';
import { signed } from './SuggestionCounts';
import type { Leaver } from './SuggestionDetails';
import { SwapDetails } from './SuggestionDetails';

/** How many to name of those it could replace. Pointing at it shows all of them in the team. */
const MAX_LEAVERS = 3;

/** Evolution lines that someone on the team is from. Edit is where a member evolves. */
function familiesOnTeam({ game }: SuggestOptions): ReadonlySet<number> {
  const species = new Set(team.value.map((member) => member.species));
  return new Set(pokedexFor(game).flatMap(({ id, family }) => (species.has(id) ? [family] : [])));
}

interface Asked {
  readonly offer: SwapOffer;
  /** The place in the team that it would take. */
  readonly place: number;
  /** The list that it was pressed in. In any other it is off again. */
  readonly list: string;
}

interface SuggestedReplacementsProps {
  readonly options: SuggestOptions;
  /** Changes when the members in `options` do. */
  readonly teamKey: string;
}

/** For a full team: who would make it cover more in someone's place. Who makes way is chosen in the team. */
export function SuggestedReplacements({ options, teamKey }: SuggestedReplacementsProps): JSX.Element {
  const { cutoffs, game, goal, maxLevel, required } = options;
  const useExtras = suggestExtras.value;
  const caught = suggestCaught.value ? caughtHere.value : null;
  const evolved = evolvedFromCaught.value;
  const limits = { caught, evolved, maxLevel };
  const attacks = gameAttacks.value;
  const source = suggestedAttacks(useExtras);
  const families = familiesOnTeam(options);
  const familyKey = [...families].join();
  const found = useMemo(
    () => suggestReplacements(options, source, limits, team.value.length, families),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- teamKey stands for members, familyKey for families
    [teamKey, familyKey, cutoffs, game, goal, required, useExtras, caught, evolved, maxLevel, attacks],
  );
  const { lines } = found;
  const filters = `${gameWithoutIt(game)} ${goal} ${useExtras} ${caught !== null} ${maxLevel ?? ''} ${required ? pairingName(required) : ''}`;
  /** A swap that was pressed under a suggestion, and has yet to be confirmed. The grid shows it meanwhile. */
  const lastAsked = useSignal<Asked | null>(null);
  const list = `${filters} ${teamKey} ${familyKey} ${cutoffs.upper} ${cutoffs.lower}`;
  const asked = lastAsked.value?.list === list ? lastAsked.value : null;
  /** Not from `asked`: a button that makes way for the question is let go of after that is asked. */
  const letGo = (): void => {
    pointAt(lastAsked.value?.list === list ? lastAsked.value.offer : null);
  };
  useEffect(
    () => () => {
      pointAt(null);
    },
    [list],
  );
  // Its numbers would be wrong after any of these. Another filter only changes who is in the list.
  useEffect(() => dropOffers, [teamKey, familyKey, cutoffs, game, maxLevel]);

  function toOffer({ entry, swaps, good }: Replacement): SwapOffer {
    return {
      id: entry.id,
      name: entry.name,
      good,
      swaps: swaps.map((swap) => ({
        member: { ...source.toPick(entry, swap.attacks.map(({ name }) => name)), name: entry.name },
        all: swap.filled,
        common: swap.common,
      })),
    };
  }

  function toMember(replacement: Replacement, best: Replacement): FamilyMember {
    const { entry, filled, common, good } = replacement;
    const label = `Swap in ${entry.name}, ${signed(filled)} total, ${signed(common)} common`;
    const isChosen = chosenOffer.value?.id === entry.id;
    return {
      ...suggestionBox(replacement, { label, counts: 'total', goal, required, limits, best }),
      chosen: isChosen,
      // There is nobody to choose for it.
      disabled: good.length === 0,
      onChoose: () => {
        lastAsked.value = null;
        chosenOffer.value = isChosen ? null : toOffer(replacement);
      },
      onPreview: (active) => {
        if (active) pointAt(toOffer(replacement));
        else letGo();
      },
    };
  }

  function toLeaver(replacement: Replacement, index: number): readonly Leaver[] {
    const { swaps } = replacement;
    const member = team.value[index];
    const swap = swaps[index];
    if (!member || !swap) return [];
    const pokemon = pickToPokemon(member);
    return [
      {
        index,
        name: givenName(member) ?? `Pokémon ${index + 1}`,
        types: pokemon ? pokemonTypes(pokemon) : [],
        species: member.species,
        gain: signed(goal === 'common' ? swap.common : swap.filled),
        onPreview: (active) => {
          if (active) pointAt({ ...toOffer(replacement), place: index });
          else letGo();
        },
        onAsk: () => {
          const offer = { ...toOffer(replacement), place: index };
          // Instead of asking who makes way.
          dropOffers();
          swapNote.value = null;
          pointAt(offer);
          lastAsked.value = { offer, place: index, list };
        },
      },
    ];
  }

  function toFamily(line: ReplacementLine): Family {
    const { members, best } = line;
    const question = asked?.offer.id === best.entry.id ? asked : null;
    const { attacks: used, covers, gains, loses } = question ? line.factsFor(question.place) : line;
    return {
      key: String(best.entry.family),
      members: members.map((member) => toMember(member, best)),
      details: (
        <SwapDetails
          name={best.entry.name}
          extras={used.filter((attack) => !best.types.includes(attack))}
          covers={covers}
          question={
            question
              ? {
                  index: question.place,
                  onReplace: () => {
                    makeSwap(question.offer, question.place, 'suggestions');
                  },
                  onCancel: () => {
                    lastAsked.value = null;
                    pointAt(null);
                  },
                }
              : null
          }
          leavers={best.good.slice(0, MAX_LEAVERS).flatMap((place) => toLeaver(best, place))}
          gains={gains}
          loses={loses}
        />
      ),
    };
  }

  return (
    <>
      <ListHeading required={required} status={swapNote.value?.madeIn === 'suggestions' && swapNote.value.text} />
      {lines.length === 0 ? (
        <NoSuggestions options={options} found={found} replacing />
      ) : (
        <PokemonFamilies
          key={filters}
          label="Suggested replacements"
          families={lines.map(toFamily)}
        />
      )}
    </>
  );
}
