import type { ComponentChildren, JSX } from 'preact';
import type { Pokemon } from '../../shared/pokemon';
import { pokemonTypes } from '../../shared/pokemon';
import { coverageSquare, suggestionGoal } from '../state/picks';
import { SuggestionHelp } from './SuggestionHelp';
import styles from './Suggestions.module.css';
import { TypeList } from './TypeList';

interface ListHeadingProps {
  readonly required: Pokemon | undefined;
  readonly status: ComponentChildren;
}

/** What the list is sorted by, or the square it is narrowed to; what was just added; and help. Always one line. */
export function ListHeading({ required, status }: ListHeadingProps): JSX.Element {
  return (
    <div class={styles.heading}>
      {required ? (
        <>
          <span class={styles.covering}>Covering</span>
          <TypeList label="Chosen square" types={pokemonTypes(required)} />
          <button
            type="button"
            aria-label="Clear chosen square"
            onClick={() => {
              coverageSquare.value = null;
            }}
          >
            Clear
          </button>
        </>
      ) : (
        <h3>{suggestionGoal.value === 'common' ? 'Most commons' : 'Most coverage'}</h3>
      )}
      <p role="status" class={styles.status}>
        {status}
      </p>
      <SuggestionHelp />
    </div>
  );
}
