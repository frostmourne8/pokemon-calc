import type { JSX } from 'preact';
import { MAX_ATTACKS, pokemonTypes } from '../../shared/pokemon';
import { AttackChoices } from '../components/AttackChoices';
import { PokemonChooser } from '../components/PokemonChooser';
import { Defences } from '../components/PokemonInfo';
import { Prompt } from '../components/Results';
import { SendOut } from '../components/SendOut';
import { TeamPill } from '../components/TeamPill';
import { TypeButtons } from '../components/TypeButtons';
import { attackDetails } from '../pokedex/attacks';
import { findPokemon } from '../pokedex/pokedex';
import type { AttacksState } from '../pokedex/use-attacks';
import { useAttacks } from '../pokedex/use-attacks';
import { opponentOf } from '../state/battles';
import type { Pick } from '../state/picks';
import {
  battleRight,
  chart,
  currentPick,
  extraAttacks,
  game,
  memberLabel,
  pickPokemon,
  toggleAttack,
} from '../state/picks';
import styles from './BattlePage.module.css';
import ui from './pages.module.css';

interface SeenAttacksProps {
  readonly pick: Pick;
  readonly state: AttacksState;
  readonly onChange: (pick: Pick) => void;
}

/** What the opponent turned out to have: real attacks, or types for one that is just those. */
function SeenAttacks({ pick, state, onChange }: SeenAttacksProps): JSX.Element {
  if (pick.species !== undefined) {
    const details = state.attacks && attackDetails(state.attacks, pick.species);
    return <AttackChoices pick={pick} onChange={onChange} state={state} details={details} seen />;
  }
  const current = currentPick(pick).pick;
  return (
    <TypeButtons
      legend="Attacks it has used"
      about="attacks it has used"
      help={<p>It counts as having attacks of its own types. Choose any others you see it use, to count them too.</p>}
      types={chart.value.types}
      chosen={extraAttacks(current)}
      omitted={[current.type1, current.type2].filter((name) => name !== null)}
      full={current.attacks.length >= MAX_ATTACKS}
      onToggle={(name) => {
        onChange(toggleAttack(pick, name));
      }}
    />
  );
}

/** This is in front of you: who to send out, with which attack. */
export function BattlePage(): JSX.Element {
  // Everyone goes by types until these are there.
  const attacks = useAttacks(game.value);
  const pick = battleRight.value;
  const { pick: current, problem } = currentPick(pick);
  const opponent = opponentOf(pick);

  function choose(next: Pick): void {
    battleRight.value = next;
  }

  return (
    <div class={styles.page}>
      <h1>Battle</h1>
      <div class={styles.battle}>
        <div class={styles.opponent}>
          <div class={`${styles.who} ${ui.results}`}>
            <PokemonChooser
              label="Opponent"
              species={pick.species}
              onChooseEntry={(entry) => {
                choose(pickPokemon(entry));
              }}
            />
          </div>
          {opponent && (
            <div class={`${styles.about} ${ui.results}`}>
              <TeamPill
                name={
                  (pick.species === undefined ? undefined : findPokemon(pick.species, game.value)?.name) ??
                  memberLabel(current)
                }
                types={pokemonTypes(opponent)}
                species={pick.species}
              />
              <Defences pokemon={opponent} />
            </div>
          )}
        </div>
        {opponent ? (
          <>
            <div class={`${styles.send} ${ui.results}`}>
              <SendOut pick={pick} opponent={opponent} />
            </div>
            <div class={`${styles.seen} ${ui.results}`}>
              <SeenAttacks key={pick.species} pick={pick} state={attacks} onChange={choose} />
            </div>
          </>
        ) : (
          <div class={`${styles.send} ${styles.waiting} ${ui.results}`}>
            <Prompt>{problem ?? 'Choose the Pokémon you are up against to see who to send out'}</Prompt>
          </div>
        )}
      </div>
    </div>
  );
}
