import type { JSX } from 'preact';
import type { DexEntry } from '../pokedex/pokedex';
import type { StarterSet } from '../pokedex/starters';
import type { FamilyMember } from './PokemonFamilies';
import { MemberButton } from './PokemonFamilies';
import { PulloutCard } from './PulloutCard';
import styles from './Starters.module.css';

interface StartersProps {
  readonly sets: readonly StarterSet[];
  readonly toMember: (entry: DexEntry) => FamilyMember;
}

/** Those to choose from at the start of the game side by side, each with its evolutions tucked away. */
export function Starters({ sets, toMember }: StartersProps): JSX.Element {
  return (
    <>
      {sets.map(({ title, cards }) => (
        <div key={title} class={styles.starters}>
          <h3>{title}</h3>
          <ul class={styles.row} aria-label={title}>
            {cards.map((card) => (
              <PulloutCard
                key={card.members[0]?.id}
                card={card}
                renderBox={(entry) => <MemberButton member={toMember(entry)} />}
              />
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}
