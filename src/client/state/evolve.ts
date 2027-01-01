import type { ReadonlySignal } from '@preact/signals';
import { computed } from '@preact/signals';
import { evolutionIds, evolvesFrom } from '../pokedex/attacks';
import type { DexEntry } from '../pokedex/pokedex';
import { findPokemon, nameOfPokemon, pokedexFor } from '../pokedex/pokedex';
import { caughtHere } from './caught';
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

/** What those that are caught can become in the chosen game, in any number of steps, and isn't caught itself. */
export const evolvedFromCaught: ReadonlySignal<ReadonlySet<number>> = computed(() => {
  const attacks = gameAttacks.value;
  const caught = caughtHere.value;
  if (!attacks || caught.size === 0) return new Set<number>();
  const comesFromCaught = (id: number): boolean => {
    const from = evolvesFrom(attacks, id);
    return from !== null && findPokemon(from, game.value) !== undefined && (caught.has(from) || comesFromCaught(from));
  };
  return new Set(
    pokedexFor(game.value).flatMap(({ id, name }) =>
      !caught.has(id) && !IN_BATTLE.test(name) && comesFromCaught(id) ? [id] : [],
    ),
  );
});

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
