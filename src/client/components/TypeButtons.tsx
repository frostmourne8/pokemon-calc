import type { ComponentChildren, JSX } from 'preact';
import type { Type, TypeName } from '../../shared/types';
import type { Offer } from '../state/attack-offers';
import { NOTHING, offerLabel } from '../state/attack-offers';
import { TYPE_COLORS, typeStyle } from '../type-colors';
import { Help, HelpRow } from './Help';
import styles from './TypeButtons.module.css';

interface TypeButtonsProps {
  readonly legend: string;
  /** What its help is about, and says. */
  readonly about: string;
  readonly help: ComponentChildren;
  readonly types: readonly Type[];
  readonly chosen: readonly TypeName[];
  /** Not offered; each leaves its place empty, so that the rest stay put. */
  readonly omitted?: readonly TypeName[];
  /** Shown, but can't be added now. */
  readonly unavailable?: readonly TypeName[];
  /** What each would change, in its corners. */
  readonly offers?: ReadonlyMap<TypeName, Offer>;
  /** No more can be added, so only chosen buttons stay enabled. */
  readonly full: boolean;
  readonly onToggle: (name: TypeName) => void;
}

export function TypeButtons(props: TypeButtonsProps): JSX.Element {
  const { legend, about, help, types, chosen, omitted = [], unavailable = [], offers, full, onToggle } = props;
  return (
    <div class={styles.choice} role="group" aria-label={legend}>
      <HelpRow>
        <strong class={styles.legend}>{legend}</strong>
        <Help about={about}>{help}</Help>
      </HelpRow>
      <div class={styles.buttons}>
        {types.map(({ name, label }) => {
          if (omitted.includes(name)) return <span key={name} />;
          const pressed = chosen.includes(name);
          const offer = offers?.get(name) ?? NOTHING;
          return (
            <button
              key={name}
              type="button"
              class={styles.type}
              aria-label={offerLabel(label, offer)}
              data-good={offer.good > 0 ? `+${offer.good}` : undefined}
              data-fixed={offer.fixed > 0 ? `\u2212${offer.fixed}` : undefined}
              aria-pressed={pressed}
              disabled={!pressed && (full || unavailable.includes(name))}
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
