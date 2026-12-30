import type { JSX } from 'preact';
import { findGame, GAMES } from '../../shared/games';
import { GENERATIONS } from '../../shared/types';
import { chooseGame, chosenGame, includeDlc } from '../state/picks';
import styles from './GameSelect.module.css';

/** Chooses the games that every tab is about, newest generation first, and whether DLC counts. */
export function GameSelect(): JSX.Element {
  return (
    <div class={styles.fields}>
      <label class={styles.field}>
        Game
        <select
          value={chosenGame.value.id}
          onChange={(event) => {
            chooseGame(findGame(event.currentTarget.value) ?? chosenGame.value);
          }}
        >
          {GENERATIONS.toReversed().map((generation) => (
            <optgroup key={generation} label={`Gen ${generation}`}>
              {GAMES.filter((known) => known.generation === generation).map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {chosenGame.value.dlc && (
        <label class={styles.dlc}>
          <input
            type="checkbox"
            checked={includeDlc.value}
            onChange={(event) => {
              includeDlc.value = event.currentTarget.checked;
            }}
          />
          Include DLC
        </label>
      )}
    </div>
  );
}
