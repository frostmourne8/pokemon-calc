# Pokémon calculator web UI: design

Status: approved in conversation, 2026-12-24.

## Intent

A browser version of the existing CLI, for quick type lookups while playing or planning a team
(the "why" is our reading, confirmed by the owner). Answers must match how the game behaves.

## Goals

- All five CLI commands available in the UI: types, attack, battle, pokemon, team.
- Correct results, in the CLI as well as the UI, from one shared set of calculations.

## Non-goals

- Species names, stats, levels, abilities, items, weather, Terastallization. Type-only, like the CLI.
- A server, accounts, or syncing between devices.

## Approaches

1. **Client-only Preact app in this repo, sharing the calculation modules with the CLI (chosen).**
   The calculations are already separate from the printing.
2. Fastify backend plus client, like motivation-app. Rejected: nothing needs storing or hiding.
3. Separate repo for the UI. Rejected: the calculations would be duplicated and drift.

## Calculation rules

Chart: the existing 18-type chart (Generation 6 onward), checked and unchanged.

- Damage multiplier = effectiveness against each defending type, multiplied, then x1.5 when the
  attack shares a type with the attacker. The bonus applies whether the target has one or two types.
- Matchup ratio = own best multiplier / enemy's multiplier.
  - Equal and non-zero: ratio 1, "Even". Never good or bad under the default cutoffs.
  - Enemy cannot damage you, you can damage it: infinite, "Invincible". Good.
  - You cannot damage it, it can damage you: ratio 0, "Immune". Bad.
  - Neither can damage the other: "Impossible". Neither good nor bad.
- Good is ratio > upper cutoff (default 3); bad is ratio < lower cutoff (default 0.5).
- Best attacks reports the true highest multiplier, even below 1x or at 0.
- As in the CLI, a Pokémon's own types fill empty attack slots, up to four attacks.
- The enemy in a single-type matchup is a pure-type Pokémon attacking with its own type.

## UI

- **Picker:** one or two different types and up to four attacks; full names and type colours.
- **Pokémon tab:** weaknesses and resistances, good/bad matchups, attack types worth adding. A
  switch shows a single attack type's results, with or without the enemy's attacks counted.
- **Battle tab:** two Pokémon side by side; best and scariest attacks (any type and own types) and
  who has the edge.
- **Team tab:** up to six Pokémon; who covers each type, and uncovered types.
- **Type chart tab:** full 18x18 grid.
- **Cutoffs:** adjustable, starting at the defaults, shared by the Pokémon and Team tabs.
- Results update as you click. Team, picks and cutoffs persist in localStorage; unreadable saved
  data falls back to defaults.
- Works on phone and desktop, light and dark. Type is never shown by colour alone.

## Build

Vite, Preact, @preact/signals, strict TypeScript, Vitest, ESLint and pnpm, with folders and
conventions following motivation-app (`src/client`, `src/shared`, signals in `client/state`,
co-located CSS modules and tests). The CLI stays and keeps its commands and input format.

## Left to the builder

Visual styling, component boundaries, exact copy, and how the tabs are routed.
