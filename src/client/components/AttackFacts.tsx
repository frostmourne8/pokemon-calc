import type { JSX } from 'preact';
import { toType } from '../../shared/types';
import type { Attack } from '../pokedex/attacks';
import { powerText } from '../pokedex/attacks';
import styles from './AttackFacts.module.css';

/** The type and power of an attack. */
export function attackFacts(attack: Attack): string {
  return [attack.type && toType(attack.type).label, powerText(attack)].filter((fact) => fact !== null).join(', ');
}

interface AttackFactsProps {
  readonly attack: Attack;
  /** To say first, where it isn't clear which attack it is. */
  readonly name?: string;
  /** More to say than what it does. */
  readonly notes?: readonly string[];
}

/** What an attack does, for in a `Tip`. */
export function AttackFacts({ attack, name, notes = [] }: AttackFactsProps): JSX.Element {
  const facts = attackFacts(attack);
  return (
    <>
      <strong class={styles.facts}>{name === undefined ? facts : `${name}: ${facts}`}</strong>
      {[attack.about, ...notes].map((note) => (
        <span key={note} class={styles.fact}>
          {note}
        </span>
      ))}
    </>
  );
}
