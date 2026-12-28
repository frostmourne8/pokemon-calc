import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { pokemonTypes } from '../../shared/pokemon';
import type { AttackUpgrade } from '../../shared/suggestions';
import type { AttackLine, SuggestOptions } from '../pokedex/teammates';
import { suggestAttacks } from '../pokedex/teammates';
import { givenName, team, updateTeamMember } from '../state/picks';
import { alreadyCovered, kindOf, pairingName, typeNames } from '../suggestion-text';
import { NamePill } from './NamePill';
import { Sprite } from './Sprite';
import { SuggestionCounts } from './SuggestionCounts';
import styles from './Suggestions.module.css';
import { TypeChip } from './TypeChip';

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
  const { members, cutoffs, game, goal, required } = options;
  const { gapCount, canCover, lines } = useMemo(
    () => suggestAttacks(options),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- teamKey stands for members
    [teamKey, cutoffs, game, goal, required],
  );
  const kind = kindOf(goal);
  if (members.length === 0) return <p>Add a Pokémon to your team to see attacks for it.</p>;

  /** Why there is nothing to suggest. */
  function emptyText(): string {
    if (gapCount === 0) return alreadyCovered(goal);
    if (!required) return `No attack for your team adds any ${kind}coverage at this cutoff.`;
    return canCover
      ? `No attack that covers ${pairingName(required)} adds any ${kind}coverage.`
      : `No attack for your team covers ${pairingName(required)} at this cutoff.`;
  }

  function renderOffer(offer: AttackUpgrade, index: number): JSX.Element {
    const { attacks, added, dropped, filled, common } = offer;
    const name = nameInTeam(index);
    const addedNames = typeNames(added, ' and ');
    const instead = dropped.length > 0 ? `instead of ${typeNames(dropped, ' and ')}` : null;
    return (
      <li key={addedNames}>
        <button
          type="button"
          class={styles.offer}
          aria-label={`Add ${addedNames} to ${name}${instead === null ? '' : ` ${instead}`}, covers ${filled} more, ${common} common`}
          onClick={() => {
            const member = team.value[index];
            if (!member) return;
            updateTeamMember(index, { ...member, attacks: attacks.map((attack) => attack.name) });
            setStatus(`Added ${addedNames} to ${name}.`);
          }}
        >
          <span class={styles.offerTypes}>
            {added.map((type) => (
              <TypeChip key={type.name} type={type} outlined />
            ))}
          </span>
          <span class={styles.offerCounts}>
            <SuggestionCounts fill={offer} goal={goal} />
          </span>
          {added.length > 1 && <small>Best together</small>}
          {instead !== null && <small>{instead}</small>}
        </button>
      </li>
    );
  }

  function renderLine({ index, offers }: AttackLine): JSX.Element {
    const name = nameInTeam(index);
    const species = team.value[index]?.species;
    const pokemon = members.find((member) => member.index === index)?.pokemon;
    return (
      <li key={index} class={styles.attackLine}>
        <div class={styles.part}>
          {species !== undefined && <Sprite id={species} size={ART_SIZE} />}
          <NamePill name={name} types={pokemon ? pokemonTypes(pokemon) : []} />
        </div>
        <ul class={styles.offers} aria-label={`Attacks for ${name}`}>
          {offers.map((offer) => renderOffer(offer, index))}
        </ul>
      </li>
    );
  }

  return (
    <>
      <p>{`Each number is how many more ${kind}type combinations your team would cover. Attacks you chose stay. Choose one to add it.`}</p>
      <p role="status" class={styles.status}>
        {status}
      </p>
      {lines.length === 0 ? (
        <p>{emptyText()}</p>
      ) : (
        <ul aria-label="Suggested attacks">{lines.map(renderLine)}</ul>
      )}
    </>
  );
}
