import { describe, expect, it } from 'vitest';
import type { Game } from '../../shared/games';
import { findGame, GAMES, withDlc } from '../../shared/games';
import { AllTypes } from '../../shared/types';
import type { AttackDetails, Learned } from './attacks';
import { attackDetails, findAttack, loadAttacks } from './attacks';
import { pokedexFor } from './pokedex';

function gameNamed(id: string): Game {
  const game = findGame(id);
  if (!game) throw new Error(`No game ${id}`);
  // Everything counts here.
  return withDlc(game);
}

async function detailsOf(name: string, gameId: string): Promise<AttackDetails> {
  const game = gameNamed(gameId);
  const entry = pokedexFor(game).find((one) => one.name === name);
  const details = entry && attackDetails(await loadAttacks(game), entry.id);
  if (!details) throw new Error(`No ${name} in ${gameId}`);
  return details;
}

function find(details: AttackDetails, title: string, name: string): Learned | undefined {
  return details.sections.find((section) => section.title === title)?.attacks.find(({ attack }) => attack.name === name);
}

it('splits what is learned by leveling up from TMs and the rest', async () => {
  const charizard = await detailsOf('Charizard', 'scarlet-violet');
  expect(charizard.sections.map(({ title }) => title)).toEqual(['By leveling up', 'From TMs', 'Other ways']);
  const byLevel = charizard.sections[0]?.attacks.map(({ how }) => how) ?? [];
  expect(byLevel[0]).toBe('Evo.');
  expect(byLevel.at(-1)).toBe('Lv. 62');
  expect(find(charizard, 'By leveling up', 'Flare Blitz')).toMatchObject({
    how: 'Lv. 62',
    attack: { type: 'Fir', kind: 'physical', power: 120, uses: 15 },
  });
  expect(find(charizard, 'From TMs', 'Flamethrower')).toMatchObject({
    how: 'TM125',
    attack: { type: 'Fir', kind: 'special', power: 90, uses: 15 },
  });
  const numbers = charizard.sections[1]?.attacks.map(({ how }) => Number(how.slice(2))) ?? [];
  expect(numbers).toEqual(numbers.toSorted((a, b) => a - b));
});

it('names the kinds of machine that the game has', async () => {
  expect((await detailsOf('Grookey', 'sword-shield')).sections[1]?.title).toBe('From TMs and TRs');
  expect((await detailsOf('Charizard', 'gen-1')).sections[1]?.title).toBe('From TMs and HMs');
});

it('has attacks as they were in the game', async () => {
  const old = await detailsOf('Charizard', 'gen-1');
  // One Special, power from before it was lowered, and the type deciding what is special.
  expect(old.stats.map(({ label }) => label)).toEqual(['HP', 'Attack', 'Defense', 'Special', 'Speed']);
  expect(find(old, 'From TMs and HMs', 'Fire Blast')?.attack).toMatchObject({ power: 120, uses: 5, kind: 'special' });
  const ghost = await detailsOf('Gengar', 'gen-3');
  expect(find(ghost, 'From TMs and HMs', 'Shadow Ball')?.attack.kind).toBe('physical');
  const now = await detailsOf('Alakazam', 'scarlet-violet').catch(() => detailsOf('Alakazam', 'sun-moon'));
  expect(now.stats.find(({ label }) => label === 'Sp. Def')?.value).toBe(95);
  const before = await detailsOf('Alakazam', 'gen-5');
  expect(before.stats.find(({ label }) => label === 'Sp. Def')?.value).toBe(85);
});

it('has no power for what does no damage or varies', async () => {
  const garchomp = await detailsOf('Garchomp', 'gen-4');
  expect(find(garchomp, 'By leveling up', 'Sandstorm')?.attack).toMatchObject({ kind: 'status', power: null });
  expect(find(garchomp, 'By leveling up', 'Dragon Rage')?.attack).toMatchObject({ kind: 'special', power: null });
});

it('counts a cooldown in Legends: Z-A, where attacks do not run out', async () => {
  expect((await detailsOf('Charizard', 'legends-za')).usesCooldown).toBe(true);
  expect((await detailsOf('Charizard', 'scarlet-violet')).usesCooldown).toBe(false);
});

it('adds what only an earlier stage learns, saying which', async () => {
  const details = await detailsOf('Garchomp', 'scarlet-violet');
  const earlier = details.sections.find(({ title }) => title === 'Other ways')?.attacks ?? [];
  expect(earlier.length).toBeGreaterThan(0);
  expect(earlier.some(({ note }) => note === 'as Gible')).toBe(true);
  const own = new Set(details.sections.slice(0, 2).flatMap(({ attacks }) => attacks.map(({ attack }) => attack.name)));
  expect(earlier.filter(({ attack }) => own.has(attack.name))).toEqual([]);
});

it('says which TMs wait for the end of the story or need DLC', async () => {
  const grookey = await detailsOf('Grookey', 'sword-shield');
  expect(find(grookey, 'From TMs and TRs', 'Giga Drain')?.note).toBe('after the story');
  const charizard = await detailsOf('Charizard', 'scarlet-violet');
  const dlc = charizard.sections[1]?.attacks.filter(({ note }) => note === 'DLC').map(({ how }) => Number(how.slice(2))) ?? [];
  expect(Math.min(...dlc)).toBeGreaterThanOrEqual(172);
});

it('knows every Pokémon in every game, and agrees with the attack types offered for it', async () => {
  for (const { id } of GAMES) {
    const game = gameNamed(id);
    const data = await loadAttacks(game);
    for (const entry of pokedexFor(game)) {
      const details = attackDetails(data, entry.id);
      expect(details?.stats.every(({ value }) => value > 0 && value <= 255), `${id} ${entry.name}`).toBe(true);
      const attacks = details?.sections.flatMap((section) => section.attacks.map(({ attack }) => attack)) ?? [];
      const damaging = new Set(attacks.filter(({ kind }) => kind !== 'status').map(({ type }) => type));
      // Sketch copies any.
      if (attacks.some(({ name }) => name === 'Sketch')) continue;
      const unknown = entry.learnable.filter((type) => !damaging.has(type));
      expect(unknown, `${id} ${entry.name}`).toEqual([]);
      expect(attacks.every(({ type }) => type === null || AllTypes.some(({ name }) => name === type))).toBe(true);
    }
  }
});

describe('what an attack does', () => {
  it('is said for every attack of every game, briefly', async () => {
    const all = await Promise.all(GAMES.map(async (game) => ({ game, attacks: await loadAttacks(game) })));
    for (const { game, attacks } of all) {
      for (const [name] of attacks.moves) {
        const { about = '' } = findAttack(attacks, name) ?? {};
        expect(about, `${name} in ${game.id}`).toMatch(/^[-+A-Z\d].*\S$/);
        expect(about, `${name} in ${game.id}`).not.toMatch(/&\w+;|Pokemon|</);
        expect(about.length, `${name} in ${game.id}`).toBeLessThan(200);
      }
    }
  });

  it('is as it was in the game', async () => {
    const about = async (name: string, gameId: string): Promise<string | undefined> =>
      findAttack(await loadAttacks(gameNamed(gameId)), name)?.about;
    expect(await about('Bite', 'gen-1')).toBe('10% chance to make the target flinch.');
    expect(await about('Bite', 'gen-2')).toBe('30% chance to make the target flinch.');
    expect(await about('Knock Off', 'gen-3')).toMatch(/cannot obtain another/);
    expect(await about('Knock Off', 'gen-5')).toBe("Removes the target's held item.");
    expect(await about('Knock Off', 'scarlet-violet')).toMatch(/1\.5× damage/);
    // The Legends games have their own rules.
    expect(await about('Ice Fang', 'legends-arceus')).toMatch(/frostbite/);
    expect(await about('Volt Switch', 'legends-za')).toMatch(/rushes back to its Trainer/);
  });
});
