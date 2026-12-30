import type { JSX } from 'preact';
import type { TeamMember } from '../state/picks';
import { currentPick, memberLabel, team } from '../state/picks';
import { TYPE_COLORS, typeStyle } from '../type-colors';
import styles from './MemberChoice.module.css';

interface MemberPillProps {
  readonly member: TeamMember;
  /** Missing where a choice isn't kept. */
  readonly chosen?: boolean;
  readonly onChoose: () => void;
}

/** A small version of the type plate: the first type's colour, ending in the second's. */
export function MemberPill({ member, chosen, onChoose }: MemberPillProps): JSX.Element {
  const { type1, type2 } = currentPick(member).pick;
  return (
    <button
      type="button"
      class={type1 === null ? `${styles.pill} ${styles.plain}` : styles.pill}
      style={type1 === null ? undefined : typeStyle(type1)}
      aria-pressed={chosen}
      disabled={type1 === null}
      onClick={onChoose}
    >
      {memberLabel(member)}
      {type2 !== null && (
        <span class={styles.tail} style={{ background: TYPE_COLORS[type2].background }} />
      )}
    </button>
  );
}

interface MemberChoiceProps {
  readonly label: string;
  /** A team position, the custom entry, or null while nothing has been chosen. */
  readonly chosen: number | 'custom' | null;
  readonly onChoose: (choice: number | 'custom') => void;
}

/** Chooses between the custom entry and a team member. */
export function MemberChoice({ label, chosen, onChoose }: MemberChoiceProps): JSX.Element {
  if (team.value.length === 0) {
    return (
      <p class={styles.hint}>
        Build a team on the <a href="/team">Team tab</a> to pick its members here.
      </p>
    );
  }
  return (
    <div class={styles.choices} role="group" aria-label={label}>
      {team.value.map((member, index) => (
        <MemberPill
          key={index}
          member={member}
          chosen={chosen === index}
          onChoose={() => {
            onChoose(index);
          }}
        />
      ))}
      <button
        type="button"
        class={`${styles.pill} ${styles.plain}`}
        aria-pressed={chosen === 'custom'}
        onClick={() => {
          onChoose('custom');
        }}
      >
        Custom
      </button>
    </div>
  );
}
