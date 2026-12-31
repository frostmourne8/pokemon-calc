import type { JSX } from 'preact';
import { useId, useRef } from 'preact/hooks';
import type { ScoredMember, SuggestOptions } from '../pokedex/teammates';
import type { SuggestionGoal, SuggestionView, TeamMember } from '../state/picks';
import {
  chart,
  coveragePairing,
  currentPick,
  cutoffs,
  extraAttacks,
  game,
  isTeamFull,
  suggestCaught,
  suggestExtras,
  suggestionGoal,
  suggestionView,
  team,
  chosenMaxLevel,
} from '../state/picks';
import { useAttacks } from '../pokedex/use-attacks';
import { pickToPokemon, strengthsToLearn, typesToLearn, withRealAttacks } from '../state/pick-attacks';
import { SuggestedAttacks } from './SuggestedAttacks';
import { SuggestedReplacements } from './SuggestedReplacements';
import { SuggestedTeammates } from './SuggestedTeammates';
import styles from './Suggestions.module.css';
import { Toggle } from './Toggle';

const VIEWS: readonly SuggestionView[] = ['teammates', 'attacks'];

/** Nobody can join a full team, so then it is about who could take someone's place. */
function labelOf(view: SuggestionView): string {
  if (view === 'attacks') return 'Suggested attacks';
  return isTeamFull.value ? 'Suggested replacements' : 'Suggested teammates';
}

const GOALS: readonly { readonly value: SuggestionGoal; readonly label: string }[] = [
  { value: 'total', label: 'Total' },
  { value: 'common', label: 'Common' },
];

/** The team members that can be scored in the chosen game. */
function scoredMembers(members: readonly TeamMember[]): readonly ScoredMember[] {
  return members.flatMap((member, index) => {
    const pokemon = pickToPokemon(member);
    if (!pokemon) return [];
    const { pick } = currentPick(withRealAttacks(member));
    const inReach = typesToLearn(member, suggestExtras.value);
    const learnable = pokemon.learnable?.filter(({ name }) => inReach?.includes(name) ?? true);
    // Those that were only filled in can make way.
    const filledIn = new Set(pick.moveset?.flatMap(({ type, filled }) => (filled ? [type] : [])));
    const extras = extraAttacks(pick).filter((type) => !filledIn.has(type));
    return [
      {
        index,
        pokemon: learnable ? { ...pokemon, learnable } : pokemon,
        extras: extras.flatMap((name) => chart.value.find(name) ?? []),
        toLearn: strengthsToLearn(member, suggestExtras.value) ?? undefined,
      },
    ];
  });
}

interface TabsProps {
  readonly panelId: string;
  readonly tabId: (view: SuggestionView) => string;
}

function Tabs({ panelId, tabId }: TabsProps): JSX.Element {
  const listRef = useRef<HTMLDivElement>(null);
  /** There are two, so either arrow leads to the other one. */
  function onKeyDown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const other = VIEWS.findIndex((value) => value !== suggestionView.value);
    suggestionView.value = VIEWS[other] ?? suggestionView.value;
    listRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[other]?.focus();
  }
  return (
    <div ref={listRef} class={`${styles.tabs} ${isTeamFull.value ? styles.longer : ''}`} role="tablist" aria-label="Suggestions">
      {VIEWS.map((value) => {
        const selected = value === suggestionView.value;
        return (
          <button
            key={value}
            id={tabId(value)}
            type="button"
            role="tab"
            class={styles.tab}
            aria-selected={selected}
            aria-controls={panelId}
            tabIndex={selected ? 0 : -1}
            onClick={() => {
              suggestionView.value = value;
            }}
            onKeyDown={onKeyDown}
          >
            {labelOf(value)}
          </button>
        );
      })}
    </div>
  );
}

interface CheckboxProps {
  readonly label: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
}

function Checkbox({ label, checked, onChange }: CheckboxProps): JSX.Element {
  return (
    <label class={styles.checkbox}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => {
          onChange(event.currentTarget.checked);
        }}
      />
      {label}
    </label>
  );
}

/** Ways to cover more of what the team doesn't: new Pokémon, or attacks for those on it. */
export function Suggestions(): JSX.Element {
  const id = useId();
  const panelId = `${id}-panel`;
  const tabId = (view: SuggestionView): string => `${id}-${view}`;
  const view = suggestionView.value;
  const { attacks, failed } = useAttacks(game.value);
  const members = scoredMembers(team.value);
  const options: SuggestOptions = {
    members,
    cutoffs: cutoffs.value,
    game: game.value,
    goal: suggestionGoal.value,
    maxLevel: chosenMaxLevel.value,
    required: coveragePairing.value,
  };
  // Renaming someone makes a new team too, but changes nothing here.
  const teamKey = JSON.stringify(members);
  return (
    <section class={styles.suggestions} aria-label="Suggestions">
      <Tabs panelId={panelId} tabId={tabId} />
      <div id={panelId} class={styles.panel} role="tabpanel" aria-labelledby={tabId(view)}>
        <div class={styles.options}>
          <Toggle
            label="Coverage to fill"
            options={GOALS}
            chosen={suggestionGoal.value}
            onChoose={(next) => {
              suggestionGoal.value = next;
            }}
          />
          <Checkbox
            label="Extra attacks"
            checked={suggestExtras.value}
            onChange={(checked) => {
              suggestExtras.value = checked;
            }}
          />
          {view === 'teammates' && (
            <Checkbox
              label="Only caught"
              checked={suggestCaught.value}
              onChange={(checked) => {
                suggestCaught.value = checked;
              }}
            />
          )}
        </div>
        {!attacks && !failed ? (
          <p>Loading…</p>
        ) : view === 'attacks' ? (
          <SuggestedAttacks options={options} teamKey={teamKey} />
        ) : isTeamFull.value ? (
          <SuggestedReplacements options={options} teamKey={teamKey} />
        ) : (
          <SuggestedTeammates options={options} teamKey={teamKey} />
        )}
      </div>
    </section>
  );
}
