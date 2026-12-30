import { useSignal } from '@preact/signals';
import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import type { Pokemon } from '../../shared/pokemon';
import { AttackChoices } from '../components/AttackChoices';
import { AttackSlots } from '../components/AttackSlots';
import { CommonMatchups } from '../components/CommonMatchups';
import { CoverageGrid, CoverageHelp } from '../components/CoverageGrid';
import { CustomPokemon } from '../components/CustomPokemon';
import { MatchupGrid, MatchupHelp } from '../components/MatchupGrid';
import { PokemonChooser } from '../components/PokemonChooser';
import { PokemonInfo } from '../components/PokemonInfo';
import { ReplaceMember } from '../components/ReplaceMember';
import { Prompt, Section } from '../components/Results';
import type { Joined } from '../components/TeamActions';
import { TeamActions } from '../components/TeamActions';
import { attackDetails } from '../pokedex/attacks';
import type { DexEntry } from '../pokedex/pokedex';
import { useAttacks } from '../pokedex/use-attacks';
import { useAttackTrials, withTrial } from '../state/attack-trials';
import type { Pick } from '../state/picks';
import {
  currentPick,
  editMember,
  EMPTY_PICK,
  game,
  memberLabel,
  pickPokemon,
  pokemonMember,
  shownMember,
  pokemonPick,
  putInTeam,
  team,
} from '../state/picks';
import { pickToPokemon, sameAttacks } from '../state/pick-attacks';
import { realAttacks, sameMoves } from '../state/real-attacks';
import { scoredTeam } from '../state/team-coverage';
import styles from './PokemonPage.module.css';

interface TeamAfterSwapProps {
  /** Who would join. */
  readonly pick: Pick;
  readonly pokemon: Pokemon;
  /** Whose place it would take; null to show the team as it is. */
  readonly position: number | null;
}

/** The team's grid, with what a swap would change. */
function TeamAfterSwap({ pick, pokemon, position }: TeamAfterSwapProps): JSX.Element {
  const chosen = useSignal<string | null>(null);
  const scored = scoredTeam(team.value);
  const swap = position === null
    ? null
    : {
        out: scored.findIndex(({ index }) => index === position),
        into: { label: memberLabel(editMember(EMPTY_PICK, pick)), pokemon },
      };
  return (
    <Section title="Team coverage" help={<CoverageHelp />}>
      <CoverageGrid
        members={scored.map((member) => ({ ...member, highlighted: false }))}
        swap={swap}
        chosen={chosen}
      />
    </Section>
  );
}

export function PokemonPage(): JSX.Element {
  const trialState = useAttackTrials();
  const attacks = useAttacks(game.value);
  /** The custom Pokémon being made, or null when none is. */
  const [draft, setDraft] = useState<Pick | null>(null);
  const [joined, setJoined] = useState<Joined | null>(null);
  /** Choosing a member to make way, with one pressed or pointed at to preview that. */
  const [replacing, setReplacing] = useState(false);
  const [pinned, setPinned] = useState<number | null>(null);
  const [pointed, setPointed] = useState<number | null>(null);
  /** The chosen type combination. */
  const square = useSignal<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const shown = shownMember.value;
  const member = shown === 'custom' ? undefined : team.value[shown];
  const chosen = member ? withTrial(member, trialState.trials) : pokemonPick.value;
  const isCustom = chosen.species === undefined && chosen.type1 !== null;
  const details =
    attacks.attacks && !draft && chosen.species !== undefined
      ? attackDetails(attacks.attacks, chosen.species)
      : null;
  // Until its attacks are there, it goes by types.
  const pick = draft ?? (details ? realAttacks(chosen, details) : chosen);
  const pokemon = pickToPokemon(pick);
  const unsaved =
    member !== undefined &&
    (details ? !sameMoves(pick, realAttacks(member, details)) : trialState.trials.has(member));

  const isReplacing = replacing && member === undefined && team.value.length > 0;

  function compare(comparing: boolean): void {
    setReplacing(comparing);
    setPinned(null);
    setPointed(null);
    // On a phone the grid is far above the button.
    const panel = panelRef.current;
    if (comparing && panel && panel.getBoundingClientRect().top < 0) panel.scrollIntoView();
  }
  function join(position: number, text: string): void {
    setJoined({ member: putInTeam(pick, position), text });
    compare(false);
  }
  function show(next: Pick): void {
    pokemonPick.value = next;
    pokemonMember.value = 'custom';
    setDraft(null);
  }
  function chooseEntry(entry: DexEntry): void {
    show(pickPokemon(entry));
  }
  function changeAttacks(next: Pick): void {
    if (member) {
      const isSame = details ? sameMoves(next, realAttacks(member, details)) : sameAttacks(next, member);
      trialState.tryAttacks(member, isSame ? null : next);
    } else pokemonPick.value = next;
  }

  return (
    <div class={styles.page}>
      <h1>Pokémon</h1>
      <div class={styles.panel}>
        <PokemonChooser
          species={member || draft ? undefined : pick.species}
          custom={isCustom}
          makingCustom={draft !== null}
          members={{
            chosen: member && !draft && typeof shown === 'number' ? shown : null,
            onChoose: (position) => {
              pokemonMember.value = position;
              setDraft(null);
              compare(false);
            },
          }}
          onChooseEntry={chooseEntry}
          onMakeCustom={() => {
            const { type1, type2, attacks: types } = currentPick(chosen).pick;
            setDraft(draft ? null : isCustom ? { type1, type2, attacks: types } : EMPTY_PICK);
          }}
        />
      </div>
      {pick.type1 === null && !draft ? (
        <div class={styles.panel}>
          <Prompt>Choose a Pokémon to see its matchups and attacks</Prompt>
        </div>
      ) : (
        <div class={styles.body}>
          <div class={`${styles.panel} ${styles.info}`}>
            <PokemonInfo pick={pick} details={details} />
          </div>
          <div class={styles.side}>
            {draft && (
              <div class={styles.panel}>
                <CustomPokemon
                  draft={draft}
                  onChange={setDraft}
                  onUse={() => {
                    show(draft);
                  }}
                  onCancel={() => {
                    setDraft(null);
                  }}
                  onChooseEntry={chooseEntry}
                />
              </div>
            )}
            {pokemon && !draft && (
              <>
                <div ref={panelRef} class={`${styles.panel} ${styles.results}`}>
                  <div class={styles.coverage}>
                    {isReplacing ? (
                      <TeamAfterSwap pick={pick} pokemon={pokemon} position={pointed ?? pinned} />
                    ) : (
                      <Section title="Coverage" help={<MatchupHelp />}>
                        <MatchupGrid pokemon={pokemon} chosen={square} />
                      </Section>
                    )}
                    <div class={styles.attacks}>
                      <AttackSlots pick={pick} details={details} onChange={changeAttacks} />
                      <TeamActions
                        member={member}
                        trialState={trialState}
                        unsaved={unsaved}
                        onUpdate={() => {
                          if (member) trialState.saveTrial(member, pick);
                        }}
                        joined={joined}
                        onAdd={() => {
                          join(team.value.length, 'Added to your team.');
                        }}
                        replacing={isReplacing}
                        onReplacing={compare}
                      />
                      {isReplacing ? (
                        <div class={styles.replace}>
                          <ReplaceMember
                            pokemon={pokemon}
                            pinned={pinned}
                            onPin={setPinned}
                            onPoint={setPointed}
                            onReplace={(position) => {
                              const out = team.value[position];
                              if (out) join(position, `Took the place of ${memberLabel(out)}.`);
                            }}
                          />
                        </div>
                      ) : (
                        <CommonMatchups pokemon={pokemon} chosen={square} />
                      )}
                    </div>
                  </div>
                </div>
                <div class={styles.panel}>
                  <AttackChoices pick={pick} onChange={changeAttacks} state={attacks} details={details} />
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
