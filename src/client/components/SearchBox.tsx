import type { ComponentChildren, JSX } from 'preact';
import { useId, useState } from 'preact/hooks';
import { searchByName } from '../pokedex/pokedex';
import styles from './SearchBox.module.css';

const MAX_RESULTS = 8;

interface SearchBoxProps<T extends { readonly name: string }> {
  readonly label: string;
  /** What the list of results is, for screen readers. */
  readonly listLabel: string;
  readonly placeholder: string;
  readonly items: readonly T[];
  /** Shown while nothing is being typed. */
  readonly chosen?: string;
  /** In front of that. */
  readonly picture?: ComponentChildren;
  readonly disabled?: boolean;
  /** What to say when nothing matches. */
  readonly none: string;
  readonly renderResult: (item: T) => ComponentChildren;
  readonly onChoose: (item: T) => void;
}

/** Finds one of a list by name, with what matches so far over the page. */
export function SearchBox<T extends { readonly name: string }>(props: SearchBoxProps<T>): JSX.Element {
  const { label, listLabel, placeholder, items, chosen = '', picture, disabled = false, none, renderResult, onChoose } = props;
  /** What is being typed, or null when not searching. */
  const [text, setText] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const id = useId();
  const listId = `${id}-list`;
  const optionId = (index: number): string => `${id}-${index}`;
  const results = text === null ? [] : searchByName(items, text, MAX_RESULTS);
  const searching = text !== null && text.trim() !== '';

  function close(): void {
    setText(null);
    setActive(0);
  }

  function choose(item: T | undefined): void {
    if (!item) return;
    onChoose(item);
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
      <label for={id}>{label}</label>
      <div class={picture === undefined ? styles.box : `${styles.box} ${styles.pictured}`}>
        {picture !== undefined && !searching && <span class={styles.chosen}>{picture}</span>}
        <input
          id={id}
          type="text"
          role="combobox"
          autocomplete="off"
          spellcheck={false}
          placeholder={placeholder}
          disabled={disabled}
          aria-autocomplete="list"
          aria-expanded={searching}
          aria-controls={listId}
          aria-activedescendant={searching && results.length > 0 ? optionId(active) : undefined}
          value={text ?? chosen}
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
          <ul id={listId} role="listbox" aria-label={listLabel} class={styles.results}>
            {results.map((item, index) => (
              <li
                key={item.name}
                id={optionId(index)}
                role="option"
                aria-selected={index === active}
                class={styles.result}
                // Keeps the focus, and so the list, until the click arrives.
                onMouseDown={(event) => {
                  event.preventDefault();
                }}
                onClick={() => {
                  choose(item);
                }}
              >
                {renderResult(item)}
              </li>
            ))}
            {results.length === 0 && <li class={styles.none}>{none}</li>}
          </ul>
        )}
      </div>
    </div>
  );
}

/** The name in a result, which takes the room that is left. */
export function ResultName({ children }: { readonly children: string }): JSX.Element {
  return <span class={styles.name}>{children}</span>;
}
