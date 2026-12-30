import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { pokemonTypes } from '../../shared/pokemon';
import type { AttackLine, SuggestOptions } from '../pokedex/teammates';
import { suggestAttacks } from '../pokedex/teammates';
import { givenName, suggestExtras, team, updateTeamMember } from '../state/picks';
import { kindOf, noGaps, pairingName } from '../suggestion-text';
import { AttackOffer } from './AttackOffer';
import { NamePill } from './NamePill';
import { Sprite } from './Sprite';
import { ListHeading } from './ListHeading';
import styles from './Suggestions.module.css';

const ART_SIZE = 44;

/** The name it has in the team list. */
function nameInTeam(index: number): string {
  const member = team.value[index];
  return (member && givenName(member)) ?? `Pokémon ${index + 1}`;
}

interface SuggestedAttacksProps {
  readonly options: SuggestOptions;
  /** Changes when the members in `options` do. */
  readonly teamKey: string;
}

/** Attacks for those on the team that would make it cover more. */
export function SuggestedAttacks({ options, teamKey }: SuggestedAttacksProps): JSX.Element {
  const [status, setStatus] = useState<string | null>(null);
  const { members, cutoffs, game, goal, maxLevel, required } = options;
  const { gapCount, canCover, lines } = useMemo(
    () => suggestAttacks(options),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- teamKey stands for members
    [teamKey, cutoffs, game, goal, maxLevel, required],
  );
  const kind = kindOf(goal);
  if (members.length === 0) return <p>Add a Pokémon to your team to see attacks for it.</p>;

  /** Why there is nothing to suggest. */
  function emptyText(): string {
    if (gapCount === 0) return noGaps(options);
    const limit = suggestExtras.value ? 'at this cutoff' : 'without extra attacks';
    if (!required) return `No attack for your team adds any ${kind}coverage ${limit}.`;
    return canCover
      ? `No attack that covers ${pairingName(required)} adds any ${kind}coverage.`
      : `No attack for your team covers ${pairingName(required)} ${limit}.`;
  }

  function renderLine({ index, offers }: AttackLine): JSX.Element | null {
    const name = nameInTeam(index);
    const member = team.value[index];
    const pokemon = members.find((scored) => scored.index === index)?.pokemon;
    if (!member || !pokemon) return null;
    const { species } = member;
    const types = pokemonTypes(pokemon);
    return (
      <li key={index} class={styles.attackLine}>
        <div class={styles.part}>
          {species !== undefined && <Sprite id={species} size={ART_SIZE} />}
          <NamePill name={name} types={types} />
        </div>
        <ul class={styles.offers} aria-label={`Attacks for ${name}`}>
          {offers.map((offer) => (
            <AttackOffer
              key={offer.added.map((type) => type.name).join()}
              offer={offer}
              member={member}
              name={name}
              ownTypes={types}
              onChoose={(next, added) => {
                updateTeamMember(index, next);
                setStatus(`Added ${added} to ${name}.`);
              }}
            />
          ))}
        </ul>
      </li>
    );
  }

  return (
    <>
      <ListHeading required={required} status={status} />
      {lines.length === 0 ? (
        <p>{emptyText()}</p>
      ) : (
        <ul aria-label="Suggested attacks">{lines.map(renderLine)}</ul>
      )}
    </>
  );
}
