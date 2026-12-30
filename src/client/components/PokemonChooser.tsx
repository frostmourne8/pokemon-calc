import type { JSX } from 'preact';
import type { DexEntry } from '../pokedex/pokedex';
import { team } from '../state/picks';
import { MemberPill } from './MemberChoice';
import styles from './PokemonChooser.module.css';
import { PokemonSearch } from './PokemonSearch';

interface PokemonChooserProps {
  /** The real Pokémon shown, unless it is on the team. */
  readonly species: number | undefined;
  /** Whether what is shown was made up, so that it can be changed. */
  readonly custom: boolean;
  readonly makingCustom: boolean;
  readonly onChooseEntry: (entry: DexEntry) => void;
  readonly onMakeCustom: () => void;
  /** To choose from the team too, where that makes sense. */
  readonly members?: {
    /** The one shown, if any. */
    readonly chosen: number | null;
    readonly onChoose: (position: number) => void;
  };
}

/** Every way to choose which Pokémon the page is about, or to add. */
export function PokemonChooser(props: PokemonChooserProps): JSX.Element {
  const { species, custom, makingCustom, onChooseEntry, onMakeCustom, members } = props;
  return (
    <div class={styles.chooser} role="group" aria-label="Choose a Pokémon">
      {members && team.value.length > 0 && (
        <div class={styles.way}>
          <span>Your team</span>
          <div class={styles.team} role="group" aria-label="Your team">
            {team.value.map((one, index) => (
              <MemberPill
                key={index}
                member={one}
                chosen={members.chosen === index}
                onChoose={() => {
                  members.onChoose(index);
                }}
              />
            ))}
          </div>
        </div>
      )}
      <div class={styles.search}>
        <PokemonSearch species={species} onChoose={onChooseEntry} />
      </div>
      <button type="button" class={styles.custom} aria-expanded={makingCustom} onClick={onMakeCustom}>
        {custom ? 'Edit custom Pokémon' : 'Make a custom Pokémon'}
      </button>
    </div>
  );
}
