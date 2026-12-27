# Coverage of type pairings: design

Approved by the owner on 2026-12-25.

## Intent

Show a team's coverage against every one- and two-type enemy, to expose gaps that the 18-type list
hides (the "why" is our reading). Owner's decision: **covered means a good matchup at the currently
configured cutoff.**

## Rules

- 171 enemies: 18 single types and 153 pairs. Order within a pair does not matter.
- An enemy attacks with its own types, using whichever does more damage, with the same-type bonus.
- Covered: own best damage / enemy's best damage is above the "Good above" cutoff. Existing rules for
  immunity apply. Single-type results are unchanged.

## UI

- **Grid:** 18x18, single types on the diagonal, each pair mirrored so a type reads along its row.
- **Highlight:** a toggle on each team member. Squares covered by any highlighted member get a bold
  colour and a mark; other covered squares fade. Not saved between visits.
- **Details:** choosing a square names the enemy and who covers it.
- **Team tab:** the grid replaces "Covered types"; "Uncovered types" stays.
- **Pokémon tab:** the same grid for that Pokémon, below its matchups.
- Shows "Covers N of 171". On phones it scrolls inside its own box with type names in view.
- Usable by keyboard (one tab stop, arrow keys) and never relies on colour alone.
- **CLI:** `team` adds the total as its last line.

## Approaches

1. **Mirrored full grid (chosen):** any type reads straight along one row; pairs appear twice.
2. Half grid: no repeats, but a type's pairs bend from a row into a column.
3. "Super effective hit" as the meaning of covered: rejected by the owner; it saturates (170 of 171
   for a sample team) and ignores defence.

## Non-goals

"Attack types worth adding" and "Uncovered types" still use single types only.
