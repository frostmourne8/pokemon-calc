import { evolutionIds } from '../pokedex/attacks';
import type { DexEntry } from '../pokedex/pokedex';
import { findPokemon, nameOfPokemon } from '../pokedex/pokedex';
import { gameAttacks, withRealAttacks } from './pick-attacks';
import type { Pick, TeamMember } from './picks';
import { game, pickPokemon, withMoveset } from './picks';

/** Forms that only last for a battle, which are listed as evolving from the stage before. */
const IN_BATTLE = /^(Mega|Zen) /;

/** What it can evolve into next in the chosen game; none for types alone, or until the attacks have loaded. */
export function evolutionsOf({ species }: Pick): readonly DexEntry[] {
  if (species === undefined || !gameAttacks.value) return [];
  return evolutionIds(gameAttacks.value, species)
    .flatMap((id) => findPokemon(id, game.value) ?? [])
    .filter(({ name }) => !IN_BATTLE.test(name));
}

/** The member as one of its evolutions, with the attacks that it has now and any nickname. */
export function evolve(member: TeamMember, into: DexEntry): TeamMember {
  const { moveset, attacks } = withRealAttacks(member);
  const evolved = pickPokemon(into);
  const isNickname = member.species === undefined || member.name !== nameOfPokemon(member.species);
  const name = isNickname ? member.name : into.name;
  return {
    ...(moveset ? withMoveset(evolved, moveset) : { ...evolved, attacks }),
    ...(name !== undefined && { name }),
  };
}
