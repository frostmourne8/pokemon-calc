import { useComputed } from '@preact/signals';
import type { JSX } from 'preact';
import { useId, useMemo, useState } from 'preact/hooks';
import { gameWithoutIt } from '../../shared/games';
import { LINE_CARDS_ROOM, LineCards } from '../components/LineCards';
import { Sprite } from '../components/Sprite';
import type { LineGroup } from '../pokedex/line-groups';
import { byLevel, usualLevel } from '../pokedex/line-groups';
import type { DexEntry } from '../pokedex/pokedex';
import { filterByName, inFamilies, pokedexFor } from '../pokedex/pokedex';
import { caughtHere, toggleCaught } from '../state/caught';
import { game } from '../state/picks';
import { TYPE_COLORS } from '../type-colors';
import styles from './CaughtPage.module.css';

const ART_SIZE = 56;

/** The colours that a Pokémon lights up in once caught. */
function lights({ types: [type1, type2 = type1] }: DexEntry): Readonly<Record<string, string>> | undefined {
  if (!type1 || !type2) return undefined;
  return { '--type-1': TYPE_COLORS[type1].background, '--type-2': TYPE_COLORS[type2].background };
}

/** Redraws only when its own box changes, because there can be a thousand of them. */
function CaughtBox({ entry }: { readonly entry: DexEntry }): JSX.Element {
  const { id, name } = entry;
  const level = usualLevel(entry);
  const checked = useComputed(() => caughtHere.value.has(id)).value;
  return (
    <label class={`${styles.box} ${checked ? styles.caught : ''}`} style={lights(entry)}>
      <input
        type="checkbox"
        aria-label={name}
        checked={checked}
        onChange={() => {
          toggleCaught(id);
        }}
      />
      <Sprite id={id} size={ART_SIZE} />
      {level !== null && <span class={styles.level}>{`Lv. ${level}`}</span>}
      <span class={styles.name}>{name}</span>
    </label>
  );
}

const countHere = (entries: readonly DexEntry[]): number =>
  entries.filter(({ id }) => caughtHere.value.has(id)).length;

function Count({ entries }: { readonly entries: readonly DexEntry[] }): JSX.Element {
  return <p class={styles.count}>{`${countHere(entries)} of ${entries.length} caught`}</p>;
}

function GroupProgress({ group: { entries } }: { readonly group: LineGroup }): JSX.Element {
  const count = countHere(entries);
  return (
    <>
      <span class={styles.track} aria-hidden="true">
        <span class={styles.progress} style={{ width: `${(100 * count) / entries.length}%` }} />
      </span>
      <p class={styles.count}>{`${count} of ${entries.length}`}</p>
    </>
  );
}

/** Everything in the chosen game by level, to check off what the user has. */
export function CaughtPage(): JSX.Element {
  const [text, setText] = useState('');
  const filterId = useId();
  const entries = pokedexFor(game.value);
  // What is looked for by name isn't tucked away.
  const showAll = text.trim() !== '';
  const groups = useMemo(() => byLevel(inFamilies(entries), showAll), [entries, showAll]);
  const shown = useMemo(() => {
    // The whole line of each match, wherever it is.
    const families = new Set(filterByName(entries, text).map(({ family }) => family));
    return groups
      .map((group) => ({
        group,
        cards: group.cards.filter(({ members }) => members.some(({ family }) => families.has(family))),
      }))
      .filter(({ cards }) => cards.length > 0);
  }, [entries, groups, text]);
  return (
    <div>
      <h1>Caught</h1>
      <div class={styles.filter}>
        <label for={filterId}>Filter by name</label>
        <input
          id={filterId}
          type="search"
          autocomplete="off"
          spellcheck={false}
          placeholder="Such as Pikachu"
          value={text}
          onInput={(event) => {
            setText(event.currentTarget.value);
          }}
          // Typing the next name takes the place of the last one.
          onFocus={(event) => {
            event.currentTarget.select();
          }}
        />
        <Count entries={entries} />
      </div>
      {shown.length === 0 ? (
        <p>{`No Pokémon in ${gameWithoutIt(game.value)} has that in its name.`}</p>
      ) : (
        <div class={LINE_CARDS_ROOM}>
          {shown.map(({ group, cards }) => (
            <section key={group.name} aria-label={group.name}>
              <div class={styles.groupHeading}>
                <h2>{group.name}</h2>
                <GroupProgress group={group} />
              </div>
              <LineCards cards={cards} renderBox={(entry) => <CaughtBox entry={entry} />} />
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
