# Pokémon type calculator

Works out type matchups for a Pokémon, a battle or a whole team. There is a web app and a CLI, and
both use the same calculations. They go by types only, not stats, abilities, items or weather.

## Web app

```sh
pnpm install
pnpm dev      # http://localhost:5173
```

Your picks, teams, caught lists and settings are saved in the browser on that device. In the settings,
behind the gear at the top, **Export** saves all of it, for every game, to a JSON file, and **Import** loads
one back in place of what was there. Files from when teams and caught lists were exported apart still work,
and replace only their own part. `pnpm build` writes a static
site to `dist/`. Host it at the root of a site that serves `index.html` for unknown paths.

Search engines are asked not to list the site: by a tag in `index.html`, and by `public/_headers`, which
Cloudflare Pages reads and which covers the pictures too. Don't block them in a `robots.txt` as well, or they
won't see the request.

To reach it from other devices on a Tailscale network, serve the build and forward a port to it:

```sh
pnpm build
pnpm preview                                 # http://127.0.0.1:4173, keep it running
tailscale serve --bg --https=8443 4173       # once; Tailscale remembers it
```

On Windows, `serve-at-startup.ps1` in the folder above this one keeps this app and `motivation-app`
running from startup. Run it as administrator, with its full path, to set that up or restart both.

Over `https` a phone can install it: open the site, then choose **Install app** or **Add to Home
screen** in the browser menu.

### Real Pokémon

- **Game**, in the settings, sets the game every tab is about: which Pokémon, types and attacks
  exist, and the type chart, which changed in Gen 2 and Gen 6. Each game has its own team, which
  comes back when you choose the game again. Members that a game doesn't have, such as after importing a
  team or leaving out DLC, say so and are left out of results.
- **Include DLC** appears for Sword/Shield, Scarlet/Violet and Legends: Z-A. Without it, only the
  Pokémon in the regional Pokédex that the game comes with count, in the forms you can get there:
  Sword/Shield has Galarian Farfetch'd but not the Normal/Flying one. With it, so does everything else
  that works in the game, including Pokémon that can only be transferred in. Attacks added by DLC always
  count, because the data doesn't tell them apart. After adding a game with DLC, check the lists of forms
  in `scripts/update-pokedex.ts`.
- **Good at** and **Bad below**, also in the settings, set what counts as a good or bad matchup on every
  tab, half a step at a time.
- **Search by name** fills in a Pokémon's types and name and offers only the attack types it can learn.
  **Find by type**, beside it on every tab, lists the game's Pokémon that have one or two types you pick; types that
  no Pokémon has together can't be picked.
- The **Pokémon** tab is all about one Pokémon. Choose one from your team, by name, or by type. A panel says who it is: types,
  what kind of Pokémon, art, its evolution line (press one to go to it), how soon you can have it, defences and base stats. Beside it is the grid, with the four attacks it goes by and
  every common type combination it is good or bad against. Choose one to see it in the grid.
- Below the grid is every attack it can learn in the chosen game, with the type, power, whether that goes by
  Attack or Special Attack, and PP, split into leveling up, TMs (with TRs or HMs), and other ways such as tutors, eggs and
  earlier evolutions. A Pokémon starts with attacks of different types: its own, then the first others it learns. Slots left over get
  the first status moves it learns. For one on your team without saved attacks, **Update** saves these.
  Of each it gets the strongest, by power (half of it for those that take two turns, such as Hyper Beam or Dig) and
  the stat that goes with it, and ones that knock out the user only if there is nothing else, from leveling up and TMs, leaving out TMs from after
  the story and, without DLC, those that came with it. With a max level, it only gets what it learns by leveling up until
  then, and later ones are greyed out below. Click one to add it, or again to take it
  out. When there are four, it takes the place of one of its type, or else of one whose type is there twice, or of the
  last one it started with; if you chose all four, take one out first. A green number is how many good matchups an attack would add, and a red one how
  many bad ones it would fix, in type combinations. Only the type of an attack counts for those. Status moves can be
  chosen too, as can the few attacks whose damage ignores types, such as Seismic Toss. They take a slot but
  don't count for coverage or matchups anywhere.
  Legends: Z-A has no PP, so there it is the seconds to wait. Where a choice covers several games, such as
  Red/Blue/Yellow, levels are the newest one's.
- **Add to team** there puts what you see in your team, with the attacks chosen for it, and so does **Replace a
  member**. That shows the team's grid with, for each member, how many type combinations and common ones the team would
  gain or lose if it made way. Point at a member, or tap it, to see which: a plus marks squares gained and a minus those lost.
  The attacks can still be changed meanwhile. For a member,
  **Update** keeps the attacks you tried, once there are any. A Pokémon found by name that is on your team
  already opens as that member.
- The Team tab counts what your team covers with the attacks its members have: those you saved, or else those they
  start with on the Pokémon tab at your max level. It suggests the Pokémon that would cover the most squares your team
  doesn't, each with the best attacks for that it can have by your max level, and adds them with those. Slots left
  over get other attacks that it can have. Choose a square in the grid, or
  one of the uncovered commons, to see only those that can cover it, in the same order; choose it
  again, or **Clear**, to see all. Adding a suggested teammate clears it too. Evolution lines that would add nothing are left out;
  in the rest, those that add nothing or don't cover the square are faded.
  **Extra attacks** are those a Pokémon has to be taught, with a TM, TR or HM or by a tutor. They count at any max
  level, since it isn't known when you can get them. Turn them off to go only by what it learns by leveling up. A box shows what the Pokémon would add: squares
  that would be unique to it, and how many are common. Below, for the best of the line: all it covers, the
  common combinations it adds, and whose unique squares it overlaps. Point at a Pokémon to see
  the squares it would fill, marked in the grid with why it is good there, and what each member's unique count would become.
  **Only caught** suggests only what you have checked off; the rest of each evolution line shows faded. Replacements
  for a full team can also be what those evolve into.
  Each box also shows the lowest level you can have the Pokémon at (**Lv. 15**), by finding, evolving or
  breeding it, in any version of the game. **Max level**, in the settings, suggests only those you can have by then, and counts
  only the type combinations you'd meet by then: coverage, uniques and commons all go by what can be caught
  or evolves by level alone up to that level, and the rest of the grid is striped like combinations that don't
  exist. The Pokémon tab goes by it too, for its grid and attacks. Raids
  count; places that open after the story count only when there is no other. Levels
  come from PokéAPI up to Sword/Shield, and after that from the tables in
  [PKHeX](https://github.com/kwsch/PKHeX), read by `scripts/pkhex.ts`.
- With a full team, **Suggested replacements** takes the place of the teammates: Pokémon that would make the team cover
  more in someone's place, by the best swap for each. The numbers are for the whole swap: what the new one adds with the
  best attacks it can have for it, less what only the old one covered, both listed below as **Gains** and **Loses**.
  Point at one to see the best swap in the grid, with a minus on what would be lost, and on each member what replacing
  that one would do; those worth replacing are framed. Point at a member under **Replaces** to see that swap instead, or press it to make it, which asks first. Or press the newcomer, and then the member who makes way. The old one's attacks
  and name go with it. Evolution lines that are on the team already are left out.
- The **Caught** tab lists every Pokémon in the chosen game to check off, grouped by
  level, ten levels at a time. Those of a line in the same group share a card, and
  the tab on its edge slides out the rest of the line, over the cards beside it. Those that
  take an item, friendship or the like to evolve are tucked away with what they evolve from, until you filter
  by name; those that evolve from a baby Pokémon, such as Pikachu, are where you can catch them. Each group shows how many you have. Caught Pokémon light up in their type colors.
  Filtering by name shows the whole line of each match. Each game
  has its own list, and DLC only changes which Pokémon are shown.
- Small marks in the suggestions show who is hard to get: legendary or mythical (a star), evolves by
  trading and can't be found in the game (arrows), not in every version (a half-filled circle), or only found
  after beating the game (a flag). Point at one for the details. Waiting is only known where the data says
  so: well for Sword/Shield, and for a few in older games. Where Pokémon
  are found isn't known for Brilliant Diamond/Shining Pearl, Scarlet/Violet or either Legends game, so
  nobody is marked by version there.
- **Suggested attacks**, beside the teammates, lists attacks that would make those on the team cover more,
  one at a time and the best set together. For a real Pokémon they are the strongest it can have of each type, with
  how it learns them, and it gets just those. **Extra attacks** decides whether those it has to be taught are there. Attacks you chose stay; one it only started with can make way, and the
  number allows for that. Attacks it only learns after the max level aren't suggested.
- The coverage grid and the commons still to cover are there before you add anyone, to help choose the first.
  So are the game's starters, in a row above the suggestions; the tab on each card slides out its evolutions.
  No filter applies to them.
  Where games with different starters are listed together, each has a row. Who they are is kept by hand in
  `src/client/pokedex/starters.ts`, because the data doesn't say; a new game has to be added there.
- **Add Pokémon** on the Team tab takes the place of the team while you choose one, by name or by type, and then its attacks. The grid marks what it would fill. **Edit** changes a member's attacks and its
  optional name, and saves as you go. It also turns a member into its next evolution, which keeps its attacks and any
  nickname; for another Pokémon, remove the member and add the new one. The numbers beside
  attacks in both are the squares the whole team would gain. **Remove** asks first.
- While the Team tab's grid is scrolled out of view, a small copy of it stays in the corner. Press it to go to the grid.
- A **?** beside a heading explains what is under it, on every tab.
- On the Team tab, point at a member to highlight what it covers, or press its name to keep that on, and the arrow at the end or the picture
  to see it on the Pokémon tab. Choose a square to see
  the members that cover it framed in green. "Unique" counts the
  squares that no one else on the team covers.
- Common type combinations are outlined in the grids: those with at least three evolution lines in the
  chosen game, 28 of the 113 in Scarlet/Violet. Coverage counts say how many are common. Suggested
  teammates can go by total coverage, or by common coverage first and the rest after. This
  says how many such Pokémon exist, not how often you meet them.
- An attack type counts as learnable if the Pokémon, or one it evolved from, learns a damaging move of
  that type in the chosen game. Fixed-damage moves and Hidden Power don't count.
  In Sword/Shield, neither do TMs from the Battle Tower, which opens after the story. When TMs become
  available isn't known for the other games.
- The data and art are a copy from [PokéAPI](https://pokeapi.co). `pnpm update-pokedex` refreshes them
  after a new game. The art is © The Pokémon Company. What attacks do in each game, and their descriptions, come from
  [Pokémon Showdown](https://github.com/smogon/pokemon-showdown), and for the Legends games from
  [Serebii](https://www.serebii.net); `scripts/moves.ts` reads both. Each game's attacks are a file in
  `src/client/pokedex/attacks/`, loaded when a tab needs it.
  [docs/data-sources.md](docs/data-sources.md) has the details and the steps for adding a game.

## CLI

Types use three-letter names. Write a Pokémon as `Type`, `Type/Type` or `Type/Type[Attack,Attack]`,
in quotes if it has brackets.

```sh
pnpm calc types
pnpm calc attack Fir Gra --offsets
pnpm calc battle Fir Gra/Nor
pnpm calc pokemon "Poi/Dra[Ele]" --upper 2
pnpm calc team Fir Wat/Gro
```

## How results are worked out

- The web app uses the type chart of the chosen game; the CLI uses the one since Generation 6.
- An attack's damage is its effectiveness against each of the target's types, multiplied together,
  then ×1.5 if the attacker shares the attack's type.
- Where attacks are chosen by type, a Pokémon's own types fill its empty slots, up to four attacks. The
  web app doesn't offer them as attacks to pick there, since they already count. With real attacks, from the
  Pokémon tab, only the types of those count.
- A matchup compares your best attack against a type with that type's attack against you. At the
  upper cutoff (default 3) or more it is good; below the lower cutoff (default 0.5) it is bad.
- If you cannot damage a type but it can damage you, the matchup is bad. If neither can damage the
  other, it is neither good nor bad.
- The Pokémon tab's grid applies the same cutoffs to every type combination. Green is good and red is
  bad. Two arrowheads up mark very good and two down very bad: more than twice as far as the cutoff, so above 6 or below 0.25
  by default.
- An icon says why a matchup is good: a sword if mostly for the damage dealt, a shield if mostly for the damage
  avoided, and scales for both. Each is compared with an ordinary matchup, 1.5× both ways, and has to be at least
  twice as far from it as the other to count as "mostly". It goes by types alone, not base stats. The icons are on the
  Pokémon tab's grid, on the Battle tab, and on the Team tab's grid for one highlighted member or a suggestion
  pointed at.
- On the Battle tab, choose who you are up against, by name or by types, to see who on your team to send
  out, and which attack to use. The opponent counts as having attacks of its own types,
  plus those you mark as used, which **Find an attack** looks up by name; once a real one has used four, only those count. "Maybe" marks worse ones that
  it could have learned by leveling up. The attack that does the most damage comes first.
  Your team is ranked by damage dealt compared with damage taken, then by damage dealt. When
  neither can damage the other, that ranks just below even.
- Attacks you try on a team member on the Pokémon tab last until you leave the tab, and change the saved
  team only if you press **Update**.
- Where real attacks are known, power counts too. An attack's strength is its power, times the hits it does on
  average (3 for one that hits 2 to 5 times), times the Pokémon's Attack or Sp. Atk; half of that if it takes two
  turns. An attack is **weak** if, against every type combination in the game that it is super effective against,
  another of the Pokémon's own attacks does at least 25% more damage. It has a mark of one bar out of three on its
  pill, and what rests on it is only **weakly** covered: pale green in the grids, not counted in coverage or
  suggestions. Any other attack covers whatever its type is good against. Against a single opponent, on the Battle
  tab, the attack that does the most damage there is used. An attack whose power varies is never weak.
- Coverage counts every enemy of one or two types. A team covers one if any member has a good matchup
  against it at the current cutoff. The enemy attacks with whichever of its own types hurts more.
- In the web app, type combinations that no Pokémon in the chosen game has aren't counted: 113
  of the 171 exist in Scarlet/Violet (151 with DLC), and 33 of 120 in Red/Blue/Yellow. They are striped green in
  the grids, so that only real gaps and matchups stand out. On the Pokémon tab, those that exist but aren't met by
  the max level are fainter, in the colour of how they will go. The CLI counts them all.

## Layout and checks

- `src/shared`: calculations. `src/cli`: commands. `src/client`: the Preact app.
- Windows at least 88rem wide and 40rem tall show the Team tab as three columns that scroll on their own.
  The Pokémon and Battle tabs are pages that scroll as one instead.
  The columns are in `src/client/pages/pages.module.css`; other files repeat the same condition.
- `pnpm lint`, `pnpm typecheck` and `pnpm test` check the code.
- `pnpm test:e2e` runs the app in a real browser (Microsoft Edge locally) at phone, tablet,
  desktop and wide sizes, and saves screenshots in `e2e/screenshots/`.
