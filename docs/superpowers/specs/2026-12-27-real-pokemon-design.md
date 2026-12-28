# Real Pokémon: design

Approved by the owner on 2026-12-27.

## Intent

Let people work with Pokémon they know by name instead of translating them to types, and suggest real
Pokémon that fill a team's gaps. Results stay based on types alone: no move power, stats or abilities.

## Rules

- **Generation:** one selector in the header, for every tab, starting at Gen 9 and saved. It decides
  which Pokémon, types and attacks exist, each Pokémon's types, and the type chart (Gen 1, Gen 2-5 and
  Gen 6+ differ). All games of a generation count together.
- **Changing generation never changes saved picks or the team.** Something that doesn't exist in the
  chosen generation stays, says so in its type plate, and is left out of results.
- **Search by name** sits above every set of type buttons. Choosing sets types and name, clears the
  attacks, and limits attack choices to types the Pokémon has a damaging move for. Changing a type by
  hand makes it a custom entry again.
- **Learnable attacks:** what the Pokémon or an earlier evolution of it can learn in that generation.
  Status moves, fixed-damage moves and Hidden Power (no fixed type) don't count. Own types fill free
  attack slots only if it can learn them.
- **Matching Pokémon (Pokémon tab):** everything with exactly the chosen types, in both views.
- **Suggested teammates (Team tab):** ranked by how many uncovered squares each would make Good, with
  the four learnable attack types that fill the most. Choosing one adds it with those attacks.
- **Rows:** one evolution family per line, with pixel art, each member clickable. On the matching
  panel, members with other types are dimmed.
- **Forms** are listed only when their types differ from the usual form (Alolan Raichu, Heat Rotom).

## Approaches

1. **Ship a trimmed copy of PokéAPI's data and art, refreshed by a script (chosen):** instant search
   and no dependence on their servers; a new game needs the script run again.
2. Call PokéAPI live: always current, but about 270 KB per Pokémon and thousands of requests to rank
   suggestions.

## Non-goals

Moves by name, move power, stats, abilities, and a generation option for the CLI (it uses Gen 6+).
