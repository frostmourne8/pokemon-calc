import type { JSX } from 'preact';
import type { AttackUpgrade } from '../../shared/suggestions';
import type { Type } from '../../shared/types';
import { toType } from '../../shared/types';
import { findAttack } from '../pokedex/attacks';
import type { Move } from '../state/moveset';
import type { TeamMember } from '../state/picks';
import { suggestExtras, suggestionGoal, withAttackTypes } from '../state/picks';
import { gameAttacks, howToLearn, withLearned, withRealAttacks } from '../state/pick-attacks';
import { AttackFacts, attackFacts } from './AttackFacts';
import { SuggestionCounts } from './SuggestionCounts';
import styles from './Suggestions.module.css';
import { Tip, useTip } from './Tip';
import { TypeChip } from './TypeChip';

const label = ({ type, name }: Move): string => name ?? (type ? toType(type).label : '');

interface Change {
  readonly next: TeamMember;
  readonly added: readonly Move[];
  /** The names of what makes way. */
  readonly gone: readonly string[];
}

/** What a member would have with the offer: real attacks where they are known, or else types. */
function changeFor(member: TeamMember, { attacks, added, dropped }: AttackUpgrade): Change {
  const types = attacks.map(({ name }) => name);
  const before = withRealAttacks(member).moveset;
  if (!before) {
    return {
      next: { ...member, ...withAttackTypes(member, types) },
      added: added.map((type): Move => ({ type: type.name, name: null })),
      gone: dropped.map((type) => type.label),
    };
  }
  const next = { ...member, ...withLearned(member, types, suggestExtras.value) };
  const after = next.moveset ?? [];
  const isIn = (moves: readonly Move[], move: Move): boolean => moves.some(({ name }) => name === move.name);
  return {
    next,
    added: after.filter((move) => !isIn(before, move)),
    gone: before.filter((move) => !isIn(after, move)).map(label),
  };
}

interface AttackOfferProps {
  readonly offer: AttackUpgrade;
  readonly member: TeamMember;
  /** What the member is called in the team list. */
  readonly name: string;
  readonly ownTypes: readonly Type[];
  readonly onChoose: (next: TeamMember, added: string) => void;
}

/** One or more attacks to give to someone on the team, with what that would do. */
export function AttackOffer({ offer, member, name, ownTypes, onChoose }: AttackOfferProps): JSX.Element {
  const { open, handlers } = useTip();
  const { next, added, gone } = changeFor(member, offer);
  const names = added.map(label).join(' and ');
  const instead = gone.length > 0 ? `instead of ${gone.join(' and ')}` : null;
  const known = added.flatMap((move) => {
    const attack = gameAttacks.value && move.name !== null ? findAttack(gameAttacks.value, move.name) : null;
    return attack ? [attack] : [];
  });
  return (
    <li>
      <button
        type="button"
        class={styles.offer}
        aria-label={`Add ${names} to ${name}${instead === null ? '' : ` ${instead}`}, covers ${offer.filled} more, ${offer.common} common`}
        aria-description={
          known.length > 0
            ? known.map((attack) => `${attack.name}: ${attackFacts(attack)}. ${attack.about}`).join(' ')
            : undefined
        }
        {...handlers}
        // A tap chooses it.
        onPointerUp={undefined}
        onClick={() => {
          onChoose(next, names);
        }}
      >
        <span class={styles.offerTypes}>
          {added.map((move) => {
            const how = move.name === null ? null : howToLearn(member, move.name, suggestExtras.value);
            return (
              move.type && (
                <span key={label(move)} class={styles.offerType}>
                  <TypeChip
                    type={toType(move.type)}
                    outlined={!ownTypes.some((type) => type.name === move.type)}
                    text={label(move)}
                    untitled
                  />
                  {how !== null && <small>{how}</small>}
                </span>
              )
            );
          })}
        </span>
        <span class={styles.offerCounts}>
          <SuggestionCounts fill={offer} goal={suggestionGoal.value} />
        </span>
        {added.length > 1 && <small>Best together</small>}
        {instead !== null && <small>{instead}</small>}
      </button>
      {open && known.length > 0 && (
        <Tip at={open}>
          {known.map((attack) => (
            <AttackFacts key={attack.name} attack={attack} {...(known.length > 1 ? { name: attack.name } : {})} />
          ))}
        </Tip>
      )}
    </li>
  );
}
