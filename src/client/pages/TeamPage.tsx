import { computed } from '@preact/signals';
import type { JSX } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { isGoodMatchup } from '../../shared/matchups';
import { pairingCoverage, uniqueCounts } from '../../shared/team';
import { pokemonTypes } from '../../shared/pokemon';
import { AddPokemon } from '../components/AddPokemon';
import { AttacksUsed } from '../components/AttacksUsed';
import { CoverageGrid, CoverageHelp } from '../components/CoverageGrid';
import { PairingList } from '../components/PairingList';
import { Section } from '../components/Results';
import { Suggestions } from '../components/Suggestions';
import { TeamAttacks } from '../components/TeamAttacks';
import { TeamPill } from '../components/TeamPill';
import { TypePlate } from '../components/TypePlate';
import { byLines } from '../pokedex/pokedex';
import type { AttacksState } from '../pokedex/use-attacks';
import { useAttacks } from '../pokedex/use-attacks';
import type { TeamMember } from '../state/picks';
import {
  chosenGame,
  coveragePairing,
  coverageSquare,
  cutoffs,
  editMember,
  game,
  givenName,
  importCount,
  MAX_NAME_LENGTH,
  MAX_TEAM,
  pokemonMember,
  previewedMember,
  removeTeamMember,
  team,
  common,
  chosenMaxLevel,
  pairings,
  updateTeamMember,
} from '../state/picks';
import { pickToPokemon, withRealAttacks } from '../state/pick-attacks';
import { scoredTeam } from '../state/team-coverage';
import styles from './TeamPage.module.css';
import ui from './pages.module.css';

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

/** For each place in the team, whether that member covers the chosen square. */
const covering = computed(() => {
  const chosen = coveragePairing.value;
  return team.value.map((pick) => {
    const pokemon = chosen && pickToPokemon(pick);
    return pokemon ? isGoodMatchup(pokemon, chosen, cutoffs.value) : false;
  });
});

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
          <span>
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
  readonly attacks: AttacksState;
  readonly editing: boolean;
  /** Whether to ask if it should really go. */
  readonly removing: boolean;
  readonly highlighted: boolean;
  readonly onToggleHighlight: () => void;
  readonly onToggleEditing: () => void;
  readonly onChange: (pick: TeamMember) => void;
  readonly onRemoving: (removing: boolean) => void;
  readonly onRemove: () => void;
}

interface HeaderButtonsProps {
  readonly name: string;
  readonly editing: boolean;
  readonly removing: boolean;
  readonly onToggleEditing: () => void;
  readonly onRemoving: (removing: boolean) => void;
  readonly onRemove: () => void;
}

const ICONS = {
  edit: 'M3 17l1-4L13.5 3.5a1.4 1.4 0 0 1 2 0l1 1a1.4 1.4 0 0 1 0 2L7 16zM11.5 5.5l3 3',
  done: 'M4 10.5l4 4l8-9',
  remove: 'M3.5 5.5h13M8 5.5v-2h4v2M5.5 5.5l.75 11h7.5l.75-11M8.5 8.5v5M11.5 8.5v5',
} as const;

function Icon({ name }: { readonly name: keyof typeof ICONS }): JSX.Element {
  return (
    <svg class={styles.icon} viewBox="0 0 20 20" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

/** Edits or removes a member. To be sure about removing, there are words in place of the icons. */
function HeaderButtons(props: HeaderButtonsProps): JSX.Element {
  const { name, editing, removing, onToggleEditing, onRemoving, onRemove } = props;
  const lastRef = useRef<HTMLButtonElement>(null);
  /** Whether the button pressed made way for another, which gets the focus. */
  const askedRef = useRef(false);
  useEffect(() => {
    if (!askedRef.current) return;
    askedRef.current = false;
    lastRef.current?.focus();
  }, [removing]);
  function ask(asking: boolean): void {
    askedRef.current = true;
    onRemoving(asking);
  }
  if (removing) {
    return (
      <div key="asking" class={`${styles.buttons} ${styles.words}`}>
        <button type="button" class={styles.confirm} aria-label={`Yes, remove ${name}`} onClick={onRemove}>
          Remove
        </button>
        {/* Where the icon was, so that pressing twice by accident keeps the member. */}
        <button
          ref={lastRef}
          type="button"
          aria-label={`Keep ${name}`}
          onClick={() => {
            ask(false);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') ask(false);
          }}
        >
          Keep
        </button>
      </div>
    );
  }
  const editLabel = editing ? `Done with ${name}` : `Edit ${name}`;
  return (
    <div key="actions" class={styles.buttons}>
      <button
        type="button"
        class={`${styles.iconButton} ${editing ? styles.editing : ''}`}
        aria-label={editLabel}
        title={editLabel}
        onClick={onToggleEditing}
      >
        <Icon name={editing ? 'done' : 'edit'} />
      </button>
      <button
        ref={lastRef}
        type="button"
        class={styles.iconButton}
        aria-label={`Remove ${name}`}
        title={`Remove ${name}`}
        onClick={() => {
          ask(true);
        }}
      >
        <Icon name="remove" />
      </button>
    </div>
  );
}

function Member(props: MemberProps): JSX.Element {
  const { number, pick, attacks, editing, removing, highlighted, onChange } = props;
  const { onToggleHighlight, onToggleEditing, onRemoving, onRemove } = props;
  const pokemon = pickToPokemon(pick);
  const name = givenName(pick) ?? `Pokémon ${number}`;
  const { moveset } = withRealAttacks(pick);
  const nameInputId = useId();
  function open(): void {
    pokemonMember.value = number - 1;
  }
  return (
    <li class={`${styles.member} ${covering.value[number - 1] ? styles.covering : ''}`}>
      <div class={styles.row}>
        <TeamPill
          name={name}
          types={pokemon ? pokemonTypes(pokemon) : []}
          species={pick.species}
          heading
          highlight={pokemon ? { on: highlighted, onToggle: onToggleHighlight } : undefined}
          onOpen={pokemon ? open : undefined}
        >
          {removing ? (
            <span class={styles.asking} role="status">
              Remove it?
            </span>
          ) : (
            <Unique index={number - 1} name={name} />
          )}
        </TeamPill>
        <HeaderButtons
          name={name}
          editing={editing}
          removing={removing}
          onToggleEditing={onToggleEditing}
          onRemoving={onRemoving}
          onRemove={onRemove}
        />
      </div>
      {!pokemon && <TypePlate pick={pick} />}
      {editing ? (
        <div class={styles.editor} role="group" aria-label={name}>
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
          {pick.type1 === null ? (
            <p>It has no type. Remove it, and add the one you want.</p>
          ) : (
            <TeamAttacks
              pick={pick}
              onChange={(next) => {
                onChange(editMember(pick, next));
              }}
              state={attacks}
              others={scoredTeam(team.value).flatMap((one) => (one.index === number - 1 ? [] : [one.pokemon]))}
            />
          )}
        </div>
      ) : (
        <AttacksUsed pokemon={pokemon} moveset={moveset} attacks={attacks.attacks} short />
      )}
    </li>
  );
}

function Coverage({ highlighted }: { readonly highlighted: readonly number[] }): JSX.Element {
  // Members without a type can't be scored; keep each one's place in the team for its number.
  const members = scoredTeam(team.value).map((member) => ({
    ...member,
    highlighted: highlighted.includes(member.index),
  }));
  const uncoveredCommons = pairingCoverage(
    members.map((member) => member.pokemon),
    cutoffs.value,
    [...common.value],
  )
    .filter(({ memberIndexes }) => memberIndexes.length === 0)
    .map(({ pairing }) => pairing);
  return (
    <>
      <Section title="Coverage" help={<CoverageHelp />}>
        <CoverageGrid members={members} mini />
      </Section>
      <Section title="Uncovered commons">
        <PairingList label="Uncovered commons" pairings={byLines(uncoveredCommons, game.value, chosenMaxLevel.value)} chosen={coverageSquare} />
      </Section>
    </>
  );
}

function TeamForGame(): JSX.Element {
  const attacks = useAttacks(game.value);
  const [editing, setEditing] = useState<number | null>(null);
  const [removing, setRemoving] = useState<number | null>(null);
  /** How many were on the team when adding someone was started. */
  const [addingTo, setAddingTo] = useState<number | null>(null);
  const [highlighted, setHighlighted] = useState<readonly number[]>([]);
  const listRef = useRef<HTMLOListElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  /** The member to focus once the list has re-rendered, so keyboard users keep their place. */
  const focusNextRef = useRef<number | null>(null);
  /** Whether to go back to the button that opened it. */
  const focusAddRef = useRef(false);
  const size = team.value.length;
  /** This takes the place of the team, until someone has joined, perhaps from the suggestions. */
  const adding = addingTo === size;

  useEffect(() => {
    if (focusNextRef.current === null || adding) return;
    const headings = listRef.current?.querySelectorAll('h2');
    const heading = headings?.[Math.min(focusNextRef.current, size - 1)];
    (heading ?? addButtonRef.current)?.focus();
    focusNextRef.current = null;
  }, [size, adding]);

  useEffect(() => {
    if (adding || !focusAddRef.current) return;
    focusAddRef.current = false;
    addButtonRef.current?.focus();
  }, [adding]);

  function remove(index: number): void {
    focusNextRef.current = index;
    setRemoving(null);
    setAddingTo(null);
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
      <div class={`${ui.split} ${ui.columns}`}>
        <div class={`${styles.team} ${ui.column}`}>
          {adding ? (
            <AddPokemon
              attacks={attacks}
              onAdded={() => {
                focusNextRef.current = size;
              }}
              onCancel={() => {
                focusAddRef.current = true;
                setAddingTo(null);
              }}
            />
          ) : (
            <>
              <ol ref={listRef} class={styles.members} aria-label="Team members">
                {team.value.map((pick, index) => (
                  <Member
                    key={index}
                    number={index + 1}
                    pick={pick}
                    attacks={attacks}
                    editing={editing === index}
                    removing={removing === index}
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
                    onRemoving={(asking) => {
                      setRemoving(asking ? index : null);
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
                  setEditing(null);
                  setRemoving(null);
                  setAddingTo(size);
                }}
              >
                Add Pokémon
              </button>
            </>
          )}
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

/** Starts afresh with each game's team, and with an imported one, so that nothing open or highlighted carries over to another. */
export function TeamPage(): JSX.Element {
  return <TeamForGame key={`${chosenGame.value.id} ${importCount.value}`} />;
}
