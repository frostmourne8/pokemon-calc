import type { JSX } from 'preact';
import { useId, useRef, useState } from 'preact/hooks';
import { useCloseOutside } from '../close-outside';
import type { LineCard } from '../pokedex/line-groups';
import type { DexEntry } from '../pokedex/pokedex';
import styles from './PulloutCard.module.css';

type RenderBox = (entry: DexEntry) => JSX.Element;

interface StagesProps {
  readonly entries: readonly DexEntry[];
  readonly renderBox: RenderBox;
}

/** Pokémon of one line side by side, with an arrow before each later stage. */
function Stages({ entries, renderBox }: StagesProps): JSX.Element {
  return (
    <>
      {entries.map((entry, index) => (
        <div key={entry.id} class={styles.slot}>
          {index > 0 && entries[index - 1]?.stage !== entry.stage && (
            <span class={styles.arrow} aria-hidden="true">
              ›
            </span>
          )}
          {renderBox(entry)}
        </div>
      ))}
    </>
  );
}

/** How far a card comes out of its place when it is opened, down and to the right. */
const PULL = 8;

/**
 * Where a card goes when it is opened: right, to its place in the line, so that what comes before it takes
 * the card's own place. Less far, or left, where the line would leave the list.
 */
interface Pull {
  readonly x: number;
  /** How many fit in a row on the left; 0 when there is no room, so they go above. */
  readonly before: number;
  /** How many fit in a row on the right; 0 when there is no room, so they go below. */
  readonly after: number;
}

function pullOf(place: HTMLElement, { earlier, members, later }: LineCard): Pull {
  const list = place.parentElement?.getBoundingClientRect();
  const { width, left, right } = place.getBoundingClientRect();
  if (!list || width === 0) return { x: PULL, before: earlier.length, after: later.length };
  const slot = width / members.length;
  const room = Math.floor((list.width - width) / slot);
  // Leaves some of it for those after.
  const before = Math.min(earlier.length, later.length > 0 && room > 1 ? room - 1 : room);
  const after = Math.min(later.length, room - before);
  const leftmost = list.left - left + before * slot;
  const rightmost = list.right - right - after * slot;
  return { x: Math.max(leftmost, Math.min(before * slot + PULL, rightmost)), before, after };
}

interface DrawerProps {
  readonly entries: readonly DexEntry[];
  /** How many go in a row beside the card, or 0 if they go above or below it. */
  readonly beside: number;
  readonly count: number;
  readonly sideClass: string | undefined;
  readonly stackedClass: string | undefined;
  readonly renderBox: RenderBox;
}

function Drawer(props: DrawerProps): JSX.Element | null {
  const { entries, beside, count, sideClass, stackedClass, renderBox } = props;
  if (entries.length === 0) return null;
  return (
    <div
      class={`${styles.drawer} ${beside > 0 ? sideClass : stackedClass}`}
      style={{ '--in-drawer': beside || Math.min(entries.length, count) }}
    >
      <div class={styles.rest}>
        <Stages entries={entries} renderBox={renderBox} />
      </div>
    </div>
  );
}

/** Shut, sliding open or open, or sliding shut. */
type State = 'shut' | 'open' | 'closing';

interface PulloutCardProps {
  readonly card: LineCard;
  readonly renderBox: RenderBox;
}

/** An item of a list that shows part of an evolution line, with a tab that slides out the rest. */
export function PulloutCard({ card, renderBox }: PulloutCardProps): JSX.Element {
  const { earlier, members, later } = card;
  const [state, setState] = useState<State>('shut');
  const [pull, setPull] = useState<Pull>({ x: 0, before: 0, after: 0 });
  const ref = useRef<HTMLLIElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const restId = useId();
  const open = state === 'open';
  useCloseOutside(ref, open, () => {
    setState('closing');
  });
  const restName = `The rest of ${members[0]?.name ?? ''}'s line`;
  return (
    <li
      ref={ref}
      class={`${styles.line} ${state === 'shut' ? '' : styles.out} ${open ? styles.open : ''}`}
      style={{ '--count': members.length, '--x': `${pull.x}px`, '--y': `${PULL}px` }}
      onKeyDown={(event) => {
        if (!open || event.key !== 'Escape') return;
        setState('closing');
        buttonRef.current?.focus();
      }}
    >
      <div class={styles.card}>
        <div class={styles.face}>
          <div class={styles.members}>
            <Stages entries={members} renderBox={renderBox} />
          </div>
          {earlier.length + later.length > 0 && (
            <button
              ref={buttonRef}
              type="button"
              class={styles.opener}
              aria-label={restName}
              title={restName}
              aria-expanded={open}
              aria-controls={open ? restId : undefined}
              onClick={() => {
                if (ref.current && !open) setPull(pullOf(ref.current, card));
                setState(open ? 'closing' : 'open');
              }}
            />
          )}
        </div>
        {state !== 'shut' && (
          <div
            id={restId}
            role="group"
            aria-label={restName}
            aria-hidden={!open}
            inert={!open}
            onAnimationEnd={() => {
              if (!open) setState('shut');
            }}
          >
            <Drawer
              entries={earlier}
              beside={pull.before}
              count={members.length}
              sideClass={styles.before}
              stackedClass={styles.above}
              renderBox={renderBox}
            />
            <Drawer
              entries={later}
              beside={pull.after}
              count={members.length}
              sideClass={styles.after}
              stackedClass={styles.below}
              renderBox={renderBox}
            />
          </div>
        )}
      </div>
    </li>
  );
}
