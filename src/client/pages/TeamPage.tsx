import { computed } from '@preact/signals';
import type { JSX } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { pairingCoverage, uniqueCounts } from '../../shared/team';
import { AttacksUsed } from '../components/AttacksUsed';
import { CoverageGrid } from '../components/CoverageGrid';
import { MatchupNote } from '../components/MatchupNote';
import { PairingList } from '../components/PairingList';
import { PokemonPicker } from '../components/PokemonPicker';
import { Prompt, Section } from '../components/Results';
import { Sprite } from '../components/Sprite';
import { Suggestions } from '../components/Suggestions';
import { TeamFile } from '../components/TeamFile';
import { TypePlate } from '../components/TypePlate';
import { byLines } from '../pokedex/pokedex';
import type { TeamMember } from '../state/picks';
import {
  addTeamMember,
  common,
  coverageSquare,
  cutoffs,
  editMember,
  game,
  givenName,
  MAX_NAME_LENGTH,
  MAX_TEAM,
  memberLabel,
  pairings,
  pickToPokemon,
  previewedMember,
  removeTeamMember,
  team,
  updateTeamMember,
} from '../state/picks';
import styles from './TeamPage.module.css';
import ui from './pages.module.css';

const ART_SIZE = 44;

interface UniqueCount {
  readonly all: number;
  readonly common: number;
}

/** For each place in the team, the squares only that member covers; null when it can't be scored. */
function uniqueByMember(picks: readonly TeamMember[]): readonly (UniqueCount | null)[] {
  const members = picks.map(pickToPokemon);
  const scored = members.filter((pokemon) => pokemon !== null);
  const coverage = pairingCoverage(scored, cutoffs.value, pairings.value);
  const all = uniqueCounts(coverage, scored.length);
  const commonOnly = uniqueCounts(
    coverage.filter(({ pairing }) => common.value.has(pairing)),
    scored.length,
  );
  return members.map((pokemon) => {
    if (!pokemon) return null;
    const index = scored.indexOf(pokemon);
    return { all: all[index] ?? 0, common: commonOnly[index] ?? 0 };
  });
}

const uniqueNow = computed(() => uniqueByMember(team.value));
/** The same with the suggestion being pointed at, if any. */
const uniquePreview = computed(() =>
  previewedMember.value ? uniqueByMember([...team.value, previewedMember.value]) : uniqueNow.value,
);

interface UniqueProps {
  /** The member's place in the team. */
  readonly index: number;
  readonly name: string;
}

/** How many squares only this member covers, and what a suggestion would make of it. */
function Unique({ index, name }: UniqueProps): JSX.Element | null {
  const now = uniqueNow.value[index];
  const next = uniquePreview.value[index];
  if (!now || !next) return null;
  return (
    <span class={styles.unique} title={`Squares that only ${name} covers`}>
      {next.all === now.all ? (
        <>
          <span>
            <strong>{now.all}</strong> unique
          </span>
          <small>{`${now.common} common`}</small>
        </>
      ) : (
        <>
          <span class={styles.preview}>
            {`${now.all} → `}
            <strong>{next.all}</strong>
          </span>
          <small>unique</small>
        </>
      )}
    </span>
  );
}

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
  const pokemon = pickToPokemon(pick);
  const name = givenName(pick) ?? `Pokémon ${number}`;
  const nameInputId = useId();
  const typesId = useId();
  return (
    <li class={styles.member}>
      <div class={styles.memberHeader}>
        {/* A shortcut for the button below, which is the one for keyboards and screen readers. */}
        <h2
          tabIndex={-1}
          class={pokemon ? styles.clickable : undefined}
          onClick={pokemon ? onToggleHighlight : undefined}
        >
          {pick.species !== undefined && <Sprite id={pick.species} size={ART_SIZE} />}
          {name}
        </h2>
        <Unique index={number - 1} name={name} />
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
      {pokemon ? (
        <button
          type="button"
          class={styles.plate}
          aria-label={`Highlight ${name}`}
          aria-describedby={typesId}
          aria-pressed={highlighted}
          onClick={onToggleHighlight}
        >
          <span id={typesId}>
            <TypePlate pick={pick} />
          </span>
        </button>
      ) : (
        <TypePlate pick={pick} />
      )}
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
            showPlate={false}
            onChange={(next) => {
              onChange(editMember(pick, next));
            }}
          />
        </>
      ) : (
        <AttacksUsed pokemon={pokemon} />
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

  const uncoveredCommons = pairingCoverage(
    members.map((member) => member.pokemon),
    cutoffs.value,
    [...common.value],
  )
    .filter(({ memberIndexes }) => memberIndexes.length === 0)
    .map(({ pairing }) => pairing);
  return (
    <>
      <Section title="Coverage">
        <CoverageGrid members={members} />
        <MatchupNote />
      </Section>
      <Section title="Uncovered commons">
        <PairingList label="Uncovered commons" pairings={byLines(uncoveredCommons, game.value)} chosen={coverageSquare} />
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
    <div class={ui.workspace}>
      <h1>Team</h1>
      <TeamFile
        onReplaced={() => {
          setEditing(null);
          setHighlighted([]);
        }}
      />
      <div class={`${ui.split} ${ui.columns}`}>
        <div class={`${styles.team} ${ui.column}`}>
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
        <div class={`${styles.panels} ${ui.spread}`}>
          <div class={`${ui.results} ${ui.column}`}>
            <Coverage highlighted={highlighted} />
          </div>
          <div class={`${ui.results} ${ui.column}`}>
            <Suggestions />
          </div>
        </div>
      </div>
    </div>
  );
}
