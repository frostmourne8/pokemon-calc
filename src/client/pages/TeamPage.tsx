import type { JSX } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { teamSummary } from '../../shared/team';
import { AttacksUsed } from '../components/AttacksUsed';
import { CoverageGrid } from '../components/CoverageGrid';
import { CutoffControls } from '../components/CutoffControls';
import { PokemonPicker } from '../components/PokemonPicker';
import { Prompt, Section } from '../components/Results';
import { Sprite } from '../components/Sprite';
import { SuggestedTeammates } from '../components/SuggestedTeammates';
import { TeamFile } from '../components/TeamFile';
import { TypeList } from '../components/TypeList';
import { TypePlate } from '../components/TypePlate';
import type { TeamMember } from '../state/picks';
import {
  addTeamMember,
  chart,
  cutoffs,
  editMember,
  givenName,
  MAX_NAME_LENGTH,
  MAX_TEAM,
  memberLabel,
  pickToPokemon,
  removeTeamMember,
  team,
  updateTeamMember,
} from '../state/picks';
import styles from './TeamPage.module.css';
import ui from './pages.module.css';

const ART_SIZE = 44;

interface MemberProps {
  readonly number: number;
  readonly pick: TeamMember;
  readonly editing: boolean;
  readonly highlighted: boolean;
  readonly onToggleHighlight: () => void;
  readonly onToggleEditing: () => void;
  readonly onChange: (pick: TeamMember) => void;
  readonly onRemove: () => void;
}

function Member(props: MemberProps): JSX.Element {
  const { number, pick, editing, highlighted, onChange } = props;
  const { onToggleHighlight, onToggleEditing, onRemove } = props;
  const hasType = pick.type1 !== null;
  const name = givenName(pick) ?? `Pokémon ${number}`;
  const nameInputId = useId();
  return (
    <li class={styles.member}>
      <div class={styles.memberHeader}>
        <h2 tabIndex={-1}>
          {pick.species !== undefined && <Sprite id={pick.species} size={ART_SIZE} />}
          {name}
        </h2>
        <button
          type="button"
          class={styles.highlight}
          aria-label={`Highlight ${name}`}
          aria-pressed={highlighted && hasType}
          disabled={!hasType}
          onClick={onToggleHighlight}
        >
          Highlight
        </button>
        <button
          type="button"
          aria-label={editing ? `Done with ${name}` : `Edit ${name}`}
          onClick={onToggleEditing}
        >
          {editing ? 'Done' : 'Edit'}
        </button>
        <button type="button" aria-label={`Remove ${name}`} onClick={onRemove}>
          Remove
        </button>
      </div>
      {editing ? (
        <>
          <div class={ui.field}>
            <label for={nameInputId}>Name (optional)</label>
            <input
              id={nameInputId}
              type="text"
              autocomplete="off"
              maxLength={MAX_NAME_LENGTH}
              value={pick.name ?? ''}
              onInput={(event) => {
                onChange({ ...pick, name: event.currentTarget.value });
              }}
            />
          </div>
          <PokemonPicker
            label={name}
            pick={pick}
            onChange={(next) => {
              onChange(editMember(pick, next));
            }}
          />
        </>
      ) : (
        <>
          <TypePlate pick={pick} />
          <AttacksUsed pokemon={pickToPokemon(pick)} />
        </>
      )}
    </li>
  );
}

function Coverage({ highlighted }: { readonly highlighted: readonly number[] }): JSX.Element {
  // Members without a type can't be scored; keep each one's place in the team for its number.
  const members = team.value.flatMap((pick, index) => {
    const pokemon = pickToPokemon(pick);
    if (pokemon === null) return [];
    return [{ pokemon, label: memberLabel(pick), highlighted: highlighted.includes(index) }];
  });
  if (team.value.length === 0) return <Prompt>Add a Pokémon to see your team&apos;s coverage</Prompt>;
  if (members.length === 0) return <Prompt>Pick a type to see your team&apos;s coverage</Prompt>;

  const { uncovered } = teamSummary(
    members.map((member) => member.pokemon),
    cutoffs.value,
    chart.value,
  );
  return (
    <>
      <Section title="Coverage">
        <CoverageGrid members={members} />
        <CutoffControls showLower={false} />
      </Section>
      <Section title="Uncovered single types">
        <TypeList label="Uncovered types" types={uncovered} />
      </Section>
    </>
  );
}

export function TeamPage(): JSX.Element {
  const [editing, setEditing] = useState<number | null>(null);
  const [highlighted, setHighlighted] = useState<readonly number[]>([]);
  const listRef = useRef<HTMLOListElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  /** The member to focus once the list has re-rendered, so keyboard users keep their place. */
  const focusNextRef = useRef<number | null>(null);
  const size = team.value.length;

  useEffect(() => {
    if (focusNextRef.current === null) return;
    const headings = listRef.current?.querySelectorAll('h2');
    const heading = headings?.[Math.min(focusNextRef.current, size - 1)];
    (heading ?? addButtonRef.current)?.focus();
    focusNextRef.current = null;
  }, [size]);

  function remove(index: number): void {
    focusNextRef.current = index;
    removeTeamMember(index);
    setHighlighted((current) =>
      current.filter((i) => i !== index).map((i) => (i > index ? i - 1 : i)),
    );
    setEditing((current) => {
      if (current === null || current === index) return null;
      return current > index ? current - 1 : current;
    });
  }

  function toggleHighlight(index: number): void {
    setHighlighted((current) =>
      current.includes(index) ? current.filter((i) => i !== index) : [...current, index],
    );
  }

  return (
    <>
      <h1>Team</h1>
      <TeamFile
        onReplaced={() => {
          setEditing(null);
          setHighlighted([]);
        }}
      />
      <div class={ui.split}>
        <div class={styles.team}>
          <ol ref={listRef} class={styles.members} aria-label="Team members">
            {team.value.map((pick, index) => (
              <Member
                key={index}
                number={index + 1}
                pick={pick}
                editing={editing === index}
                highlighted={highlighted.includes(index)}
                onToggleHighlight={() => {
                  toggleHighlight(index);
                }}
                onToggleEditing={() => {
                  setEditing(editing === index ? null : index);
                }}
                onChange={(next) => {
                  updateTeamMember(index, next);
                }}
                onRemove={() => {
                  remove(index);
                }}
              />
            ))}
          </ol>
          <button
            ref={addButtonRef}
            type="button"
            disabled={size >= MAX_TEAM}
            onClick={() => {
              focusNextRef.current = size;
              setEditing(size);
              addTeamMember();
            }}
          >
            Add Pokémon
          </button>
        </div>
        <div class={styles.panels}>
          <div class={ui.results}>
            <Coverage highlighted={highlighted} />
          </div>
          <div class={ui.results}>
            <SuggestedTeammates />
          </div>
        </div>
      </div>
    </>
  );
}
