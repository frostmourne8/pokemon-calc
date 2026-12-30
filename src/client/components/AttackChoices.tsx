import type { JSX } from 'preact';
import type { Pokemon } from '../../shared/pokemon';
import type { AttackDetails } from '../pokedex/attacks';
import type { AttacksState } from '../pokedex/use-attacks';
import type { Pick } from '../state/picks';
import { AttackTypes } from './AttackTypes';
import { LearnedAttacks } from './LearnedAttacks';
import { Section } from './Results';

interface AttackChoicesProps {
  readonly pick: Pick;
  readonly onChange: (pick: Pick) => void;
  readonly state: AttacksState;
  /** Null until they are loaded. */
  readonly details: AttackDetails | null;
  /** The rest of its team: for a shorter version that counts what the team would gain. */
  readonly others?: readonly Pokemon[] | undefined;
  /** For an opponent: just to mark what it has used. */
  readonly seen?: boolean;
}

/** What it can attack with: real attacks, or just types when it is made up. */
export function AttackChoices({ pick, onChange, state, details, others, seen = false }: AttackChoicesProps): JSX.Element {
  if (pick.species === undefined) return <AttackTypes pick={pick} onChange={onChange} others={others} />;
  if (details) return <LearnedAttacks details={details} pick={pick} onChange={onChange} others={others} seen={seen} />;
  return (
    <Section title={seen ? 'Attacks it has used' : others ? 'Attacks' : 'Attacks it learns'}>
      {state.failed ? (
        <>
          <p>The attacks couldn't be loaded. Check your connection.</p>
          <div>
            <button type="button" onClick={state.retry}>
              Try again
            </button>
          </div>
        </>
      ) : (
        <p>{state.attacks ? 'Not known in this game.' : 'Loading…'}</p>
      )}
    </Section>
  );
}
