import type { ComponentChildren, JSX } from 'preact';
import { Fragment } from 'preact';
import { useState } from 'preact/hooks';
import type { Pokemon } from '../../shared/pokemon';
import { pokemonTypes } from '../../shared/pokemon';
import { pairingKey } from '../../shared/team';
import type { Type } from '../../shared/types';
import { NamePill } from './NamePill';
import { Sprite } from './Sprite';
import styles from './Suggestions.module.css';
import { TypeChip } from './TypeChip';

/** About two rows on a phone. */
const SHOWN_AT_FIRST = 6;
const ART_SIZE = 28;

/** A member who would no longer be the only one to cover some squares. */
export interface Loser {
  /** Its place in the team. */
  readonly index: number;
  readonly name: string;
  readonly types: readonly Type[];
  /** Its picture, if it is a real Pokémon. */
  readonly species: number | undefined;
  readonly count: number;
}

interface SuggestionDetailsProps {
  readonly name: string;
  /** What it would have to be taught. */
  readonly extras: readonly Type[];
  /** How many combinations it covers, whoever else does. */
  readonly covers: number;
  readonly newCommons: readonly Pokemon[];
  readonly losers: readonly Loser[];
}

type NamedList<T> = { readonly name: string } & T;

interface DetailProps {
  readonly label: string;
  readonly children: ComponentChildren;
}

function Detail({ label, children }: DetailProps): JSX.Element {
  return (
    <div class={styles.detail}>
      <span class={styles.label}>{label}</span>{' '}
      <div class={styles.value}>{children}</div>
    </div>
  );
}

/** The common combinations that would be newly covered. Long lists start short. */
function Commons({ name, pairings }: NamedList<{ readonly pairings: readonly Pokemon[] }>): JSX.Element {
  const [showAll, setShowAll] = useState(false);
  // The button takes as much room as the one pill it would hide.
  const isLong = pairings.length > SHOWN_AT_FIRST + 1;
  const shown = isLong && !showAll ? pairings.slice(0, SHOWN_AT_FIRST) : pairings;
  const hidden = pairings.length - SHOWN_AT_FIRST;
  return (
    <Detail label="Common">
      <ul role="list" aria-label={`Commons covered by ${name}`}>
        {shown.map((pairing) => (
          <li key={pairingKey(pokemonTypes(pairing))} class={styles.pair}>
            {pokemonTypes(pairing).map((type, index) => (
              <Fragment key={type.name}>
                {/* Not shown, but keeps the names apart when read out. */}
                {index > 0 && ' '}
                <TypeChip type={type} />
              </Fragment>
            ))}
          </li>
        ))}
      </ul>
      {isLong && (
        <button
          type="button"
          aria-label={
            showAll ? `Show fewer commons covered by ${name}` : `Show ${hidden} more commons covered by ${name}`
          }
          onClick={() => {
            setShowAll(!showAll);
          }}
        >
          {showAll ? 'Show fewer' : `+${hidden} more`}
        </button>
      )}
    </Detail>
  );
}

/** Whose unique squares would be shared, and how many. */
function Overlaps({ name, losers }: NamedList<{ readonly losers: readonly Loser[] }>): JSX.Element {
  const total = losers.reduce((sum, { count }) => sum + count, 0);
  return (
    <Detail label="Overlaps">
      <span>{`${total} from`}</span>
      <ul role="list" aria-label={`Unique matchups ${name} overlaps`}>
        {losers.map(({ index, name: from, types, species, count }) => (
          <li key={index} class={styles.loser} title={`${from}: ${count} fewer unique`}>
            {species === undefined ? (
              <NamePill name={from} types={types} />
            ) : (
              <span role="img" aria-label={from}>
                <Sprite id={species} size={ART_SIZE} />
              </span>
            )}
            {`\u2212${count}`}
          </li>
        ))}
      </ul>
    </Detail>
  );
}

/** What the boxes leave out: all that a suggestion covers, the commons it adds, and what it overlaps. */
export function SuggestionDetails(props: SuggestionDetailsProps): JSX.Element {
  const { name, extras, covers, newCommons, losers } = props;
  return (
    <div class={styles.details}>
      <Detail label="Covers">
        <span>{`${covers} total matchups`}</span>
        {extras.length > 0 && (
          <>
            <span>with</span>
            <ul role="list" aria-label={`Attacks of other types for ${name}`}>
              {extras.map((type) => (
                <li key={type.name} class={styles.extra}>
                  <TypeChip type={type} outlined />
                </li>
              ))}
            </ul>
          </>
        )}
      </Detail>
      {newCommons.length > 0 && <Commons name={name} pairings={newCommons} />}
      {losers.length > 0 && <Overlaps name={name} losers={losers} />}
    </div>
  );
}
