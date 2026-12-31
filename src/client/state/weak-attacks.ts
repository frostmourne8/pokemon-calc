import type { Pokemon } from '../../shared/pokemon';

/** By the name of each weak attack that a Pokémon has, what is weak about it. */
export function weakNotes(pokemon: Pokemon | null): ReadonlyMap<string, string> {
  if (!pokemon) return new Map();
  const { attacks, strengths, weak } = pokemon;
  return new Map(
    attacks.flatMap(({ name, label }) => {
      const better = attacks.find((attack) => attack.name === weak?.[name]);
      const nameOf = (type: typeof name): string | undefined => strengths?.[type]?.name;
      const attack = nameOf(name);
      if (!better || !attack) return [];
      return [
        [
          attack,
          `Weak: everywhere that ${label} is super effective, another of its attacks does more, mostly ${nameOf(better.name) ?? better.label}.`,
        ] as const,
      ];
    }),
  );
}
