import type { JSX } from 'preact';
import type { Pokemon } from '../../shared/pokemon';
import { attackOffers } from '../state/attack-offers';
import type { Pick } from '../state/picks';
import { attackChoices, currentPick, extraAttacks, toggleAttack } from '../state/picks';
import { TypeButtons } from './TypeButtons';

interface AttackTypesProps {
  readonly pick: Pick;
  readonly onChange: (pick: Pick) => void;
  /** The rest of its team, when the numbers are for the team as a whole. */
  readonly others?: readonly Pokemon[] | undefined;
}

/** The attack types of a made-up Pokémon, with what each would add. */
export function AttackTypes({ pick, onChange, others }: AttackTypesProps): JSX.Element {
  const current = currentPick(pick).pick;
  const { offers, full } = attackOffers(pick, others);
  return (
    <TypeButtons
      legend="Attacks"
      about="attacks"
      help={
        <>
          <p>Choose up to four. Its own types fill the slots left over.</p>
          <p>
            {others
              ? 'A green number is how many more type combinations your team would cover with it.'
              : 'A green number is how many good matchups one would add, and a red one how many bad matchups it would fix.'}
          </p>
        </>
      }
      types={attackChoices(pick)}
      omitted={[current.type1, current.type2].filter((name) => name !== null)}
      chosen={extraAttacks(current)}
      offers={offers}
      full={full}
      onToggle={(name) => {
        onChange(toggleAttack(current, name));
      }}
    />
  );
}
