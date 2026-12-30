import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { pokemonTypes } from '../../shared/pokemon';
import type { AttacksState } from '../pokedex/use-attacks';
import type { DexEntry } from '../pokedex/pokedex';
import type { Pick } from '../state/picks';
import { addToTeam, editMember, EMPTY_PICK, givenName, joiningMember, pickPokemon, team } from '../state/picks';
import { pickToPokemon, withRealAttacks } from '../state/pick-attacks';
import { scoredTeam } from '../state/team-coverage';
import styles from './AddPokemon.module.css';
import { PokemonChooser } from './PokemonChooser';
import { TeamAttacks } from './TeamAttacks';
import { TeamPill } from './TeamPill';

interface AddPokemonProps {
  readonly attacks: AttacksState;
  readonly onAdded: () => void;
  readonly onCancel: () => void;
}

/** Finds a Pokémon and picks its attacks, as on the Pokémon tab, to add it to the team. */
export function AddPokemon({ attacks, onAdded, onCancel }: AddPokemonProps): JSX.Element {
  const [chosen, setChosen] = useState<Pick>(EMPTY_PICK);
  const ref = useRef<HTMLElement>(null);
  const pokemon = pickToPokemon(chosen);
  const name = givenName(editMember(EMPTY_PICK, chosen));

  useEffect(() => {
    ref.current?.querySelector('input')?.focus();
  }, []);
  // The grid shows what it would fill.
  useEffect(() => {
    joiningMember.value = editMember(EMPTY_PICK, chosen);
  }, [chosen]);
  useEffect(
    () => () => {
      joiningMember.value = null;
    },
    [],
  );

  function chooseEntry(entry: DexEntry): void {
    setChosen(pickPokemon(entry));
  }

  return (
    <section ref={ref} class={styles.add} aria-label="Add a Pokémon">
      <div class={styles.heading}>
        <h2>Add a Pokémon</h2>
        <button type="button" onClick={onCancel}>
          Back to team
        </button>
      </div>
      <PokemonChooser species={chosen.species} onChooseEntry={chooseEntry} />
      {pokemon && name !== null && (
        <>
          <div>
            <TeamPill name={name} types={pokemonTypes(pokemon)} species={chosen.species} />
          </div>
          <TeamAttacks
            pick={chosen}
            onChange={setChosen}
            state={attacks}
            others={scoredTeam(team.value).map(({ pokemon }) => pokemon)}
          >
            <button
              type="button"
              class={styles.join}
              onClick={() => {
                onAdded();
                addToTeam(editMember(EMPTY_PICK, withRealAttacks(chosen)));
              }}
            >
              Add to team
            </button>
          </TeamAttacks>
        </>
      )}
    </section>
  );
}
