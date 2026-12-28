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

- **Generation**, in the header, sets the games every tab is about: which Pokémon, types and attacks
  exist, and the type chart, which changed in Gen 2 and Gen 6. Your team is never changed by it; members
  those games don't have say so and are left out of results.
- **Search by name** fills in a Pokémon's types and name and offers only the attack types it can learn.
  Change its types by hand to go back to a custom entry.
- The Pokémon tab lists the Pokémon with the types you picked. The Team tab suggests the ones that would
  cover the most squares your team doesn't, with the attacks to do it.
- An attack type counts as learnable if the Pokémon, or one it evolved from, learns a damaging move of
  that type in any game of the generation. Fixed-damage moves and Hidden Power don't count.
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

- The web app uses the type chart of the chosen generation; the CLI uses the one since Generation 6.
- An attack's damage is its effectiveness against each of the target's types, multiplied together,
  then ×1.5 if the attacker shares the attack's type.
- A Pokémon's own types fill its empty attack slots, up to four attacks.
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
- Coverage counts every enemy of one or two types, 171 in all from Gen 6 on. A team covers one if any member has a
  good matchup against it at the current cutoff. The enemy attacks with whichever of its own types
  hurts more.

## Layout and checks

- `src/shared`: calculations. `src/cli`: commands. `src/client`: the Preact app.
- `pnpm lint`, `pnpm typecheck` and `pnpm test` check the code.
- `pnpm test:e2e` runs the app in a real browser (Microsoft Edge locally) at phone, tablet and
  desktop sizes, and saves screenshots in `e2e/screenshots/`.
