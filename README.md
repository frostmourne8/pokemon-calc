# Pokémon type calculator

Works out type matchups for a Pokémon, a battle or a whole team. There is a web app and a CLI, and
both use the same calculations. It knows types only: no species, stats, abilities, items or weather.

## Web app

```sh
pnpm install
pnpm dev      # http://localhost:5173
```

Your picks, team and cutoffs are saved in the browser on that device. On the Team tab, **Export team**
saves the team to a JSON file and **Import team** loads one back. `pnpm build` writes a static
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

- **Game**, in the header, sets the game every tab is about: which Pokémon, types and attacks
  exist, and the type chart, which changed in Gen 2 and Gen 6. Your team is never changed by it; members
  those games don't have say so and are left out of results.
- **Include DLC** appears for Sword/Shield, Scarlet/Violet and Legends: Z-A. Without it, only the
  Pokémon in the regional Pokédex that the game comes with count, in the forms you can get there:
  Sword/Shield has Galarian Farfetch'd but not the Normal/Flying one. With it, so does everything else
  that works in the game, including Pokémon that can only be transferred in. Attacks added by DLC always
  count, because the data doesn't tell them apart. After adding a game with DLC, check the lists of forms
  in `scripts/update-pokedex.ts`.
- **Good above** and **Bad below**, also in the header, set what counts as a good or bad matchup on every
  tab, half a step at a time.
- **Search by name** fills in a Pokémon's types and name and offers only the attack types it can learn.
  Change its types by hand to go back to a custom entry.
- The Pokémon tab lists the Pokémon with the types you picked. The Team tab suggests the ones that would
  cover the most squares your team doesn't, with the attacks to do it. Choose a square in the grid, or
  one of the uncovered commons, to see only those that can cover it, in the same order; choose it
  again, or **Clear**, to see all. Adding a suggested teammate clears it too. Evolution lines that would add nothing are left out;
  in the rest, those that add nothing or don't cover the square are faded.
  Turn off **Extra attacks** to go by own types alone. A box shows what the Pokémon would add: squares
  that would be unique to it, and how many are common. Below, for the best of the line: all it covers, the
  common combinations it adds, and whose unique squares it overlaps. Point at a Pokémon to see
  the squares it would fill, marked with a plus in the grid, and what each member's unique count would become.
- Small marks in the suggestions show who is hard to get: legendary or mythical (a star), evolves by
  trading and can't be found in the game (arrows), not in every version (a half-filled circle), or only found
  after beating the game (a flag). Point at one for the details. Waiting is only known where the data says
  so: well for Sword/Shield, and for a few in older games. Where Pokémon
  are found isn't known for Brilliant Diamond/Shining Pearl, Scarlet/Violet or either Legends game, so
  nobody is marked by version there.
- **Suggested attacks**, beside the teammates, lists attacks that would make those on the team cover more,
  one at a time and the best set together. Attacks you chose stay; an own type can make way, and the
  number allows for that.
- On the Team tab, choose a member's name or types to highlight what it covers. "Unique" counts the
  squares that no one else on the team covers.
- Common type combinations are outlined in the grids: those with at least three evolution lines in the
  chosen game, 28 of the 113 in Scarlet/Violet. Coverage counts say how many are common. Suggested
  teammates can go by total coverage, or by common coverage first and the rest after. This
  says how many such Pokémon exist, not how often you meet them.
- An attack type counts as learnable if the Pokémon, or one it evolved from, learns a damaging move of
  that type in the chosen game. Fixed-damage moves and Hidden Power don't count.
- The data and art are a copy from [PokéAPI](https://pokeapi.co). `pnpm update-pokedex` refreshes them
  after a new game. The art is © The Pokémon Company.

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
- A Pokémon's own types fill its empty attack slots, up to four attacks. The web app doesn't offer them
  as attacks to pick, since they already count.
- A matchup compares your best attack against a type with that type's attack against you. Above the
  upper cutoff (default 3) it is good; below the lower cutoff (default 0.5) it is bad.
- If you cannot damage a type but it can damage you, the matchup is bad. If neither can damage the
  other, it is neither good nor bad.
- The Pokémon tab's grid applies the same cutoffs to every type combination. Green is good and red is
  bad. 💥 marks very good and 💀 very bad: twice as far as the cutoff, so above 6 or below 0.25 by
  default.
- The Pokémon tab's Opponent view turns that around: each square is a type combination you could use,
  attacking with its own types, and green is still good for you. There, 💪 marks very good and 🥀
  very bad. Team members that are good matchups with their saved attacks are listed below the grid.
- On the Battle tab, an opponent's own types always count as attacks, plus any extra ones you add.
  Your team is ranked by damage dealt compared with damage taken, then by damage dealt. When
  neither can damage the other, that ranks just below even.
- Attacks you try on a team member, there or on the Pokémon tab, last until you leave the tab, and
  change the saved team only if you press **Save to team**.
- Coverage counts every enemy of one or two types. A team covers one if any member has a good matchup
  against it at the current cutoff. The enemy attacks with whichever of its own types hurts more.
- In the web app, type combinations that no Pokémon in the chosen game has aren't counted: 113
  of the 171 exist in Scarlet/Violet (151 with DLC), and 33 of 120 in Red/Blue/Yellow. They are striped green on the Team tab, where
  only real gaps should stand out, and empty on the Pokémon tab. The CLI counts them all.

## Layout and checks

- `src/shared`: calculations. `src/cli`: commands. `src/client`: the Preact app.
- Windows at least 88rem wide and 40rem tall show each tab as three columns that scroll on their own.
  The columns are in `src/client/pages/pages.module.css`; other files repeat the same condition.
- `pnpm lint`, `pnpm typecheck` and `pnpm test` check the code.
- `pnpm test:e2e` runs the app in a real browser (Microsoft Edge locally) at phone, tablet,
  desktop and wide sizes, and saves screenshots in `e2e/screenshots/`.
