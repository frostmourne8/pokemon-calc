import type { JSX } from 'preact';
import { MAX_ATTACKS } from '../../shared/pokemon';
import type { TypeName } from '../../shared/types';
import { AllTypes } from '../../shared/types';
import type { Pick } from '../state/picks';
import { pickToOpponent, pickToPokemon, toggleAttack, toggleType } from '../state/picks';
import { TYPE_COLORS, typeStyle } from '../type-colors';
import { AttacksUsed } from './AttacksUsed';
import { TypePlate } from './TypePlate';
import styles from './PokemonPicker.module.css';

interface TypeButtonsProps {
  readonly legend: string;
  readonly hint: string;
  readonly chosen: readonly TypeName[];
  /** No more can be added, so only chosen buttons stay enabled. */
  readonly full: boolean;
  readonly onToggle: (name: TypeName) => void;
}

function TypeButtons({ legend, hint, chosen, full, onToggle }: TypeButtonsProps): JSX.Element {
  return (
    <div class={styles.choice} role="group" aria-label={legend}>
      <p class={styles.legend}>
        <strong>{legend}</strong> <span class={styles.hint}>{hint}</span>
      </p>
      <div class={styles.buttons}>
        {AllTypes.map(({ name, label }) => {
          const pressed = chosen.includes(name);
          return (
            <button
              key={name}
              type="button"
              class={styles.type}
              aria-pressed={pressed}
              disabled={full && !pressed}
              style={pressed ? typeStyle(name) : { borderBottomColor: TYPE_COLORS[name].background }}
              onClick={() => {
                onToggle(name);
              }}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * `own`: one of yours, whose own types fill free attack slots. `opponent`: attacks are added to its
 * own types. `trial`: a team member whose types are fixed and whose attacks change only for now.
 */
export type PickerKind = 'own' | 'opponent' | 'trial';

const ATTACKS_TEXT: Readonly<Record<PickerKind, { readonly legend: string; readonly hint: string }>> =
  {
    own: { legend: 'Attacks', hint: 'Up to four; own types fill the gaps' },
    opponent: { legend: 'Extra attacks', hint: 'Added to its own types; up to four' },
    trial: { legend: 'Try attacks', hint: 'Up to four; not saved unless you choose to' },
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
  return (
    <div class={styles.picker} role="group" aria-label={label}>
      {showPlate && <TypePlate pick={pick} />}
      {kind !== 'trial' && (
        <TypeButtons
          legend="Types"
          hint="Pick one or two"
          chosen={[pick.type1, pick.type2].filter((name) => name !== null)}
          full={pick.type2 !== null}
          onToggle={(name) => {
            onChange(toggleType(pick, name));
          }}
        />
      )}
      <TypeButtons
        {...ATTACKS_TEXT[kind]}
        chosen={pick.attacks}
        full={pick.attacks.length >= MAX_ATTACKS}
        onToggle={(name) => {
          onChange(toggleAttack(pick, name));
        }}
      />
      <div class={styles.used}>
        <AttacksUsed pokemon={kind === 'opponent' ? pickToOpponent(pick) : pickToPokemon(pick)} />
      </div>
    </div>
  );
}
