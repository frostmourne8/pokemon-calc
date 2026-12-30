import type { JSX } from 'preact';
import { MAX_ATTACKS } from '../../shared/pokemon';
import type { Pick } from '../state/picks';
import {
  attackChoices,
  chart,
  currentPick,
  extraAttacks,
  pickPokemon,
  pickToOpponent,
  toggleAttack,
  toggleType,
} from '../state/picks';
import { pickToPokemon, withRealAttacks } from '../state/pick-attacks';
import { AttacksUsed } from './AttacksUsed';
import { PokemonSearch } from './PokemonSearch';
import { TypeButtons } from './TypeButtons';
import { TypePlate } from './TypePlate';
import styles from './PokemonPicker.module.css';

/**
 * `own`: one of yours, whose own types fill free attack slots. `opponent`: attacks are added to its
 * own types. `trial`: a team member whose types are fixed and whose attacks change only for now.
 */
export type PickerKind = 'own' | 'opponent' | 'trial';

const ATTACKS_TEXT: Readonly<
  Record<PickerKind, { readonly legend: string; readonly about: string; readonly help: string }>
> = {
  own: {
    legend: 'Attacks',
    about: 'attacks',
    help: 'Choose up to four. Its own types fill the slots left over.',
  },
  opponent: {
    legend: 'Extra attacks',
    about: 'extra attacks',
    help: 'Choose up to four, which are added to its own types.',
  },
  trial: {
    legend: 'Try attacks',
    about: 'trying attacks',
    help: "Choose up to four. They aren't saved unless you save them to your team.",
  },
};

interface PokemonPickerProps {
  readonly label: string;
  readonly pick: Pick;
  readonly onChange: (pick: Pick) => void;
  readonly kind?: PickerKind;
  /** Set to false when the page shows the type plate itself. */
  readonly showPlate?: boolean;
}

export function PokemonPicker({
  label,
  pick,
  onChange,
  kind = 'own',
  showPlate = true,
}: PokemonPickerProps): JSX.Element {
  const { legend, about, help } = ATTACKS_TEXT[kind];
  const current = currentPick(pick).pick;
  const ownTypes = [current.type1, current.type2].filter((name) => name !== null);
  /** The attacks to change are the ones it has, chosen or not. */
  const armed = kind === 'opponent' ? current : currentPick(withRealAttacks(pick)).pick;
  const extras = extraAttacks(armed);
  const choices = attackChoices(pick);
  // A real Pokémon's list differs from the next one's anyway, so it needs no empty places.
  const isReal = pick.species !== undefined;
  return (
    <div class={styles.picker} role="group" aria-label={label}>
      {showPlate && <TypePlate pick={pick} />}
      {kind !== 'trial' && (
        <PokemonSearch
          species={pick.species}
          onChoose={(entry) => {
            onChange(pickPokemon(entry));
          }}
        />
      )}
      {kind !== 'trial' && (
        <TypeButtons
          legend="Types"
          about="types"
          help={<p>Choose one or two.</p>}
          types={chart.value.types}
          chosen={ownTypes}
          full={current.type2 !== null}
          onToggle={(name) => {
            onChange(toggleType(current, name));
          }}
        />
      )}
      <TypeButtons
        legend={legend}
        about={about}
        help={<p>{help}</p>}
        types={isReal ? choices.filter(({ name }) => !ownTypes.includes(name)) : choices}
        omitted={ownTypes}
        chosen={extras}
        full={extras.length >= MAX_ATTACKS}
        onToggle={(name) => {
          onChange(toggleAttack(armed, name));
        }}
      />
      <div class={styles.used}>
        <AttacksUsed pokemon={kind === 'opponent' ? pickToOpponent(pick) : pickToPokemon(pick)} />
      </div>
    </div>
  );
}
