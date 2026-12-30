import type { JSX } from 'preact';
import type { Pokemon } from '../../shared/pokemon';
import { pokemonTypes } from '../../shared/pokemon';
import { memberLabel, team } from '../state/picks';
import { pickToPokemon } from '../state/pick-attacks';
import { swapChanges } from '../state/team-coverage';
import { NamePill } from './NamePill';
import styles from './ReplaceMember.module.css';
import { Section } from './Results';
import { Sprite } from './Sprite';

const ART_SIZE = 40;

/** "+6", "−1" or "0". */
function signed(change: number): string {
  if (change === 0) return '0';
  return change > 0 ? `+${change}` : `\u2212${-change}`;
}

function changeClass(change: number): string | undefined {
  if (change === 0) return undefined;
  return change > 0 ? styles.gain : styles.loss;
}

interface ReplaceMemberProps {
  /** Who would join. */
  readonly pokemon: Pokemon;
  /** The place whose preview stays, or null. */
  readonly pinned: number | null;
  readonly onPin: (position: number | null) => void;
  readonly onPoint: (position: number | null) => void;
  readonly onReplace: (position: number) => void;
}

/** What the team would gain or lose by each member making way, to preview and choose from. */
export function ReplaceMember(props: ReplaceMemberProps): JSX.Element {
  const { pokemon, pinned, onPin, onPoint, onReplace } = props;
  const changes = swapChanges(pokemon);
  return (
    <Section title="Replace a member">
      <ul class={styles.members}>
        {team.value.map((member, index) => {
          const { all, common } = changes[index] ?? { all: 0, common: 0 };
          const name = memberLabel(member);
          const scored = pickToPokemon(member);
          return (
            <li
              key={index}
              class={`${styles.member} ${pinned === index ? styles.pinned : ''}`}
              onMouseEnter={() => {
                onPoint(index);
              }}
              onMouseLeave={() => {
                onPoint(null);
              }}
            >
              <button
                type="button"
                class={styles.preview}
                aria-label={`${name} ${signed(all)} total, ${signed(common)} common`}
                aria-pressed={pinned === index}
                onClick={() => {
                  // Touch counts as pointing until something else is touched, which would outlast this.
                  onPoint(null);
                  onPin(pinned === index ? null : index);
                }}
              >
                <span class={styles.art}>
                  {member.species !== undefined && <Sprite id={member.species} size={ART_SIZE} />}
                </span>
                <span class={styles.name}>
                  <NamePill name={name} types={scored ? pokemonTypes(scored) : []} />
                  <span class={styles.change}>
                    <span>
                      <strong class={changeClass(all)}>{signed(all)}</strong> total
                    </span>
                    <span>
                      <strong class={changeClass(common)}>{signed(common)}</strong> common
                    </span>
                  </span>
                </span>
              </button>
              <button
                type="button"
                aria-label={`Replace ${name}`}
                onClick={() => {
                  onReplace(index);
                }}
              >
                Replace
              </button>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
