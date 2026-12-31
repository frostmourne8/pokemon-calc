import type { JSX } from 'preact';
import { useId } from 'preact/hooks';
import type { Pokemon } from '../../shared/pokemon';
import { AllTypes, toType } from '../../shared/types';
import type { Attack, AttackDetails, AttackSection, Learned } from '../pokedex/attacks';
import { powerText } from '../pokedex/attacks';
import type { AttackOffers, Offer } from '../state/attack-offers';
import { attackOffers, helps, NOTHING, offerLabel } from '../state/attack-offers';
import type { Pick } from '../state/picks';
import { chosenMaxLevel, currentPick } from '../state/picks';
import { canChoose, chooseMove, countsByType, isBeyond, toMove } from '../state/real-attacks';
import { AttackSearch } from './AttackSearch';
import { SeenSlots } from './AttackSlots';
import styles from './LearnedAttacks.module.css';
import { Help } from './Help';
import { Section } from './Results';
import { Tip, useTip } from './Tip';
import { TypeChip } from './TypeChip';

interface AttackTableProps {
  readonly section: AttackSection;
  readonly usesCooldown: boolean;
  /** As it is in the chosen game. */
  readonly pick: Pick;
  readonly offers: AttackOffers;
  readonly seen: boolean;
  readonly onChange: (pick: Pick) => void;
}

/** What it would change, which is nothing for a status move; null when it can't be chosen. */
function offerOf(attack: Attack, { offers, offerFor }: AttackOffers): Offer | null {
  if (attack.type === null || !countsByType(attack)) return NOTHING;
  return offers.has(attack.type) ? offerFor(attack.type, attack.name) : null;
}

interface AttackNameProps {
  readonly attack: Attack;
  readonly offer: Offer | null;
  readonly chosen: boolean;
  /** Learned after the max level. */
  readonly beyond: boolean;
  readonly disabled: boolean;
  readonly onChoose: () => void;
}

/** A button over the whole row, where the attack can be chosen. */
function AttackName({ attack, offer, chosen, beyond, disabled, onChoose }: AttackNameProps): JSX.Element {
  if (offer === null) return <>{attack.name}</>;
  return (
    <button
      type="button"
      class={styles.choose}
      aria-label={beyond ? `${attack.name}, after the max level` : offerLabel(attack.name, offer)}
      aria-description={attack.about}
      aria-pressed={chosen}
      disabled={disabled}
      onClick={onChoose}
    >
      {attack.name}
    </button>
  );
}

interface AttackRowProps extends Omit<AttackTableProps, 'section'> {
  readonly learned: Learned;
}

function AttackRow({ learned, usesCooldown, pick, offers, seen, onChange }: AttackRowProps): JSX.Element {
  const { attack, how, level, note } = learned;
  const { type, name, about } = attack;
  const { open, handlers } = useTip();
  const beyond = !seen && isBeyond(level);
  const offer = beyond ? NOTHING : offerOf(attack, offers);
  const move = toMove(attack);
  const chosen = pick.moveset?.some((one) => one.name === name) ?? false;
  return (
    <tr class={chosen ? styles.chosen : beyond ? styles.beyond : undefined} {...handlers}>
      <td class={styles.how}>{how}</td>
      <td class={styles.name} aria-description={offer === null ? about : undefined}>
        <AttackName
          attack={attack}
          offer={offer}
          chosen={chosen}
          beyond={beyond}
          disabled={!canChoose(pick, move) || (beyond && !chosen)}
          onChoose={() => {
            onChange(chooseMove(pick, move));
          }}
        />
        {note !== null && <small class={styles.note}>{note}</small>}
        {open && <Tip at={open}>{about}</Tip>}
      </td>
      <td class={styles.offer}>
        {offer !== null && offer.good > 0 && <span class={styles.good}>{`+${offer.good}`}</span>}
        {offer !== null && offer.fixed > 0 && <span class={styles.fixed}>{`\u2212${offer.fixed}`}</span>}
      </td>
      <td class={styles.type}>
        {type === null ? (
          '—'
        ) : (
          <TypeChip type={toType(type)} outlined={type !== pick.type1 && type !== pick.type2} />
        )}
      </td>
      <td class={attack.kind === 'status' ? styles.status : styles.power}>{powerText(attack)}</td>
      <td class={styles.uses} data-unit={usesCooldown ? undefined : 'PP'}>
        {usesCooldown ? `${attack.uses} s` : attack.uses}
      </td>
    </tr>
  );
}

function AttackTable({ section, ...props }: AttackTableProps): JSX.Element {
  return (
    <table class={styles.table} aria-label={section.title}>
      <thead>
        <tr>
          <th scope="col">How</th>
          <th scope="col">Attack</th>
          <th scope="col">What it would change</th>
          <th scope="col">Type</th>
          <th scope="col">Power</th>
          <th scope="col" class={styles.uses}>{props.usesCooldown ? 'Wait' : 'PP'}</th>
        </tr>
      </thead>
      <tbody>
        {section.attacks.map((learned) => (
          <AttackRow key={`${learned.how} ${learned.attack.name}`} learned={learned} {...props} />
        ))}
      </tbody>
    </table>
  );
}

/** Every type can be chosen, with nothing to say about it. */
const NO_OFFERS: AttackOffers = {
  offers: new Map(AllTypes.map(({ name }) => [name, NOTHING])),
  offerFor: () => NOTHING,
  full: true,
};

function SeenHelp(): JSX.Element {
  return (
    <Help about="attacks it has used">
      <p>
        Until you know better, it counts as having attacks of its own types. Choose those you see it use, to count
        them too.
      </p>
      <p>Once it has used four, only those count.</p>
    </Help>
  );
}

interface LearnedAttacksProps {
  readonly details: AttackDetails;
  readonly pick: Pick;
  readonly onChange: (pick: Pick) => void;
  /** The rest of its team: for a shorter version whose numbers are for the team as a whole. */
  readonly others?: readonly Pokemon[] | undefined;
  /** For an opponent: just to mark what it has used, whatever the max level. */
  readonly seen?: boolean;
}

/** Every attack a real Pokémon can have, by how it learns it, to choose from. What is open stays open for the next one. */
export function LearnedAttacks({ details, pick, onChange, others, seen = false }: LearnedAttacksProps): JSX.Element {
  const groupId = useId();
  const short = seen || others !== undefined;
  const current = currentPick(pick).pick;
  const offers = seen ? NO_OFFERS : attackOffers(pick, others);
  return (
    <Section
      title={seen ? 'Attacks it has used' : short ? 'Attacks' : 'Attacks it learns'}
      help={
        seen ? (
          <SeenHelp />
        ) : (
          <Help about={short ? 'attacks' : 'attacks it learns'}>
            <p>Choose an attack to try it, or again to take it out. Point at it or tap it to see what it does.</p>
            <p>
              {short
                ? 'A green number is how many more type combinations your team would cover with it.'
                : 'A green number is how many good matchups it would add, and a red one how many bad matchups it would fix.'}{' '}
              One that is too weak adds nothing, whatever its type.
            </p>
            <p>
              Once you have chosen all four, take one out to add a status move or an attack of another type.
            </p>
            {chosenMaxLevel.value !== null && <p>Faded ones come after the max level.</p>}
          </Help>
        )
      }
    >
      {seen && (
        <>
          <AttackSearch pick={current} details={details} onChange={onChange} />
          <SeenSlots pick={current} details={details} onChange={onChange} />
        </>
      )}
      {details.sections.map((section, index) => {
        const helpful = section.attacks.filter(({ attack, level }) => {
          const offer = offerOf(attack, offers);
          return offer !== null && helps(offer) && !isBeyond(level);
        }).length;
        return (
        <details
          key={section.title}
          class={short ? `${styles.ways} ${styles.short}` : styles.ways}
          // Where there is little room, opening one closes the others.
          {...(short ? { name: groupId } : { open: index === 0 })}
        >
          <summary>
            {section.title} <span class={styles.count}>{section.attacks.length}</span>
            {(!offers.full || helpful > 0) && (
                <span class={helpful > 0 ? styles.helpful : `${styles.helpful} ${styles.noHelp}`}>
                  {helpful > 0 ? `${helpful} would help` : 'none help'}
                </span>
              )}
          </summary>
          <div class={styles.columns}>
            <AttackTable
              section={section}
              usesCooldown={details.usesCooldown}
              pick={current}
              offers={offers}
              seen={seen}
              onChange={onChange}
            />
          </div>
        </details>
        );
      })}
    </Section>
  );
}
