import type { JSX } from 'preact';
import type { LineCard } from '../pokedex/line-groups';
import type { DexEntry } from '../pokedex/pokedex';
import styles from './LineCards.module.css';
import { PulloutCard } from './PulloutCard';

/** For an element around the lists, whose width decides how many go in a row. */
export const LINE_CARDS_ROOM = styles.room;

interface LineCardsProps {
  readonly label?: string;
  readonly cards: readonly LineCard[];
  readonly renderBox: (entry: DexEntry) => JSX.Element;
}

/** Evolution lines, or parts of them, packed close together: small ones fill in beside big ones. */
export function LineCards({ label, cards, renderBox }: LineCardsProps): JSX.Element {
  return (
    <ul class={styles.list} aria-label={label}>
      {cards.map((card) => (
        // One that shows more of its line starts afresh, shut.
        <PulloutCard key={card.members.map(({ id }) => id).join()} card={card} renderBox={renderBox} />
      ))}
    </ul>
  );
}
