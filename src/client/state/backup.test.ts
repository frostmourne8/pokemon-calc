// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import type { Game } from '../../shared/games';
import { findGame } from '../../shared/games';
import { backupText, contentsKey, readBackup } from './backup';
import { caught } from './caught';
import type { TeamMember } from './picks';
import { chooseGame, chosenGame, cutoffs, EMPTY_PICK, resetPicks, chosenMaxLevel, team } from './picks';

const FIRE: TeamMember = { type1: 'Fir', type2: 'Fly', attacks: ['Ele'], name: 'Blaze' };
const WATER: TeamMember = { ...EMPTY_PICK, type1: 'Wat' };

function gameCalled(id: string): Game {
  const game = findGame(id);
  if (!game) throw new Error(`No game ${id}`);
  return game;
}
const SWORD = gameCalled('sword-shield');
const SCARLET = gameCalled('scarlet-violet');

function clear(): void {
  resetPicks();
  caught.value = {};
}
beforeEach(clear);

/** Two teams, two caught lists and some settings. */
function fill(): void {
  team.value = [FIRE];
  chooseGame(SWORD);
  team.value = [WATER, WATER];
  cutoffs.value = { upper: 2, lower: 1 };
  chosenMaxLevel.value = 30;
  caught.value = { 'sword-shield': [25, 133], 'sun-moon': [1] };
}

it('gives back every team, caught list and setting', () => {
  fill();
  const text = backupText();
  clear();
  const backup = readBackup(text);
  expect(backup).toMatchObject({ teams: 2, caught: 3 });
  expect(team.value).toEqual([]);
  backup?.restore();
  expect(chosenGame.value).toBe(SWORD);
  expect(team.value).toEqual([WATER, WATER]);
  expect(cutoffs.value).toEqual({ upper: 2, lower: 1 });
  expect(chosenMaxLevel.value).toBe(30);
  expect(caught.value).toEqual({ 'sword-shield': [25, 133], 'sun-moon': [1] });
  chooseGame(SCARLET);
  expect(team.value).toEqual([FIRE]);
  expect(backupText()).not.toBe(text);
});

it('takes the place of what was there, even with nothing', () => {
  const empty = backupText();
  fill();
  readBackup(empty)?.restore();
  expect([team.value, caught.value]).toEqual([[], {}]);
  chooseGame(SCARLET);
  expect(team.value).toEqual([]);
});

describe('files from when teams and caught lists were exported apart', () => {
  it('puts a team in place of the current one and leaves the rest', () => {
    fill();
    const backup = readBackup(JSON.stringify({ format: 'pokemon-calc-team', version: 1, team: [FIRE] }));
    expect(backup).toMatchObject({ teams: 1, caught: 0 });
    backup?.restore();
    expect(team.value).toEqual([FIRE]);
    expect(caught.value).toHaveProperty('sun-moon');
    expect(cutoffs.value.upper).toBe(2);
  });

  it('puts caught lists in place of the current ones and leaves the rest', () => {
    fill();
    const lists = { 'gen-1': [4, 5, 6] };
    const backup = readBackup(JSON.stringify({ format: 'pokemon-calc-caught', version: 1, caught: lists }));
    expect(backup).toMatchObject({ teams: 0, caught: 3 });
    backup?.restore();
    expect(caught.value).toEqual(lists);
    expect(team.value).toEqual([WATER, WATER]);
  });
});

it('refuses anything else', () => {
  const good = JSON.parse(backupText()) as { readonly picks: object };
  for (const text of [
    'hello',
    '',
    'null',
    '{}',
    JSON.stringify({ ...good, format: 'other' }),
    JSON.stringify({ ...good, version: 2 }),
    JSON.stringify({ ...good, picks: { ...good.picks, team: [{ type1: 'Fire' }] } }),
    JSON.stringify({ ...good, caught: { 'sun-moon': ['x'] } }),
  ]) {
    expect([text, readBackup(text)]).toEqual([text, null]);
  }
});

it('knows whether teams or caught lists have changed, whichever game is chosen', () => {
  fill();
  const before = contentsKey();
  chooseGame(SCARLET);
  cutoffs.value = { upper: 3, lower: 0.5 };
  expect(contentsKey()).toBe(before);
  team.value = [WATER];
  expect(contentsKey()).not.toBe(before);
  team.value = [FIRE];
  expect(contentsKey()).toBe(before);
  caught.value = { ...caught.value, 'sun-moon': [] };
  expect(contentsKey()).not.toBe(before);
});
