import type { JSX } from 'preact';
import { gameWithoutIt } from '../../shared/games';
import type { LineCard } from '../pokedex/line-groups';
import type { DexEntry } from '../pokedex/pokedex';
import { inFamilies, pokedexFor, withTypes } from '../pokedex/pokedex';
import type { Pick } from '../state/picks';
import { currentPick, game } from '../state/picks';
import { Help } from './Help';
import { LINE_CARDS_ROOM, LineCards } from './LineCards';
import styles from './MatchingPokemon.module.css';
import { MemberButton } from './PokemonFamilies';
import { Section } from './Results';

interface MatchingPokemonProps {
  readonly pick: Pick;
  readonly onChoose: (entry: DexEntry) => void;
}

/** A card with those of a line that match, and the rest tucked away; none if none do. */
function cardOf(line: readonly DexEntry[], matching: ReadonlySet<DexEntry>): readonly LineCard[] {
  const members = line.filter((entry) => matching.has(entry));
  if (members.length === 0) return [];
  const first = Math.min(...members.map(({ stage }) => stage));
  const others = line.filter((entry) => !matching.has(entry));
  return [
    {
      earlier: others.filter(({ stage }) => stage < first),
      members,
      later: others.filter(({ stage }) => stage >= first),
    },
  ];
}

/** Real Pokémon with exactly the types of the pick, by evolution line. */
export function MatchingPokemon({ pick, onChoose }: MatchingPokemonProps): JSX.Element {
  const { type1, type2, species } = currentPick(pick).pick;
  const types = [type1, type2].filter((type) => type !== null);
  const entries = pokedexFor(game.value);
  const matching = new Set(withTypes(entries, types));
  const cards = inFamilies(entries).flatMap((line) => cardOf(line, matching));

  function renderBox(entry: DexEntry): JSX.Element {
    return (
      <MemberButton
        member={{
          id: entry.id,
          name: entry.name,
          stage: entry.stage,
          label: `Choose ${entry.name}`,
          chosen: entry.id === species,
          onChoose: () => {
            onChoose(entry);
          },
          ...(matching.has(entry) ? {} : { look: 'dimmed' as const }),
        }}
      />
    );
  }

  return (
    <Section
      title="Pokémon with these types"
      help={
        <Help about="Pokémon with these types">
          <p>Choose one to see all about it. The tab on its edge has the rest of its evolutions, with faded ones for other types.</p>
        </Help>
      }
    >
      {cards.length === 0 ? (
        <p>{`No Pokémon in ${gameWithoutIt(game.value)} has exactly these types.`}</p>
      ) : (
        <>
          <p>{`${matching.size} in ${game.value.name}`}</p>
          <div class={`${LINE_CARDS_ROOM} ${styles.cards}`}>
            <LineCards
              key={`${gameWithoutIt(game.value)} ${types.join('/')}`}
              label="Pokémon with these types"
              cards={cards}
              renderBox={renderBox}
            />
          </div>
        </>
      )}
    </Section>
  );
}
