import type { JSX } from 'preact';
import type { Pokemon } from '../../shared/pokemon';
import { pokemonTypes } from '../../shared/pokemon';
import { toType } from '../../shared/types';
import type { GameAttacks } from '../pokedex/attacks';
import { findAttack } from '../pokedex/attacks';
import type { Move, Moveset } from '../state/moveset';
import { AttackFacts, attackFacts } from './AttackFacts';
import styles from './AttacksUsed.module.css';
import { Tip, useTip } from './Tip';
import { TypeChip } from './TypeChip';
import { TypeList } from './TypeList';

interface AttacksUsedProps {
  readonly pokemon: Pokemon | null;
  /** Its real attacks, where they are known, to name in place of their types. */
  readonly moveset?: Moveset | undefined;
  /** To describe them with. */
  readonly attacks?: GameAttacks | null;
  /** A shorter label, where there is little room. */
  readonly short?: boolean;
}

interface MoveChipProps {
  readonly move: Move;
  /** One of the Pokémon's own type. */
  readonly own: boolean;
  readonly attacks: GameAttacks | null;
}

const UNCOUNTED = "Doesn't count for coverage";

/** An attack by name, with what it does for whoever points at it. */
function MoveChip({ move, own, attacks }: MoveChipProps): JSX.Element {
  const { open, handlers } = useTip();
  const { type, name, uncounted } = move;
  const attack = attacks && name !== null ? findAttack(attacks, name) : null;
  const notes = uncounted ? [`${UNCOUNTED}.`] : [];
  return (
    <li
      class={uncounted ? styles.uncounted : undefined}
      title={uncounted && !attack ? UNCOUNTED : undefined}
      aria-description={attack ? [`${attackFacts(attack)}.`, attack.about, ...notes].join(' ') : undefined}
      {...(attack ? handlers : {})}
    >
      {uncounted ? name : <TypeChip type={toType(type)} outlined={!own} text={name ?? toType(type).label} untitled={attack !== null} />}
      {open && attack && (
        <Tip at={open}>
          <AttackFacts attack={attack} notes={notes} />
        </Tip>
      )}
    </li>
  );
}

/** The attacks that count in results: the chosen ones and any own types that count too. */
export function AttacksUsed(props: AttacksUsedProps): JSX.Element | null {
  const { pokemon, moveset, attacks = null, short = false } = props;
  if (pokemon === null) return null;
  return (
    <div class={`${styles.used} ${short ? styles.short : ''}`}>
      <span class={styles.label}>{short ? 'Attacks' : 'Attacks used'}</span>
      {moveset && moveset.length > 0 ? (
        <ul class={styles.moves} aria-label="Attacks used">
          {moveset.map((move, index) => (
            <MoveChip
              key={index}
              move={move}
              own={pokemonTypes(pokemon).some((one) => one.name === move.type)}
              attacks={attacks}
            />
          ))}
        </ul>
      ) : (
        <TypeList label="Attacks used" types={pokemon.attacks} />
      )}
    </div>
  );
}
