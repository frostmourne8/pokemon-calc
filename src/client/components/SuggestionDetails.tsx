import type { ComponentChildren, JSX } from 'preact';
import { Fragment } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Pokemon } from '../../shared/pokemon';
import { pokemonTypes } from '../../shared/pokemon';
import { pairingKey } from '../../shared/team';
import type { Type } from '../../shared/types';
import type { SwapSide } from '../pokedex/teammates';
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

interface CommonsProps {
  /** What they have in common, for screen readers. */
  readonly about: string;
  readonly pairings: readonly Pokemon[];
}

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

/** Common combinations. Long lists start short. */
function Commons({ about, pairings }: CommonsProps): JSX.Element {
  const [showAll, setShowAll] = useState(false);
  // The button takes as much room as the one pill it would hide.
  const isLong = pairings.length > SHOWN_AT_FIRST + 1;
  const shown = isLong && !showAll ? pairings.slice(0, SHOWN_AT_FIRST) : pairings;
  const hidden = pairings.length - SHOWN_AT_FIRST;
  return (
    <>
      <ul role="list" aria-label={`Commons ${about}`}>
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
            showAll ? `Show fewer commons ${about}` : `Show ${hidden} more commons ${about}`
          }
          onClick={() => {
            setShowAll(!showAll);
          }}
        >
          {showAll ? 'Show fewer' : `+${hidden} more`}
        </button>
      )}
    </>
  );
}

/** A small picture of a member, or its name if it has none. */
function Portrait({ name, types, species }: Pick<Loser, 'name' | 'types' | 'species'>): JSX.Element {
  if (species === undefined) return <NamePill name={name} types={types} />;
  return (
    <span role="img" aria-label={name}>
      <Sprite id={species} size={ART_SIZE} />
    </span>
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
            <Portrait name={from} types={types} species={species} />
            {`\u2212${count}`}
          </li>
        ))}
      </ul>
    </Detail>
  );
}

/** All that it covers, whoever else does, and what it would have to be taught for that. */
function Covers({ name, extras, covers }: Pick<SuggestionDetailsProps, 'name' | 'extras' | 'covers'>): JSX.Element {
  return (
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
  );
}

function Side({ label, about, side }: { readonly label: string; readonly about: string; readonly side: SwapSide }): JSX.Element {
  const { count, commons } = side;
  return (
    <Detail label={label}>
      <span>{count === 0 ? 'Nothing' : `${count} ${count === 1 ? 'matchup' : 'matchups'}${commons.length > 0 ? ', with' : ''}`}</span>
      {commons.length > 0 && <Commons about={about} pairings={commons} />}
    </Detail>
  );
}

/** Someone who could make way. */
export interface Leaver extends Omit<Loser, 'count'> {
  /** What the team would gain, by what the list is sorted by. */
  readonly gain: string;
  /** When it is pointed at, and when it no longer is. */
  readonly onPreview: (active: boolean) => void;
  readonly onAsk: () => void;
}

/** One of those who could make way was pressed, but that has to be confirmed. */
export interface LeaverQuestion {
  /** The member's place in the team. */
  readonly index: number;
  readonly onReplace: () => void;
  readonly onCancel: () => void;
}

interface LeaversProps {
  readonly name: string;
  readonly leavers: readonly Leaver[];
  readonly question: LeaverQuestion | null;
}

/** Who could make way, best first, to press. Then the row is about just that one, so that nothing moves. */
function Leavers({ name, leavers, question }: LeaversProps): JSX.Element {
  const listRef = useRef<HTMLUListElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const askedRef = useRef<number | null>(null);
  const asked = question?.index ?? null;
  // The button that was pressed makes way for the answers, and comes back after a no.
  useEffect(() => {
    const before = askedRef.current;
    askedRef.current = asked;
    if (asked !== null) cancelRef.current?.focus();
    else if (before !== null) listRef.current?.querySelector<HTMLElement>(`[data-place="${before}"]`)?.focus();
  }, [asked]);
  const leaver = leavers.find(({ index }) => index === asked);
  if (question && leaver) {
    return (
      <Detail label="Replaces">
        <div
          class={styles.question}
          role="group"
          aria-label={`Replace ${leaver.name} with ${name}?`}
          onKeyDown={(event) => {
            if (event.key === 'Escape') question.onCancel();
          }}
        >
          <span class={`${styles.loser} ${styles.asked}`} title={leaver.name}>
            <Portrait name={leaver.name} types={leaver.types} species={leaver.species} />
            {leaver.gain}
          </span>
          <button
            type="button"
            class={styles.confirm}
            aria-label={`Yes, replace ${leaver.name} with ${name}`}
            onClick={(event) => {
              // It can be where the second click of a double click lands.
              if (event.detail <= 1) question.onReplace();
            }}
          >
            Replace
          </button>
          <button ref={cancelRef} type="button" aria-label={`Keep ${leaver.name}`} onClick={question.onCancel}>
            Cancel
          </button>
        </div>
      </Detail>
    );
  }
  return (
    <Detail label="Replaces">
      <ul ref={listRef} role="list" aria-label={`Who ${name} could replace`}>
        {leavers.map(({ index, name: from, types, species, gain, onPreview, onAsk }) => (
          <li
            key={index}
            onPointerEnter={(event) => {
              // A tap would leave it on.
              if (event.pointerType === 'mouse') onPreview(true);
            }}
            onPointerLeave={() => {
              onPreview(false);
            }}
          >
            <button
              type="button"
              class={`${styles.loser} ${styles.leaver}`}
              data-place={index}
              aria-label={`Swap ${from} for ${name}, ${gain} total`}
              title={`Replace ${from}`}
              onClick={onAsk}
              onFocus={(event) => {
                if (event.currentTarget.matches(':focus-visible')) onPreview(true);
              }}
              onBlur={() => {
                onPreview(false);
              }}
            >
              <Portrait name={from} types={types} species={species} />
              {gain}
            </button>
          </li>
        ))}
      </ul>
    </Detail>
  );
}

interface SwapDetailsProps extends Pick<SuggestionDetailsProps, 'name' | 'extras' | 'covers'> {
  readonly leavers: readonly Leaver[];
  readonly question: LeaverQuestion | null;
  readonly gains: SwapSide;
  readonly loses: SwapSide;
}

/** Who could make way, and what the counts are made of for the first of them, or for the one that was pressed. */
export function SwapDetails({ name, extras, covers, leavers, question, gains, loses }: SwapDetailsProps): JSX.Element {
  return (
    <div class={styles.details}>
      <Covers name={name} extras={extras} covers={covers} />
      <Leavers name={name} leavers={leavers} question={question} />
      <Side label="Gains" about={`gained with ${name}`} side={gains} />
      <Side label="Loses" about={`lost with ${name}`} side={loses} />
    </div>
  );
}

/** What the boxes leave out: all that a suggestion covers, the commons it adds, and what it overlaps. */
export function SuggestionDetails(props: SuggestionDetailsProps): JSX.Element {
  const { name, extras, covers, newCommons, losers } = props;
  return (
    <div class={styles.details}>
      <Covers name={name} extras={extras} covers={covers} />
      {newCommons.length > 0 && (
        <Detail label="Common">
          <Commons about={`covered by ${name}`} pairings={newCommons} />
        </Detail>
      )}
      {losers.length > 0 && <Overlaps name={name} losers={losers} />}
    </div>
  );
}
