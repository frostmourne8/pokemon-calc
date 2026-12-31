import type { JSX } from 'preact';
import { useEffect, useId, useRef } from 'preact/hooks';
import { evolutionsOf, evolve } from '../state/evolve';
import type { TeamMember } from '../state/picks';
import styles from './Evolutions.module.css';
import { Sprite } from './Sprite';

interface EvolutionsProps {
  readonly member: TeamMember;
  readonly onChange: (member: TeamMember) => void;
  /** Takes the focus once it can't evolve any further. */
  readonly focusAfter: () => void;
}

/** Turns a member into its next evolution. Nothing for one that has none. */
export function Evolutions({ member, onChange, focusAfter }: EvolutionsProps): JSX.Element | null {
  const labelId = useId();
  const firstRef = useRef<HTMLButtonElement>(null);
  /** The button pressed goes away, so the focus moves on. */
  const evolvedRef = useRef(false);
  useEffect(() => {
    if (!evolvedRef.current) return;
    evolvedRef.current = false;
    if (firstRef.current) firstRef.current.focus();
    else focusAfter();
  }, [member.species, focusAfter]);
  const evolutions = evolutionsOf(member);
  if (evolutions.length === 0) return null;
  return (
    <div class={styles.evolutions} role="group" aria-labelledby={labelId}>
      <span id={labelId}>Evolve into</span>
      <div class={styles.choices}>
        {evolutions.map((entry, index) => (
          <button
            key={entry.id}
            ref={index === 0 ? firstRef : null}
            type="button"
            onClick={(event) => {
              // The next evolution can be in the same place, so a double click would skip one.
              if (event.detail > 1) return;
              evolvedRef.current = true;
              onChange(evolve(member, entry));
            }}
          >
            <Sprite id={entry.id} size={40} />
            {entry.name}
          </button>
        ))}
      </div>
    </div>
  );
}
