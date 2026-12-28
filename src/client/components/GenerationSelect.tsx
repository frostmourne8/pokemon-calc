import type { JSX } from 'preact';
import type { Generation } from '../../shared/types';
import { GENERATIONS } from '../../shared/types';
import { generation } from '../state/picks';
import styles from './GenerationSelect.module.css';

const GAMES: Readonly<Record<Generation, string>> = {
  1: 'Red/Blue',
  2: 'Gold/Silver',
  3: 'Ruby/Sapphire',
  4: 'Diamond/Pearl',
  5: 'Black/White',
  6: 'X/Y',
  7: 'Sun/Moon',
  8: 'Sword/Shield',
  9: 'Scarlet/Violet',
};

/** Chooses the games that every tab is about. */
export function GenerationSelect(): JSX.Element {
  return (
    <label class={styles.field}>
      Generation
      <select
        value={generation.value}
        onChange={(event) => {
          const chosen = Number(event.currentTarget.value);
          generation.value = GENERATIONS.find((known) => known === chosen) ?? generation.value;
        }}
      >
        {GENERATIONS.toReversed().map((known) => (
          <option key={known} value={known}>
            {`Gen ${known} (${GAMES[known]})`}
          </option>
        ))}
      </select>
    </label>
  );
}
