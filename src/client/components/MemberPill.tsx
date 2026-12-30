import type { JSX } from 'preact';
import type { TeamMember } from '../state/picks';
import { currentPick, memberLabel } from '../state/picks';
import { TYPE_COLORS, typeStyle } from '../type-colors';
import styles from './MemberPill.module.css';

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
