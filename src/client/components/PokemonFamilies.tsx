import type { ComponentChildren, JSX } from 'preact';
import { Fragment } from 'preact';
import { useState } from 'preact/hooks';
import type { Type } from '../../shared/types';
import { NamePill } from './NamePill';
import styles from './PokemonFamilies.module.css';
import { Sprite } from './Sprite';

const ART_SIZE = 64;
const ROWS_AT_FIRST = 8;

export interface FamilyMember {
  /** Its number, for the picture. */
  readonly id: number;
  readonly name: string;
  /** Puts the name across the top, on the colours of these; without them it goes under the picture. */
  readonly types?: readonly Type[];
  /** How many evolutions it is from the start of its family. */
  readonly stage: number;
  /** What choosing it does, for screen readers. */
  readonly label: string;
  readonly note?: ComponentChildren;
  /** A few characters in the left corner of its box. */
  readonly corner?: string | undefined;
  /** Small marks in the right corner. */
  readonly marks?: ComponentChildren;
  readonly look?: 'dimmed' | 'best';
  /** Whether it is the one in use, where that makes sense. */
  readonly chosen?: boolean;
  readonly disabled?: boolean;
  readonly onChoose: () => void;
  /** Called when it is pointed at or reached by keyboard, and when it no longer is. */
  readonly onPreview?: (active: boolean) => void;
}

export interface Family {
  /** Tells it from the others in the list. */
  readonly key: string;
  /** In order of evolution. */
  readonly members: readonly FamilyMember[];
  readonly details?: ComponentChildren;
}

/** One Pokémon to choose. */
export function MemberButton({ member }: { readonly member: FamilyMember }): JSX.Element {
  const { id, name, types, label, note, corner, marks, look, chosen, disabled } = member;
  const { onChoose, onPreview } = member;
  return (
    <button
      type="button"
      data-member
      class={`${styles.member} ${types ? styles.named : ''} ${look ? styles[look] : ''}`}
      aria-label={label}
      aria-pressed={chosen}
      disabled={disabled}
      onClick={onChoose}
      onPointerEnter={(event) => {
        // A touch chooses it straight away.
        if (event.pointerType !== 'touch') onPreview?.(true);
      }}
      onPointerLeave={() => onPreview?.(false)}
      onFocus={(event) => {
        if (event.currentTarget.matches(':focus-visible')) onPreview?.(true);
      }}
      onBlur={() => onPreview?.(false)}
    >
      {types && <NamePill name={name} types={types} header />}
      <span class={styles.box}>
        {corner !== undefined && <span class={styles.corner}>{corner}</span>}
        {marks}
        <Sprite id={id} size={ART_SIZE} />
        {!types && <span class={styles.name}>{name}</span>}
        {note !== undefined && <span class={styles.note}>{note}</span>}
      </span>
    </button>
  );
}

/** An evolution line, with an arrow before each stage but the first. */
export function MemberRow({ members }: Pick<Family, 'members'>): JSX.Element {
  return (
    <div class={styles.members}>
      {members.map((member, index) => (
        <Fragment key={member.id}>
          {index > 0 && members[index - 1]?.stage !== member.stage && (
            <span class={styles.arrow} aria-hidden="true">
              ›
            </span>
          )}
          <MemberButton member={member} />
        </Fragment>
      ))}
    </div>
  );
}

interface PokemonFamiliesProps {
  readonly label: string;
  readonly families: readonly Family[];
}

/** Real Pokémon, one evolution family to a line. Long lists start short. */
export function PokemonFamilies({ label, families }: PokemonFamiliesProps): JSX.Element {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? families : families.slice(0, ROWS_AT_FIRST);
  return (
    <>
      <ul class={styles.families} aria-label={label}>
        {shown.map(({ key, members, details }) => (
          <li key={key} class={styles.family}>
            <MemberRow members={members} />
            {details}
          </li>
        ))}
      </ul>
      {families.length > ROWS_AT_FIRST && (
        <button
          type="button"
          onClick={() => {
            setShowAll(!showAll);
          }}
        >
          {showAll ? 'Show fewer' : `Show all ${families.length} lines`}
        </button>
      )}
    </>
  );
}
