import type { JSX } from 'preact';
import { rankTeam } from '../../shared/battle';
import { gradeOf } from '../../shared/grades';
import type { Pokemon } from '../../shared/pokemon';
import { pokemonTypes } from '../../shared/pokemon';
import { describeMatchup } from '../grade-text';
import { cutoffs, givenName, pickToPokemon, team } from '../state/picks';
import { Section } from './Results';
import styles from './TeamPicks.module.css';
import { TypeChip } from './TypeChip';

/** Team members that are good matchups, best first; nothing when no member has a type. */
export function TeamPicks({ opponent }: { readonly opponent: Pokemon }): JSX.Element | null {
  const members = team.value.flatMap((member) => {
    const pokemon = pickToPokemon(member);
    return pokemon ? [{ pokemon, name: givenName(member) }] : [];
  });
  if (members.length === 0) return null;
  const good = rankTeam(
    members.map(({ pokemon }) => pokemon),
    opponent,
  ).flatMap(({ memberIndex, summary: { usedEdge } }) => {
    const member = members[memberIndex];
    const grade = gradeOf(usedEdge, cutoffs.value);
    if (!member || (grade !== 'good' && grade !== 'very-good')) return [];
    return [{ ...member, memberIndex, details: describeMatchup(grade, usedEdge) }];
  });
  return (
    <Section title="From your team">
      {good.length === 0 ? (
        <p>No one on your team is a good matchup at these cutoffs.</p>
      ) : (
        <ul class={styles.members} aria-label="Good matchups on your team">
          {good.map(({ memberIndex, name, pokemon, details }) => (
            <li key={memberIndex} class={styles.member}>
              <span class={styles.who}>
                {name !== null && <strong class={styles.name}>{name}</strong>}
                {pokemonTypes(pokemon).map((type) => (
                  <TypeChip key={type.name} type={type} />
                ))}
              </span>
              <span>{details}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
