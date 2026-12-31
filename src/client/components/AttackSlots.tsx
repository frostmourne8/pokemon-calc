import type { ComponentChildren, JSX } from 'preact';
import { MAX_ATTACKS } from '../../shared/pokemon';
import type { Type } from '../../shared/types';
import { toType } from '../../shared/types';
import type { AttackDetails } from '../pokedex/attacks';
import { powerText } from '../pokedex/attacks';
import type { Moveset } from '../state/moveset';
import type { Pick } from '../state/picks';
import { currentPick, extraAttacks, toggleAttack } from '../state/picks';
import { pickToPokemon } from '../state/pick-attacks';
import { removeMove } from '../state/real-attacks';
import { weakNotes } from '../state/weak-attacks';
import styles from './AttackSlots.module.css';
import { Section } from './Results';
import { Tip, useTip } from './Tip';
import { TypeChip } from './TypeChip';
import { WeakMark } from './WeakMark';

interface AttackSlotsProps {
  readonly pick: Pick;
  /** Null for a made-up Pokémon, and until they are loaded. */
  readonly details: AttackDetails | null;
  readonly onChange: (pick: Pick) => void;
}

interface SlotProps {
  /** Null for the few attacks without one. */
  readonly type: Type | null;
  readonly own: boolean;
  /** The attack or what stands for it. */
  readonly children: ComponentChildren;
  /** Missing where it can't be taken out. */
  readonly onRemove?: () => void;
  /** What to call it when that isn't its type. */
  readonly name?: string | undefined;
  /** What it does. */
  readonly about?: string | undefined;
}

function Slot({ type, own, children, onRemove, name = type?.label ?? '', about }: SlotProps): JSX.Element {
  const { open, handlers } = useTip();
  return (
    <li class={styles.slot} aria-description={about} {...(about === undefined ? {} : handlers)}>
      {type && <TypeChip type={type} outlined={!own} />}
      {children}
      {onRemove && (
        <button
          type="button"
          class={styles.remove}
          aria-label={`Take out ${name}`}
          onClick={onRemove}
          onPointerUp={(event) => {
            // A tap here isn't to find out about it.
            event.stopPropagation();
          }}
        >
          ×
        </button>
      )}
      {open && about !== undefined && <Tip at={open}>{about}</Tip>}
    </li>
  );
}

interface SlotListProps {
  readonly label: string;
  /** What to say in those left over. */
  readonly free: string;
  readonly children: readonly JSX.Element[];
}

/** Fills up the list to four. */
function SlotList({ label, free, children }: SlotListProps): JSX.Element {
  return (
    <ul class={styles.slots} aria-label={label}>
      {children}
      {Array.from({ length: MAX_ATTACKS - children.length }, (_, index) => (
        <li key={`free ${index}`} class={`${styles.slot} ${styles.empty}`}>
          {free}
        </li>
      ))}
    </ul>
  );
}

function Slots({ children }: { readonly children: readonly JSX.Element[] }): JSX.Element {
  return (
    <Section title="Attacks used">
      <SlotList label="Attacks used" free="Free">
        {children}
      </SlotList>
    </Section>
  );
}

interface RealSlotsProps extends AttackSlotsProps {
  readonly details: AttackDetails;
  readonly moveset: Moveset;
  /** See `weakNotes`. */
  readonly weak?: ReadonlyMap<string, string>;
}

function realSlots({ pick, details, moveset, weak, onChange }: RealSlotsProps): readonly JSX.Element[] {
  const known = new Map(
    details.sections.flatMap(({ attacks }) => attacks.map(({ attack }) => [attack.name, attack] as const)),
  );
  return moveset.map(({ type, name }, index) => {
    const attack = name === null ? undefined : known.get(name);
    const weakness = name === null ? undefined : weak?.get(name);
    return (
      <Slot
        key={index}
        type={type && toType(type)}
        own={type === pick.type1 || type === pick.type2}
        name={name ?? undefined}
        about={attack && [attack.about, weakness].filter((text) => text !== undefined).join(' ')}
        onRemove={() => {
          onChange(removeMove(pick, index));
        }}
      >
        <span class={styles.move}>
          {name}
          {weakness !== undefined && <WeakMark />}
        </span>
        {attack && <span class={styles.power}>{powerText(attack)}</span>}
      </Slot>
    );
  });
}

interface SeenSlotsProps extends AttackSlotsProps {
  readonly details: AttackDetails;
}

/** The attacks that an opponent has used so far. */
export function SeenSlots({ pick, details, onChange }: SeenSlotsProps): JSX.Element {
  return (
    <SlotList label="Used so far" free="Not seen yet">
      {realSlots({ pick, details, moveset: pick.moveset ?? [], onChange })}
    </SlotList>
  );
}

/** The four attacks that the grid goes by. For a made-up Pokémon they are types, its own first. */
export function AttackSlots({ pick, details, onChange }: AttackSlotsProps): JSX.Element {
  const current = currentPick(pick).pick;
  if (details && current.moveset) {
    return <Slots>{realSlots({ pick: current, details, moveset: current.moveset, weak: weakNotes(pickToPokemon(pick)), onChange })}</Slots>;
  }
  const extras = extraAttacks(current);
  const used = pickToPokemon(pick)?.attacks ?? [];
  const own = used.filter(({ name }) => !extras.includes(name));
  const chosen = used.filter(({ name }) => extras.includes(name));
  return (
    <Slots>
      {[
        ...own.map((type, index) => (
          <Slot key={index} type={type} own>
            {pick.species === undefined && <span class={styles.own}>Own type</span>}
          </Slot>
        )),
        // By place, so that a slot stays put when what is in it changes.
        ...chosen.map((type, index) => (
          <Slot
            key={own.length + index}
            type={type}
            own={false}
            onRemove={() => {
              onChange(toggleAttack(current, type.name));
            }}
          >
            <span class={styles.move} />
          </Slot>
        )),
      ]}
    </Slots>
  );
}
