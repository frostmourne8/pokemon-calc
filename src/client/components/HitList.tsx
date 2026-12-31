import type { JSX } from 'preact';
import { formatTimes } from '../../shared/format';
import type { Pokemon } from '../../shared/pokemon';
import { pokemonTypes } from '../../shared/pokemon';
import { findAttack } from '../pokedex/attacks';
import type { Hit } from '../state/battles';
import { gameAttacks } from '../state/pick-attacks';
import { weakNotes } from '../state/weak-attacks';
import { AttackFacts, attackFacts } from './AttackFacts';
import styles from './HitList.module.css';
import { Tip, useTip } from './Tip';
import { TypeChip } from './TypeChip';

interface HitChipProps {
  readonly hit: Hit;
  readonly own: boolean;
  /** What is weak about it, if it is. */
  readonly weakness: string | undefined;
}

/** An attack with what it does here, and what else it does for whoever points at it. */
function HitChip({ hit: { type, name, multiplier }, own, weakness }: HitChipProps): JSX.Element {
  const { open, handlers } = useTip();
  const notes = weakness === undefined ? [] : [weakness];
  const attack = gameAttacks.value && name !== null ? findAttack(gameAttacks.value, name) : null;
  return (
    <li
      aria-description={attack ? [`${attackFacts(attack)}.`, attack.about, ...notes].join(' ') : undefined}
      {...(attack ? handlers : {})}
    >
      <TypeChip
        type={type}
        outlined={!own}
        text={`${name ?? type.label} ${formatTimes(multiplier)}`}
        untitled={attack !== null}
        weak={weakness !== undefined}
      />
      {open && attack && (
        <Tip at={open}>
          <AttackFacts attack={attack} notes={notes} />
        </Tip>
      )}
    </li>
  );
}

interface HitListProps {
  readonly label: string;
  /** Whose attacks they are; those of its own types are filled in. */
  readonly source: Pokemon;
  readonly hits: readonly Hit[];
  /** Comes after the first few, which are what matters. */
  readonly rest?: { readonly text: string; readonly label: string; readonly hits: readonly Hit[] };
  /** What to say when the first are missing. */
  readonly none: string;
}

/** Attacks and how well they work, on one line where there is room. */
export function HitList({ label, source, hits, rest, none }: HitListProps): JSX.Element {
  const own = pokemonTypes(source);
  const weak = weakNotes(source);
  const chips = (list: readonly Hit[]): readonly JSX.Element[] =>
    list.map((hit, index) => <HitChip key={index} hit={hit} own={own.includes(hit.type)} weakness={hit.name === null ? undefined : weak.get(hit.name)} />);
  return (
    <div class={styles.line}>
      <span class={styles.label}>{label}</span>
      <div class={styles.hits}>
        {hits.length === 0 ? (
          <span>{none}</span>
        ) : (
          <ul class={styles.list} aria-label={label}>
            {chips(hits)}
          </ul>
        )}
        {rest && rest.hits.length > 0 && (
          <>
            <span class={styles.label}>{rest.text}</span>
            <ul class={styles.list} aria-label={rest.label}>
              {chips(rest.hits)}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
