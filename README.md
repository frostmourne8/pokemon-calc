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

Over `https` a phone can install it: open the site, then choose **Install app** or **Add to Home
screen** in the browser menu.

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

- The type chart is the one used since Generation 6.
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
- Coverage counts every enemy of one or two types, 171 in all. A team covers one if any member has a
  good matchup against it at the current cutoff. The enemy attacks with whichever of its own types
  hurts more.

## Layout and checks

- `src/shared`: calculations. `src/cli`: commands. `src/client`: the Preact app.
- `pnpm lint`, `pnpm typecheck` and `pnpm test` check the code.
- `pnpm test:e2e` runs the app in a real browser (Microsoft Edge locally) at phone, tablet and
  desktop sizes, and saves screenshots in `e2e/screenshots/`.
