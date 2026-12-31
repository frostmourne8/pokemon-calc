# Where the data comes from

For whoever adds the next game or a new kind of data. The app never calls these sources: scripts copy what
it needs into the repo.

```sh
pnpm update-pokedex   # a few seconds; rewrites the generated files below
```

Generated, so change the scripts and never these: `src/client/pokedex/pokedex.json`,
`src/client/pokedex/attacks/<game id>.json` and `public/sprites/`. Their columns are described by the row
types in `src/client/pokedex/pokedex.ts` and `attacks.ts`, which have to change along with the scripts.

## Sources

| Source | Used for | Read by | Version |
| --- | --- | --- | --- |
| [PokéAPI CSVs](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv) | Names, kinds ("Mouse Pokémon"), types now and before, base stats, evolutions, who learns what and how, TM numbers, Pokédexes, DLC, where Pokémon are found up to Sword/Shield | `scripts/update-pokedex.ts` | latest |
| [PokéAPI sprites](https://github.com/PokeAPI/sprites) | Pixel art; only missing files are fetched | `scripts/update-pokedex.ts` | latest |
| [Pokémon Showdown](https://github.com/smogon/pokemon-showdown) (MIT) `data/` | What attacks do in each game: type, kind, power, PP, and the short description | `scripts/moves.ts` | fixed commit |
| [Serebii](https://www.serebii.net) attack pages | The same for Legends: Arceus and Legends: Z-A, which Showdown doesn't have | `scripts/moves.ts` | latest |
| [PKHeX](https://github.com/kwsch/PKHeX) (GPL-3.0) `PKHeX.Core/` | Levels Pokémon are found at in Scarlet/Violet, both Legends games and Brilliant Diamond/Shining Pearl | `scripts/pkhex.ts` | fixed commit |
| Serebii, by hand | The short lists below | constants in the code | – |

To take newer Showdown or PKHeX data, change the commit in the URL at the top of the script. Read what
changed first: both are read by pattern or by byte position, not through an interface they promise to keep.

### What to know about each

**PokéAPI**
- Its attack facts (`moves.csv` and `move_changelog.csv`) miss changes in the newest games. Use Showdown.
- `encounters.csv` has no places after Sword/Shield. That is why PKHeX is here. Look again before writing a
  PKHeX reader for a new game; PokéAPI is easier to use and has versions, methods and conditions too.
- Conditions such as `story-progress-hall-of-fame` say what waits for the end of the story, but only where
  someone filled them in: well for Sword/Shield, hardly elsewhere.
- It doesn't say which *forms* need DLC, when a TM can be had, or who the starters are.
- Older values are listed by the *last* generation they held in; see `pastRow`.
- `move_flavor_text.csv` (10 MB) has the games' own attack descriptions in many languages. It isn't used:
  they are vaguer than Showdown's ("may make the target flinch", without the chance).

**Showdown**
- `data/moves.ts` is the newest generation. `data/mods/gen8`, `gen7` and so on hold only what differs from
  the next newer one, so they are applied one after another. `gen7letsgo` and `gen8bdsp` go on
  top of their generation.
- `data/text/moves.ts` has the descriptions, with older ones nested as `gen4: { … }` in the same way.
  `shortDesc` is used, about 50 characters; `desc` goes into every exception.
- `basePower` is for one hit. How often an attack hits is read from its description by
  `src/client/pokedex/hits.ts` ("Hits 2-5 times", "Hits twice", "Each hit can miss"), so check that when the
  wording changes. Serebii's texts for the Legends games don't say it that way, so those count as one hit.
- Some names differ from PokéAPI's, such as Vise Grip; see `MOVE_KEYS`.

**Serebii**
- Pages are HTML, with accents as entities. The attack tables have name, type, kind, PP (a cooldown in seconds in Z-A),
  power, for Arceus also accuracy, and last the game's own description.
- It has nothing for Double Hit's kind in Legends: Arceus; `factsOf` makes up for it.

**PKHeX**
- `Resources/legality/wild/` has a binary table for each game, with its own row layout. The layout is only
  written down in the C# that reads it, in `Legality/Encounters/`. Work it out there; don't guess from the bytes.
- Gifts, trades and one-time encounters aren't in the tables but in code: `Legality/Encounters/Data/`.
- Form numbers aren't PokéAPI's; exceptions are in `FORMS` in `update-pokedex.ts`.
- It knows no end of the story, except what follows from raid stars or places (`inScarlet`, `raids`).

## Kept by hand

No source has these. Keep them short, and say in the comment where they come from.

| What | Where |
| --- | --- |
| Games, their ids and their PokéAPI names | `src/shared/games.ts` |
| Type charts (the update checks them against PokéAPI) | `src/shared/types.ts` |
| Starters | `src/client/pokedex/starters.ts` |
| First TM number that came with DLC | `FIRST_DLC_TM` in `src/client/pokedex/attacks.ts` |
| Games with cooldowns in place of PP | `usesCooldown` in `src/client/pokedex/attacks.ts` |
| Attacks that take two turns or faint the user | `src/client/pokedex/move-costs.ts` |
| Attacks whose damage ignores types | `src/client/pokedex/untyped-moves.ts` |
| TMs only sold after the story | `LATE_TMS` in `scripts/update-pokedex.ts` |
| Forms that need DLC, and Mega Evolutions that don't | `FORMS_FROM_DLC`, `NOT_FROM_DLC`, `NOT_IN_DEX`, same file |
| Species that evolve only from a regional form | `EVOLVES_FROM_REGION`, same file |
| Games without breeding, and what waits for the Champion | `NO_BREEDING`, `AFTER_STORY`, `FOG_WAITS`, `SKY_WAITS`, same file |

## Adding a game

Pokémon Champions is left out on purpose (`LEFT_OUT` in `scripts/update-pokedex.ts`). Without levels, places or
evolving, it needed exceptions everywhere. Weigh that up before adding another battle-only game.

1. **See what PokéAPI has.** Find its `identifier` in `version_groups.csv`, DLC included, and check that
   `pokemon_moves.csv` has rows for it. Until it does there is nothing to add. Once it does, the update stops
   with "Missing games … in src/shared/games.ts".
2. **Add it to `GAMES`.** The id is saved in people's browsers and backups, so it can never change. A new
   generation also needs its number in `GENERATIONS`, and its type chart if that changed. The list order is
   the column order in `pokedex.json`.
3. **Tell `readMoves` where its attacks come from**: a generation, a Showdown mod or a Serebii page. When
   Showdown moves on to a new generation, `data/moves.ts` becomes that one, and the one before turns into a
   mod: update the commit, the generation numbers and the `older` list together.
4. **Find its levels.** Check `encounters.csv` first, then PKHeX: a reader in `pkhex.ts`, returned from
   `readSpots`. The app counts on levels: without them, the max level, the
   Caught tab's groups and the default attacks have nothing to go by.
5. **Go through the lists by hand** above. TypeScript insists on the starters; nothing insists on the rest.
6. **Run `pnpm update-pokedex` and read the diff.** Older games should only change where a source did. The
   script throws on names it can't match or attacks without facts or a description. Fix the cause rather than
   leaving it out.
7. **Compare a few with the game or Serebii**: a regional form, a DLC Pokémon, a version exclusive, one that
   evolves by trade, a TM, the level of something early. The tests in `src/client/pokedex/` have examples to add to.
8. Run `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm test:e2e`, and update the README where it says
   which games something is known for.

## Known gaps

- After the story: unknown for Brilliant Diamond/Shining Pearl and Legends: Arceus, and only for raids,
  Blueberry Academy and Hyperspace in Scarlet/Violet and Legends: Z-A.
- Version exclusives: unknown for the four games that go by PKHeX.
- Levels: incomplete for some Pokémon in Gen 5 and 6.
- When TMs can be had: only the Sword/Shield Battle Tower ones are known.

When you find a new source, a trap or a gap, add it here.
