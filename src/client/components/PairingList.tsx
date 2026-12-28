import type { Signal } from '@preact/signals';
import type { JSX } from 'preact';
import { Fragment } from 'preact';
import type { Pokemon } from '../../shared/pokemon';
import { pokemonTypes } from '../../shared/pokemon';
import { pairingKey } from '../../shared/team';
import styles from './PairingList.module.css';
import { TypeChip } from './TypeChip';

interface PairingListProps {
  /** What the list is, for screen readers. */
  readonly label: string;
  readonly pairings: readonly Pokemon[];
  /** The `pairingKey` of the chosen one, or null. Share it with a `TypeGrid` to choose in both. */
  readonly chosen: Signal<string | null>;
}

/** Type combinations, each as one pill to choose; choosing it again lets go. */
export function PairingList({ label, pairings, chosen }: PairingListProps): JSX.Element {
  if (pairings.length === 0) return <p class={styles.none}>None</p>;
  return (
    <ul class={styles.list} aria-label={label}>
      {pairings.map((pairing) => {
        const types = pokemonTypes(pairing);
        const key = pairingKey(types);
        const isChosen = key === chosen.value;
        return (
          <li key={key}>
            <button
              type="button"
              class={styles.choice}
              aria-label={`Choose ${types.map((type) => type.label).join('/')}`}
              aria-pressed={isChosen}
              onClick={() => {
                chosen.value = isChosen ? null : key;
              }}
            >
              <span class={styles.pair}>
                {types.map((type, index) => (
                  <Fragment key={type.name}>
                    {/* Not shown, but keeps the names apart in the text. */}
                    {index > 0 && ' '}
                    <TypeChip type={type} />
                  </Fragment>
                ))}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
