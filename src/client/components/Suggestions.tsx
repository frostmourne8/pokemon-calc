import type { JSX } from 'preact';
import { useId, useRef } from 'preact/hooks';
import type { Pokemon } from '../../shared/pokemon';
import { pokemonTypes } from '../../shared/pokemon';
import type { ScoredMember, SuggestOptions } from '../pokedex/teammates';
import type { SuggestionGoal, SuggestionView, TeamMember } from '../state/picks';
import {
  chart,
  coveragePairing,
  coverageSquare,
  currentPick,
  cutoffs,
  extraAttacks,
  game,
  pickToPokemon,
  suggestExtras,
  suggestionGoal,
  suggestionView,
  team,
} from '../state/picks';
import { SuggestedAttacks } from './SuggestedAttacks';
import { SuggestedTeammates } from './SuggestedTeammates';
import styles from './Suggestions.module.css';
import { Toggle } from './Toggle';
import { TypeList } from './TypeList';

const VIEWS: readonly { readonly value: SuggestionView; readonly label: string }[] = [
  { value: 'teammates', label: 'Suggested teammates' },
  { value: 'attacks', label: 'Suggested attacks' },
];

const GOALS: readonly { readonly value: SuggestionGoal; readonly label: string }[] = [
  { value: 'total', label: 'Total' },
  { value: 'common', label: 'Common' },
];

/** The team members that can be scored in the chosen game. */
function scoredMembers(members: readonly TeamMember[]): readonly ScoredMember[] {
  return members.flatMap((member, index) => {
    const pokemon = pickToPokemon(member);
    if (!pokemon) return [];
    const extras = extraAttacks(currentPick(member).pick);
    return [{ index, pokemon, extras: extras.flatMap((name) => chart.value.find(name) ?? []) }];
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
    const other = VIEWS.findIndex(({ value }) => value !== suggestionView.value);
    suggestionView.value = VIEWS[other]?.value ?? suggestionView.value;
    listRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[other]?.focus();
  }
  return (
    <div ref={listRef} class={styles.tabs} role="tablist" aria-label="Suggestions">
      {VIEWS.map(({ value, label }) => {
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
            {label}
          </button>
        );
      })}
    </div>
  );
}

/** Which square the list is narrowed to. Takes the same room either way, so the list stays put. */
function SquareFilter({ required }: { readonly required: Pokemon | undefined }): JSX.Element {
  return (
    <div class={styles.filter}>
      {required ? (
        <>
          <span>Covering</span>
          <TypeList label="Chosen square" types={pokemonTypes(required)} />
          <button
            type="button"
            aria-label="Clear chosen square"
            onClick={() => {
              coverageSquare.value = null;
            }}
          >
            Clear
          </button>
        </>
      ) : (
        'Choose a square or an uncovered common to see only what covers it.'
      )}
    </div>
  );
}

/** Ways to cover more of what the team doesn't: new Pokémon, or attacks for those on it. */
export function Suggestions(): JSX.Element {
  const id = useId();
  const panelId = `${id}-panel`;
  const tabId = (view: SuggestionView): string => `${id}-${view}`;
  const view = suggestionView.value;
  const members = scoredMembers(team.value);
  const options: SuggestOptions = {
    members,
    cutoffs: cutoffs.value,
    game: game.value,
    goal: suggestionGoal.value,
    // Without members there is no grid to choose from.
    required: members.length > 0 ? coveragePairing.value : undefined,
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
          {view === 'teammates' && (
            <label class={styles.checkbox}>
              <input
                type="checkbox"
                checked={suggestExtras.value}
                onChange={(event) => {
                  suggestExtras.value = event.currentTarget.checked;
                }}
              />
              Extra attacks
            </label>
          )}
        </div>
        {members.length > 0 && <SquareFilter required={options.required} />}
        {view === 'teammates' ? (
          <SuggestedTeammates options={options} teamKey={teamKey} />
        ) : (
          <SuggestedAttacks options={options} teamKey={teamKey} />
        )}
      </div>
    </section>
  );
}
