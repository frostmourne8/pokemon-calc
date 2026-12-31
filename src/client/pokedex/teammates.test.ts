import { afterEach, describe, expect, it } from 'vitest';
import type { Game } from '../../shared/games';
import { DEFAULT_GAME, findGame, GAMES } from '../../shared/games';
import { isGoodMatchup, withStrengths } from '../../shared/matchups';
import type { Pokemon } from '../../shared/pokemon';
import { pairingCoverage, uniqueCounts } from '../../shared/team';
import type { SuggestionGoal } from '../state/picks';
import { chart, chosenGame, chosenMaxLevel, cutoffs, pickPokemon, resetPicks } from '../state/picks';
import { pickToPokemon, strengthsToLearn, suggestedAttacks, typesToLearn } from '../state/pick-attacks';
import { loadAttacks } from './attacks';
import { commonPairings, pairingsFor, pokedexFor } from './pokedex';
import type { ReplacementLine, SuggestedLine, Suggestions, SuggestOptions } from './teammates';
import { suggestAttacks, suggestReplacements, suggestTeammates } from './teammates';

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
    const { typesFor, strengthsFor } = suggestedAttacks(useExtras);
    const enemies = pairingsFor(chosenGame.value, maxLevel);
    const { members } = lines[0] ?? { members: [] };
    // A few of them, since every set of attacks is tried.
    for (const { entry, pick, filled } of new Set([...lines.slice(0, 5).map(({ best }) => best), ...members])) {
      const pokemon = pickToPokemon(pick);
      if (!pokemon) throw new Error(`Can't use ${entry.name}`);
      const strengths = strengthsFor(entry) ?? {};
      /** As a set, since an attack doesn't count when others make it weak. */
      const count = (attacks: typeof pokemon.attacks): number =>
        enemies.filter((enemy) => isGoodMatchup(withStrengths({ ...pokemon, attacks }, strengths, enemies), enemy, cutoffs.value)).length;
      const choices = typesFor(entry).flatMap((name) => chart.value.find(name) ?? []);
      let most = 0;
      const tryAll = (chosen: typeof choices, from: number): void => {
        // No slot stays empty.
        if (chosen.length === Math.min(4, choices.length)) most = Math.max(most, count(chosen));
        if (chosen.length === 4) return;
        choices.slice(from).forEach((type, i) => {
          tryAll([...chosen, type], from + i + 1);
        });
      };
      tryAll([], 0);
      expect(filled, entry.name).toBe(most);
      // What is counted is what it joins the team with.
      expect(enemies.filter((enemy) => isGoodMatchup(pokemon, enemy, cutoffs.value)).length, entry.name).toBe(filled);
      expect(pick.moveset?.length, entry.name).toBeLessThanOrEqual(4);
    }
    // Slow when other tests run too.
  }, 20_000);
});

it.each([
  ['Salazzle', null],
  ['Barboach', 15],
  ['Pawniard', 30],
])('suggests nothing for %s that another set of attacks would beat, going by strength (max level %s)', async (name, maxLevel) => {
  const game = findGame('scarlet-violet') ?? DEFAULT_GAME;
  chosenGame.value = game;
  chosenMaxLevel.value = maxLevel;
  await loadAttacks(game);
  const entry = pokedexFor(game).find((known) => known.name === name);
  const pokemon = entry && pickToPokemon(pickPokemon(entry));
  if (!entry || !pokemon) throw new Error(`No ${name}`);
  const pick = pickPokemon(entry);
  const toLearn = strengthsToLearn(pick, true) ?? {};
  const learnable = (typesToLearn(pick, true) ?? []).flatMap((type) => chart.value.find(type) ?? []);
  const member = { index: 0, pokemon: { ...pokemon, learnable }, extras: [], toLearn };
  const options = { members: [member], cutoffs: cutoffs.value, game, goal: 'total', maxLevel, required: undefined } as const;
  const enemies = pairingsFor(game, maxLevel);
  const count = (attacks: readonly (typeof learnable)[number][]): number =>
    enemies.filter((enemy) => isGoodMatchup(withStrengths({ ...pokemon, attacks }, toLearn, enemies), enemy, cutoffs.value)).length;
  let most = 0;
  const tryAll = (chosen: readonly (typeof learnable)[number][], from: number): void => {
    // What it has only goes to make room.
    if (chosen.length === 4 || pokemon.attacks.every((type) => chosen.includes(type))) most = Math.max(most, count(chosen));
    if (chosen.length === 4) return;
    learnable.slice(from).forEach((type, i) => {
      tryAll([...chosen, type], from + i + 1);
    });
  };
  tryAll([], 0);
  const [offer] = suggestAttacks(options).lines[0]?.offers ?? [];
  expect(offer?.filled ?? 0).toBe(most - count(pokemon.attacks));
});

describe('replacements', () => {
  const NAMES = ['Corviknight', 'Salazzle', 'Azumarill', 'Garchomp', 'Pawniard'];

  interface SetUp {
    readonly game: Game;
    readonly members: SuggestOptions['members'];
    readonly pairings: readonly Pokemon[];
    readonly options: SuggestOptions;
    readonly families: ReadonlySet<number>;
    readonly found: Suggestions<ReplacementLine>;
  }

  async function setUp(goal: SuggestionGoal, required?: string): Promise<SetUp> {
    const game = findGame('scarlet-violet') ?? DEFAULT_GAME;
    chosenGame.value = game;
    await loadAttacks(game);
    const dex = pokedexFor(game);
    const entries = NAMES.flatMap((name) => dex.find((known) => known.name === name) ?? []);
    const members = entries.flatMap((entry, index) => {
      const pokemon = pickToPokemon(pickPokemon(entry));
      return pokemon ? [{ index, pokemon, extras: [] }] : [];
    });
    expect(members).toHaveLength(NAMES.length);
    const pairings = pairingsFor(game);
    const options = {
      members,
      cutoffs: cutoffs.value,
      game,
      goal,
      maxLevel: null,
      required: pairings.find((pairing) => pairing.type1.name === required && !pairing.type2),
    };
    const families = new Set(entries.map(({ family }) => family));
    // The sixth has no type.
    const found = suggestReplacements(options, suggestedAttacks(true), { caught: null, maxLevel: null }, NAMES.length + 1, families);
    return { game, members, pairings, options, families, found };
  }

  it.each<SuggestionGoal>(['total', 'common'])('say what each swap would gain and lose in all (%s)', async (goal) => {
    const { game, members, pairings, found } = await setUp(goal);
    const { toPick } = suggestedAttacks(true);
    const team = members.map(({ pokemon }) => pokemon);
    const common = commonPairings(game, null);
    const covered = (pokemon: typeof team): ReadonlySet<unknown> =>
      new Set(
        pairingCoverage(pokemon, cutoffs.value, pairings).flatMap(({ pairing, memberIndexes }) =>
          memberIndexes.length > 0 ? [pairing] : [],
        ),
      );
    const before = covered(team);
    expect(found.lines.length).toBeGreaterThan(10);
    for (const { members: line, best, gains, loses, factsFor } of found.lines) {
      for (const replacement of line) {
        const { entry, swaps, good } = replacement;
        expect(swaps).toHaveLength(6);
        for (const [place, swap] of swaps.entries()) {
          const added = pickToPokemon(toPick(entry, swap.attacks.map(({ name }) => name)));
          if (!added) throw new Error(`Can't use ${entry.name}`);
          const after = covered([...team.filter((_, i) => i !== place), added]);
          const gained = pairings.filter((pairing) => after.has(pairing) && !before.has(pairing));
          const lost = pairings.filter((pairing) => before.has(pairing) && !after.has(pairing));
          const count = (list: typeof pairings): number => list.filter((pairing) => common.has(pairing)).length;
          expect([swap.filled, swap.common]).toEqual([gained.length - lost.length, count(gained) - count(lost)]);
          expect(good.includes(place)).toBe((goal === 'common' ? swap.common : swap.filled) > 0);
          if (replacement === best && place === good[0]) {
            expect([gains.count, loses.count]).toEqual([gained.length, lost.length]);
            expect([gains.commons.length, loses.commons.length]).toEqual([count(gained), count(lost)]);
          }
          if (replacement === best) {
            const facts = factsFor(place);
            expect([facts.gains.count, facts.loses.count]).toEqual([gained.length, lost.length]);
            expect(facts.covers).toBe(covered([added]).size);
          }
        }
      }
    }
  });

  it('come with the best first, by the best place for each, and never from a line on the team', async () => {
    const { families, found } = await setUp('total');
    const counts = found.lines.map(({ best }) => best.filled);
    expect(counts).toEqual(counts.toSorted((a, b) => b - a));
    for (const { best } of found.lines) {
      expect(best.filled).toBe(Math.max(...best.swaps.map(({ filled }) => filled)));
      expect(best.good.map((place) => best.swaps[place]?.filled)).toEqual(
        best.swaps.map(({ filled }) => filled).filter((filled) => filled > 0).toSorted((a, b) => b - a),
      );
      // Nothing is lost with the one that has no type.
      expect(best.good[0]).toBe(5);
      expect(families.has(best.entry.family)).toBe(false);
    }
  });

  it('all cover the chosen square, whoever they are good to replace', async () => {
    const { options, found } = await setUp('total', 'Wat');
    const { required } = options;
    if (!required) throw new Error('No square');
    const { toPick } = suggestedAttacks(true);
    expect(found.lines.length).toBeGreaterThan(0);
    for (const { best } of found.lines) {
      for (const place of best.good) {
        const attacks = best.swaps[place]?.attacks ?? [];
        const pokemon = pickToPokemon(toPick(best.entry, attacks.map(({ name }) => name)));
        expect(pokemon && isGoodMatchup(pokemon, required, cutoffs.value)).toBe(true);
      }
    }
  });
});
