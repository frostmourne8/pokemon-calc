import type { ComponentChildren, JSX } from 'preact';
import { Fragment } from 'preact';
import { useState } from 'preact/hooks';
import type { DexEntry } from '../pokedex/pokedex';
import styles from './PokemonFamilies.module.css';
import { Sprite } from './Sprite';

const ART_SIZE = 64;
const ROWS_AT_FIRST = 8;

export interface FamilyMember {
  readonly entry: DexEntry;
  /** What choosing it does, for screen readers. */
  readonly label: string;
  readonly note?: string;
  readonly look?: 'dimmed' | 'best';
  /** Whether it is the one in use, where that makes sense. */
  readonly chosen?: boolean;
}

export interface Family {
  /** In order of evolution. */
  readonly members: readonly FamilyMember[];
  readonly details?: ComponentChildren;
}

interface MemberButtonProps {
  readonly member: FamilyMember;
  readonly disabled: boolean;
  readonly onChoose: (entry: DexEntry) => void;
}

function MemberButton({ member, disabled, onChoose }: MemberButtonProps): JSX.Element {
  const { entry, label, note, look, chosen } = member;
  return (
    <button
      type="button"
      class={`${styles.member} ${look ? styles[look] : ''}`}
      aria-label={label}
      aria-pressed={chosen}
      disabled={disabled}
      onClick={() => {
        onChoose(entry);
      }}
    >
      <Sprite id={entry.id} size={ART_SIZE} />
      <span class={styles.name}>{entry.name}</span>
      {note !== undefined && <span class={styles.note}>{note}</span>}
    </button>
  );
}

interface PokemonFamiliesProps {
  readonly label: string;
  readonly families: readonly Family[];
  readonly disabled?: boolean;
  readonly onChoose: (entry: DexEntry) => void;
}

/** Real Pokémon, one evolution family to a line. Long lists start short. */
export function PokemonFamilies({
  label,
  families,
  disabled = false,
  onChoose,
}: PokemonFamiliesProps): JSX.Element {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? families : families.slice(0, ROWS_AT_FIRST);
  return (
    <>
      <ul class={styles.families} aria-label={label}>
        {shown.map(({ members, details }) => (
          <li key={members[0]?.entry.family} class={styles.family}>
            <div class={styles.members}>
              {members.map((member, index) => (
                <Fragment key={member.entry.id}>
                  {index > 0 && members[index - 1]?.entry.stage !== member.entry.stage && (
                    <span class={styles.arrow} aria-hidden="true">
                      ›
                    </span>
                  )}
                  <MemberButton member={member} disabled={disabled} onChoose={onChoose} />
                </Fragment>
              ))}
            </div>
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
