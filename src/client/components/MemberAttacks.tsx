import type { JSX } from 'preact';
import type { AttackTrialState } from '../state/attack-trials';
import { withTrial } from '../state/attack-trials';
import type { TeamMember } from '../state/picks';
import { sameAttacks } from '../state/picks';
import styles from './MemberAttacks.module.css';
import { PokemonPicker } from './PokemonPicker';

interface MemberAttacksProps {
  readonly member: TeamMember;
  readonly state: AttackTrialState;
}

/** Tries other attacks on a team member, which are saved only on request. */
export function MemberAttacks({ member, state }: MemberAttacksProps): JSX.Element {
  const { trials, lastSaved, tryAttacks, saveTrial } = state;
  const trying = trials.has(member);
  return (
    <>
      <PokemonPicker
        label="Your Pokémon"
        kind="trial"
        showPlate={false}
        pick={withTrial(member, trials)}
        onChange={({ attacks }) => {
          tryAttacks(member, sameAttacks(attacks, member.attacks) ? null : attacks);
        }}
      />
      <div class={styles.actions}>
        <button
          type="button"
          disabled={!trying}
          onClick={() => {
            saveTrial(member);
          }}
        >
          Save to team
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
        <span class={styles.status} role="status">{member === lastSaved && !trying && 'Saved to your team.'}</span>
      </div>
    </>
  );
}
