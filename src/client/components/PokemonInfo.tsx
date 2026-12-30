import type { JSX } from 'preact';
import { formatTimes } from '../../shared/format';
import { defences } from '../../shared/matchups';
import type { Pokemon } from '../../shared/pokemon';
import { pokemonTypes } from '../../shared/pokemon';
import type { Type } from '../../shared/types';
import type { AttackDetails } from '../pokedex/attacks';
import type { DexEntry } from '../pokedex/pokedex';
import { findPokemon } from '../pokedex/pokedex';
import type { TeamMember } from '../state/picks';
import { game, givenName } from '../state/picks';
import { pickToPokemon } from '../state/pick-attacks';
import { typeNames } from '../suggestion-text';
import { BaseStats } from './BaseStats';
import { NamePill } from './NamePill';
import styles from './PokemonInfo.module.css';
import { ResultRow, Section } from './Results';
import { Sprite } from './Sprite';
import { TypePlate } from './TypePlate';

/** Twice the size it was drawn at. */
const ART_SIZE = 192;

/** For example "Electric Mouse Pokémon". Some kinds name a type already, such as "Grass Cat Pokémon". */
function kindOf({ kind }: DexEntry, types: readonly Type[]): string {
  const words = kind.split(' ');
  const unsaid = types.filter(({ label }) => !words.includes(label));
  return unsaid.length === 0 ? kind : `${typeNames(unsaid, '/')} ${kind}`;
}

function Defences({ pokemon }: { readonly pokemon: Pokemon }): JSX.Element {
  return (
    <Section title="Defences">
      <div class={styles.rows}>
        {defences(pokemon).map(({ value, types }) => {
          const label = value === 0 ? 'No damage' : `${formatTimes(value)} damage`;
          return <ResultRow key={value} label={label} listLabel={label} types={types} />;
        })}
      </div>
    </Section>
  );
}

interface PokemonInfoProps {
  readonly pick: TeamMember;
  /** Null for a made-up Pokémon, and until they are loaded. */
  readonly details: AttackDetails | null;
}

/** Who it is and how it does, whatever else is on the page. */
export function PokemonInfo({ pick, details }: PokemonInfoProps): JSX.Element {
  const pokemon = pickToPokemon(pick);
  const entry = pick.species === undefined ? undefined : findPokemon(pick.species, game.value);
  const name = givenName(pick) ?? entry?.name;
  if (!pokemon || name === undefined) {
    return (
      <>
        <div class={styles.who}>
          <TypePlate pick={pick} />
        </div>
        {pokemon && <Defences pokemon={pokemon} />}
      </>
    );
  }
  const types = pokemonTypes(pokemon);
  return (
    <>
      <div class={styles.who}>
        <div class={styles.title}>
          <NamePill name={name} types={types} large />
          {/* The pill may have a nickname. */}
          {entry && (
            <p class={styles.kind}>
              {entry.name === name ? kindOf(entry, types) : `${entry.name}, ${kindOf(entry, types)}`}
            </p>
          )}
        </div>
        {entry && (
          <span class={styles.art}>
            <Sprite id={entry.id} size={ART_SIZE} />
          </span>
        )}
        {entry && entry.level !== null && <p>{`Catchable at level ${entry.level}`}</p>}
        {entry?.hardToGet.map(({ kind, text }) => (
          <p key={kind} class={styles.hard}>
            {text}
          </p>
        ))}
      </div>
      <Defences pokemon={pokemon} />
      {details && <BaseStats stats={details.stats} />}
    </>
  );
}
