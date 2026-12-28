import type { JSX } from 'preact';
import { useId, useState } from 'preact/hooks';
import { toType } from '../../shared/types';
import { gameWithoutIt } from '../../shared/games';
import type { DexEntry } from '../pokedex/pokedex';
import { nameOfPokemon, pokedexFor, searchPokemon } from '../pokedex/pokedex';
import { game } from '../state/picks';
import styles from './PokemonSearch.module.css';
import { Sprite } from './Sprite';
import { TypeChip } from './TypeChip';

const MAX_RESULTS = 8;
const ART_SIZE = 40;

interface PokemonSearchProps {
  /** The real Pokémon chosen now, if any. */
  readonly species: number | undefined;
  readonly onChoose: (entry: DexEntry) => void;
}

/** Finds a real Pokémon by name. Shows the chosen one's name while nothing is being typed. */
export function PokemonSearch({ species, onChoose }: PokemonSearchProps): JSX.Element {
  /** What is being typed, or null when not searching. */
  const [text, setText] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const id = useId();
  const listId = `${id}-list`;
  const optionId = (index: number): string => `${id}-${index}`;
  const chosenName = species === undefined ? '' : (nameOfPokemon(species) ?? '');
  const results =
    text === null ? [] : searchPokemon(pokedexFor(game.value), text, MAX_RESULTS);
  const searching = text !== null && text.trim() !== '';

  function close(): void {
    setText(null);
    setActive(0);
  }

  function choose(entry: DexEntry | undefined): void {
    if (!entry) return;
    onChoose(entry);
    close();
  }

  function onKeyDown(event: KeyboardEvent): void {
    const last = results.length - 1;
    if (event.key === 'ArrowDown') setActive(active >= last ? 0 : active + 1);
    else if (event.key === 'ArrowUp') setActive(active <= 0 ? Math.max(last, 0) : active - 1);
    else if (event.key === 'Enter') choose(results[active]);
    else if (event.key === 'Escape') close();
    else return;
    event.preventDefault();
  }

  return (
    <div class={styles.search}>
      <label for={id}>Search by name</label>
      <div class={styles.box}>
        {species !== undefined && !searching && (
          <span class={styles.chosen}>
            <Sprite id={species} size={ART_SIZE} />
          </span>
        )}
        <input
          id={id}
          type="text"
          role="combobox"
          autocomplete="off"
          spellcheck={false}
          placeholder="Such as Pikachu"
          aria-autocomplete="list"
          aria-expanded={searching}
          aria-controls={listId}
          aria-activedescendant={searching && results.length > 0 ? optionId(active) : undefined}
          value={text ?? chosenName}
          onInput={(event) => {
            setText(event.currentTarget.value);
            setActive(0);
          }}
          onFocus={(event) => {
            event.currentTarget.select();
          }}
          onBlur={close}
          onKeyDown={onKeyDown}
        />
        {searching && (
          <ul id={listId} role="listbox" aria-label="Pokémon found" class={styles.results}>
            {results.map((entry, index) => (
              <li
                key={entry.id}
                id={optionId(index)}
                role="option"
                aria-selected={index === active}
                class={styles.result}
                // Keeps the focus, and so the list, until the click arrives.
                onMouseDown={(event) => {
                  event.preventDefault();
                }}
                onClick={() => {
                  choose(entry);
                }}
              >
                <Sprite id={entry.id} size={ART_SIZE} />
                <span class={styles.name}>{entry.name}</span>
                {entry.types.map((type) => (
                  <TypeChip key={type} type={toType(type)} />
                ))}
              </li>
            ))}
            {results.length === 0 && (
              <li class={styles.none}>{`No Pokémon in ${gameWithoutIt(game.value)} has that in its name.`}</li>
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
