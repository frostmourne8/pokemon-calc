import type { JSX } from 'preact';
import type { AttackTrialState } from '../state/attack-trials';
import type { TeamMember } from '../state/picks';
import { MAX_TEAM, team } from '../state/picks';
import styles from './TeamActions.module.css';

/** The last to join the team, and how. */
export interface Joined {
  readonly member: TeamMember;
  readonly text: string;
}

interface TeamActionsProps {
  /** Who it is on the team, if it is. */
  readonly member: TeamMember | undefined;
  readonly trialState: AttackTrialState;
  /** Whether the attacks shown differ from those the member has. */
  readonly unsaved: boolean;
  readonly onUpdate: () => void;
  readonly joined: Joined | null;
  readonly onAdd: () => void;
  /** Whether a member to replace is being chosen. */
  readonly replacing: boolean;
  readonly onReplacing: (replacing: boolean) => void;
}

/** Puts what is shown in the team, or keeps the attacks tried on a member. */
export function TeamActions(props: TeamActionsProps): JSX.Element {
  const { member, trialState, unsaved, onUpdate, joined, onAdd, replacing, onReplacing } = props;
  const { trials, lastSaved, tryAttacks } = trialState;
  const trying = member !== undefined && trials.has(member);

  let status = '';
  if (member && !trying && member === lastSaved) status = 'Updated on your team.';
  else if (member && !trying && member === joined?.member) status = joined.text;
  return (
    <div class={styles.actions}>
      {member ? (
        <>
          <button
            type="button"
            disabled={!unsaved}
            onClick={onUpdate}
          >
            Update
          </button>
          <button
            type="button"
            disabled={!trying}
            onClick={() => {
              tryAttacks(member, null);
            }}
          >
            Reset attacks
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            disabled={team.value.length >= MAX_TEAM}
            title={team.value.length >= MAX_TEAM ? 'Your team is full' : undefined}
            onClick={onAdd}
          >
            Add to team
          </button>
          {team.value.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onReplacing(!replacing);
              }}
            >
              {replacing ? 'Cancel' : 'Replace a member'}
            </button>
          )}
        </>
      )}
      <p class={styles.status} role="status">
        {status}
      </p>
    </div>
  );
}
