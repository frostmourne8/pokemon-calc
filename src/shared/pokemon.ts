import type { Type } from './types';
import { toType } from './types';

export interface Pokemon {
  readonly type1: Type;
  readonly type2?: Type;
  /** The attack types used in calculations: the chosen ones, then own types in any free slots. */
  readonly attacks: readonly Type[];
}

export const MAX_ATTACKS = 4;

/** `Type1`, `Type1/Type2`, either followed by `[Attack,Attack,...]`. */
const POKEMON_FORMAT = /^\s*([^/[\]]+)(?:\/([^/[\]]+))?(?:\[(.+)\])?\s*$/;

export function pokemonTypes(pokemon: Pokemon): readonly Type[] {
  return pokemon.type2 ? [pokemon.type1, pokemon.type2] : [pokemon.type1];
}

export function buildPokemon(
  type1: Type,
  type2: Type | undefined,
  chosenAttacks: readonly Type[],
): Pokemon {
  const ownTypes = type2 && type2 !== type1 ? { type1, type2 } : { type1 };
  const attacks = new Set(chosenAttacks);
  for (const type of Object.values(ownTypes)) {
    if (attacks.size < MAX_ATTACKS) attacks.add(type);
  }
  return { ...ownTypes, attacks: [...attacks] };
}

/** An opponent, whose own types always count as attacks on top of any others it might have. */
export function buildOpponent(
  type1: Type,
  type2: Type | undefined,
  extraAttacks: readonly Type[],
): Pokemon {
  const opponent = buildPokemon(type1, type2, []);
  return { ...opponent, attacks: [...new Set([...pokemonTypes(opponent), ...extraAttacks])] };
}

export function parsePokemon(text: string): Pokemon {
  const match = POKEMON_FORMAT.exec(text);
  const type1 = match?.[1];
  if (type1 === undefined) throw new Error(`Invalid format: ${text}`);

  const type2 = match?.[2];
  const attackNames = (match?.[3] ?? '')
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name !== '');
  const attacks = [...new Set(attackNames)].map(toType);
  if (attacks.length > MAX_ATTACKS) {
    throw new Error(`A Pokémon has at most ${MAX_ATTACKS} attacks: ${text}`);
  }
  return buildPokemon(
    toType(type1.trim()),
    type2 === undefined ? undefined : toType(type2.trim()),
    attacks,
  );
}
