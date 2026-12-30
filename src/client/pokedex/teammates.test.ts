import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_GAME, findGame, GAMES } from '../../shared/games';
import { isGoodMatchup } from '../../shared/matchups';
import { pairingCoverage, uniqueCounts } from '../../shared/team';
import type { SuggestionGoal } from '../state/picks';
import { chart, chosenGame, chosenMaxLevel, cutoffs, pickPokemon, resetPicks } from '../state/picks';
import { pickToPokemon, suggestedAttacks } from '../state/pick-attacks';
import { loadAttacks } from './attacks';
import { pairingsFor, pokedexFor } from './pokedex';
import type { SuggestedLine } from './teammates';
import { suggestTeammates } from './teammates';

afterEach(resetPicks);

it.each<[string, SuggestionGoal, boolean]>([
  ['sword-shield', 'total', true],
  // Some of these have an own type that adds nothing, but still overlaps.
  ['sword-shield', 'common', true],
  ['sword-shield', 'common', false],
  ['sun-moon', 'common', true],
])('says what each would cover and overlap once added (%s, %s, extras %s)', async (id, goal, useExtras) => {
  const game = GAMES.find((known) => known.id === id);
  if (!game) throw new Error(`No game ${id}`);
  chosenGame.value = game;
  await loadAttacks(game);
  const members = ['Drapion', 'Cottonee'].flatMap((name, index) => {
    const entry = pokedexFor(game).find((known) => known.name === name);
    const pokemon = entry && pickToPokemon(pickPokemon(entry));
    return pokemon ? [{ index, pokemon, extras: [] }] : [];
  });
  expect(members).toHaveLength(2);
  const team = members.map(({ pokemon }) => pokemon);
  const uniques = (pokemon: typeof team): readonly number[] =>
    uniqueCounts(pairingCoverage(pokemon, cutoffs.value, pairingsFor(game)), pokemon.length);
  const before = uniques(team);

  const options = { members, cutoffs: cutoffs.value, game, goal, maxLevel: null, required: undefined };
  const { lines } = suggestTeammates(options, suggestedAttacks(useExtras));
  expect(lines.length).toBeGreaterThan(10);
  const said = lines.map(({ best, covers, taken }) => ({
    name: best.entry.name,
    covers,
    taken: members.map(({ index }) => taken.find((loss) => loss.index === index)?.count ?? 0),
  }));
  const happens = lines.map(({ best }) => {
    const added = pickToPokemon(best.pick);
    if (!added) throw new Error(`Can't use ${best.entry.name}`);
    const after = uniques([...team, added]);
    return {
      name: best.entry.name,
      covers: uniques([added])[0],
      taken: before.map((count, i) => count - (after[i] ?? 0)),
    };
  });
  expect(said).toEqual(happens);
});

describe('the attacks of a suggestion', () => {
  async function linesAt(maxLevel: number | null, useExtras: boolean): Promise<readonly SuggestedLine[]> {
    const game = findGame('scarlet-violet') ?? DEFAULT_GAME;
    chosenGame.value = game;
    chosenMaxLevel.value = maxLevel;
    await loadAttacks(game);
    const options = { members: [], cutoffs: cutoffs.value, game, goal: 'total', maxLevel, required: undefined } as const;
    return suggestTeammates(options, suggestedAttacks(useExtras), { caught: null, maxLevel }).lines;
  }

  it.each([
    [10, true],
    [10, false],
    [40, true],
    [40, false],
    [null, true],
    [null, false],
  ])('are the best four types that it can have by the max level (%s, extras %s)', async (maxLevel, useExtras) => {
    const lines = await linesAt(maxLevel, useExtras);
    expect(lines.length).toBeGreaterThan(5);
    const { typesFor } = suggestedAttacks(useExtras);
    const enemies = pairingsFor(chosenGame.value, maxLevel);
    const { members } = lines[0] ?? { members: [] };
    for (const { entry, pick, filled } of [...lines.map(({ best }) => best), ...members]) {
      const pokemon = pickToPokemon(pick);
      if (!pokemon) throw new Error(`Can't use ${entry.name}`);
      const covers = (types: typeof pokemon.attacks): readonly boolean[] =>
        enemies.map((enemy) => isGoodMatchup({ ...pokemon, attacks: types }, enemy, cutoffs.value));
      const count = (sets: readonly (readonly boolean[])[]): number =>
        enemies.filter((_, i) => sets.some((set) => set[i])).length;
      const singles = typesFor(entry).flatMap((name) => {
        const type = chart.value.find(name);
        return type ? [covers([type])] : [];
      });
      let most = 0;
      const tryAll = (chosen: readonly (readonly boolean[])[], from: number): void => {
        most = Math.max(most, count(chosen));
        if (chosen.length === 4) return;
        singles.slice(from).forEach((set, i) => {
          tryAll([...chosen, set], from + i + 1);
        });
      };
      tryAll([], 0);
      expect(filled, entry.name).toBe(most);
      // What is counted is what it joins the team with.
      expect(count([covers(pokemon.attacks)]), entry.name).toBe(filled);
      expect(pick.moveset?.length, entry.name).toBeLessThanOrEqual(4);
    }
  });
});
