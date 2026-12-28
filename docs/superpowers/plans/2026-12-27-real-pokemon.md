# Real Pokémon: plan

**Spec:** docs/superpowers/specs/2026-12-27-real-pokemon-design.md. Test first; nothing is committed
until the owner asks.

1. **Data:** `scripts/update-pokedex.ts` writes `src/client/pokedex/pokedex.json` and
   `public/sprites/<id>.png`, and stops if our type charts disagree with PokéAPI's.
2. **Charts:** `chartFor(generation)` and `chartOf(type)` in `src/shared/types.ts`. Calculations take
   the chart from the Pokémon they are given; team functions take it as an argument.
3. **Learnable attacks:** `Pokemon.learnable` limits own-type fill, "worth adding" and "any type".
4. **Suggestions:** `gapFinder` in `src/shared/suggestions.ts` picks up to four attacks per Pokémon.
5. **State:** `generation` signal, `Pick.species`, `currentPick`; saved and exported.
6. **UI:** `GenerationSelect`, `PokemonSearch`, `PokemonFamilies`, `MatchingPokemon`,
   `SuggestedTeammates`; grids and buttons follow the generation.
7. **Checks:** unit, browser and layout-shift tests; screenshots at three sizes; README.
