import type { JSX } from 'preact';
import type { Pokemon } from '../../shared/pokemon';
import { attackDetails } from '../pokedex/attacks';
import type { AttacksState } from '../pokedex/use-attacks';
import type { Pick } from '../state/picks';
import { withRealAttacks } from '../state/pick-attacks';
import { AttackChoices } from './AttackChoices';
import { AttackSlots } from './AttackSlots';
import styles from './TeamAttacks.module.css';

interface TeamAttacksProps {
  readonly pick: Pick;
  readonly onChange: (pick: Pick) => void;
  readonly state: AttacksState;
  /** The rest of the team. */
  readonly others: readonly Pokemon[];
  /** Goes between the four it has and those to choose from. */
  readonly children?: JSX.Element;
}

/** Picks the attacks of someone on the team, or about to be. A shorter version of what the Pokémon tab has. */
export function TeamAttacks({ pick, onChange, state, others, children }: TeamAttacksProps): JSX.Element {
  const real = withRealAttacks(pick);
  const details = state.attacks && pick.species !== undefined ? attackDetails(state.attacks, pick.species) : null;
  return (
    <div class={styles.attacks}>
      <AttackSlots pick={real} details={details} onChange={onChange} />
      {children}
      <AttackChoices pick={real} onChange={onChange} state={state} details={details} others={others} />
    </div>
  );
}
