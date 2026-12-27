# Coverage of type pairings: implementation plan

**Spec:** `docs/superpowers/specs/2026-12-25-pairing-coverage-design.md`

Each task is test-first; finish with lint, typecheck, unit tests, build and e2e.

- [x] **1. Calculations.** `matchups.ts`: `isGoodMatchup(pokemon, enemy: Pokemon, cutoffs): boolean`,
      sharing one ratio function with the single-type code. `team.ts`: `AllPairings` (171 Pokémon),
      `pairingCoverage(team, cutoffs): readonly PairingCoverage[]` (`pairing`, `memberIndexes`).
- [x] **2. CLI.** `teamLines` ends with `Covers N of 171 type combinations`.
- [x] **3. Grid.** `components/CoverageGrid.tsx`: props `members` (`label`, `pokemon`,
      `highlighted`); count, legend, mirrored grid, roving focus, square details.
- [x] **4. Pages.** Team: highlight toggles that follow members when one is removed, grid instead of
      "Covered types". Pokémon: grid below matchups.
- [x] **5. Browser tests, screenshots, README.**
