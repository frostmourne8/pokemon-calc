import type { JSX } from 'preact';
import { MAX_ATTACKS } from '../../shared/pokemon';
import { toType } from '../../shared/types';
import type { AttackDetails } from '../pokedex/attacks';
import { powerText } from '../pokedex/attacks';
import type { Pick } from '../state/picks';
import { chooseMove, toMove } from '../state/real-attacks';
import styles from './AttackSearch.module.css';
import { ResultName, SearchBox } from './SearchBox';
import { TypeChip } from './TypeChip';

interface AttackSearchProps {
  /** As it is in the chosen game. */
  readonly pick: Pick;
  readonly details: AttackDetails;
  readonly onChange: (pick: Pick) => void;
}

/** Adds an attack that a Pokémon can have, by name. */
export function AttackSearch({ pick, details, onChange }: AttackSearchProps): JSX.Element {
  const { moveset = [] } = pick;
  const full = moveset.length >= MAX_ATTACKS;
  const byName = new Map(
    details.sections.flatMap(({ attacks }) => attacks.map(({ attack }) => [attack.name, attack] as const)),
  );
  return (
    <SearchBox
      label="Find an attack"
      listLabel="Attacks found"
      placeholder={full ? 'It has used all four' : 'Such as Tackle'}
      items={[...byName.values()].filter(({ name }) => !moveset.some((move) => move.name === name))}
      disabled={full}
      none="No other attack it can learn has that in its name."
      renderResult={(attack) => (
        <>
          <ResultName>{attack.name}</ResultName>
          <span class={styles.power}>{powerText(attack)}</span>
          {attack.type !== null && (
            <TypeChip
              type={toType(attack.type)}
              outlined={attack.type !== pick.type1 && attack.type !== pick.type2}
            />
          )}
        </>
      )}
      onChoose={(attack) => {
        onChange(chooseMove(pick, toMove(attack)));
      }}
    />
  );
}
