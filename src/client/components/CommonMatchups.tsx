import type { Signal } from '@preact/signals';
import type { JSX } from 'preact';
import type { Grade } from '../../shared/grades';
import { pairingGrades } from '../../shared/grades';
import type { Pokemon } from '../../shared/pokemon';
import { byLines } from '../pokedex/pokedex';
import { common, chosenMaxLevel, cutoffs, game } from '../state/picks';
import styles from './CommonMatchups.module.css';
import { Help } from './Help';
import { PairingList } from './PairingList';
import { Section } from './Results';

const LISTS: readonly { readonly label: string; readonly grades: readonly Grade[] }[] = [
  { label: 'Good against', grades: ['good', 'very-good'] },
  { label: 'Bad against', grades: ['bad', 'very-bad'] },
];

interface CommonMatchupsProps {
  readonly pokemon: Pokemon;
  /** Shared with the grid, to choose in both. */
  readonly chosen: Signal<string | null>;
}

/** The common type combinations that one Pokémon is good and bad against, most common first. */
export function CommonMatchups({ pokemon, chosen }: CommonMatchupsProps): JSX.Element {
  const ordered = byLines([...common.value], game.value, chosenMaxLevel.value);
  const graded = pairingGrades(pokemon, cutoffs.value, ordered);
  return (
    <Section
      title="Common matchups"
      help={
        <Help about="common matchups">
          <p>The type combinations that the most Pokémon have, which are outlined in the grid. The most common come first.</p>
          <p>Choose one to see it in the grid.</p>
        </Help>
      }
    >
      <div class={styles.lists}>
        {LISTS.map(({ label, grades }) => {
          const pairings = graded.filter(({ grade }) => grades.includes(grade)).map(({ pairing }) => pairing);
          return (
            <div key={label}>
              <p class={styles.label}>
                {label} <span class={styles.count}>{pairings.length}</span>
              </p>
              <PairingList label={label} pairings={pairings} chosen={chosen} />
            </div>
          );
        })}
      </div>
    </Section>
  );
}
