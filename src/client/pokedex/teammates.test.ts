import { afterEach, expect, it } from 'vitest';
import { GAMES } from '../../shared/games';
import { pairingCoverage, uniqueCounts } from '../../shared/team';
import type { SuggestionGoal } from '../state/picks';
import { chosenGame, cutoffs, pickPokemon, pickToPokemon, resetPicks } from '../state/picks';
import { pairingsFor, pokedexFor } from './pokedex';
import { suggestTeammates } from './teammates';

afterEach(resetPicks);

it.each<[string, SuggestionGoal, boolean]>([
  ['sword-shield', 'total', true],
  // Some of these have an own type that adds nothing, but still overlaps.
  ['sword-shield', 'common', true],
  ['sword-shield', 'common', false],
  ['sun-moon', 'common', true],
])('says what each would cover and overlap once added (%s, %s, extras %s)', (id, goal, useExtras) => {
  const game = GAMES.find((known) => known.id === id);
  if (!game) throw new Error(`No game ${id}`);
  chosenGame.value = game;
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

  const options = { members, cutoffs: cutoffs.value, game, goal, required: undefined };
  const { lines } = suggestTeammates(options, useExtras);
  expect(lines.length).toBeGreaterThan(10);
  const said = lines.map(({ best, covers, taken }) => ({
    name: best.entry.name,
    covers,
    taken: members.map(({ index }) => taken.find((loss) => loss.index === index)?.count ?? 0),
  }));
  const happens = lines.map(({ best }) => {
    const attacks = best.attacks.map(({ name }) => name);
    const added = pickToPokemon({ ...pickPokemon(best.entry), attacks });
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
