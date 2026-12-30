import { useState } from 'preact/hooks';
import type { Pick, TeamMember } from './picks';
import { team, updateTeamMember } from './picks';

export type TriedAttacks = globalThis.Pick<Pick, 'attacks' | 'moveset'>;

/** Attacks being tried in place of a member's saved ones. */
export type AttackTrials = ReadonlyMap<TeamMember, TriedAttacks>;

export interface AttackTrialState {
  readonly trials: AttackTrials;
  /** The member whose tried attacks were saved last, as it is now. */
  readonly lastSaved: TeamMember | null;
  /** Tries these attacks, or goes back to the saved ones when null. */
  readonly tryAttacks: (member: TeamMember, attacks: TriedAttacks | null) => void;
  /** Saves these attacks, or those being tried. */
  readonly saveTrial: (member: TeamMember, attacks?: TriedAttacks) => void;
}

function withAttacks(member: TeamMember, { attacks, moveset }: TriedAttacks): TeamMember {
  return { ...member, attacks, ...(moveset && { moveset }) };
}

/** Kept while the page using it is open, and tied to the saved member: editing that member ends it. */
export function useAttackTrials(): AttackTrialState {
  const [trials, setTrials] = useState<AttackTrials>(new Map());
  const [lastSaved, setLastSaved] = useState<TeamMember | null>(null);

  function tryAttacks(member: TeamMember, attacks: TriedAttacks | null): void {
    setTrials((current) => {
      const next = new Map(current);
      if (attacks === null) next.delete(member);
      else next.set(member, attacks);
      return next;
    });
  }

  function saveTrial(member: TeamMember, attacks = trials.get(member)): void {
    if (!attacks) return;
    const next = withAttacks(member, attacks);
    updateTeamMember(team.value.indexOf(member), next);
    tryAttacks(member, null);
    setLastSaved(next);
  }

  return { trials, lastSaved, tryAttacks, saveTrial };
}

/** The member with any attacks being tried in place of its own. */
export function withTrial(member: TeamMember, trials: AttackTrials): TeamMember {
  return withAttacks(member, trials.get(member) ?? member);
}
