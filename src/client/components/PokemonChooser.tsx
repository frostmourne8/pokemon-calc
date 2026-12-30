import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { DexEntry } from '../pokedex/pokedex';
import { team } from '../state/picks';
import { FindByType } from './FindByType';
import { MemberPill } from './MemberPill';
import styles from './PokemonChooser.module.css';
import { PokemonSearch } from './PokemonSearch';

interface PokemonChooserProps {
  /** The real Pokémon shown, unless it is on the team. */
  readonly species: number | undefined;
  readonly onChooseEntry: (entry: DexEntry) => void;
  /** Who it is for, where that isn't clear. */
  readonly label?: string;
  /** To choose from the team too, where that makes sense. */
  readonly members?: {
    /** The one shown, if any. */
    readonly chosen: number | null;
    readonly onChoose: (position: number) => void;
  };
}

/** Every way to choose which Pokémon the page is about, or to add. */
export function PokemonChooser(props: PokemonChooserProps): JSX.Element {
  const { species, onChooseEntry, members, label = 'Choose a Pokémon' } = props;
  const [finding, setFinding] = useState(false);

  function choose(entry: DexEntry): void {
    setFinding(false);
    onChooseEntry(entry);
  }

  return (
    <div class={styles.chooser} role="group" aria-label={label}>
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
                  setFinding(false);
                  members.onChoose(index);
                }}
              />
            ))}
          </div>
        </div>
      )}
      <div class={styles.search}>
        <PokemonSearch species={species} onChoose={choose} />
        <button
          type="button"
          class={styles.find}
          aria-expanded={finding}
          onClick={() => {
            setFinding(!finding);
          }}
        >
          Find by type
        </button>
      </div>
      {finding && <FindByType species={species} onChoose={choose} />}
    </div>
  );
}
