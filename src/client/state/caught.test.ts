// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { findGame } from '../../shared/games';
import {
  caught,
  caughtHere,
  CAUGHT_KEY,
  loadCaught,
  parseCaughtFile,
  startSavingCaught,
  toggleCaught,
} from './caught';
import { chosenGame, includeDlc, resetPicks } from './picks';

const SWORD = findGame('sword-shield');
const SUN = findGame('sun-moon');

let stop: (() => void) | undefined;
beforeEach(() => {
  resetPicks();
  caught.value = {};
  window.localStorage.clear();
});
afterEach(() => {
  stop?.();
  stop = undefined;
});

function play(game: typeof SWORD): void {
  if (!game) throw new Error('No such game');
  chosenGame.value = game;
}

it('keeps a list for each game, whether or not DLC counts', () => {
  play(SWORD);
  toggleCaught(133);
  toggleCaught(25);
  toggleCaught(133);
  expect([...caughtHere.value]).toEqual([25]);
  includeDlc.value = true;
  expect([...caughtHere.value]).toEqual([25]);
  play(SUN);
  expect(caughtHere.value.size).toBe(0);
  toggleCaught(1);
  expect(caught.value).toEqual({ 'sword-shield': [25], 'sun-moon': [1] });
});

describe('saving', () => {
  it('is there after a reload', () => {
    stop = startSavingCaught();
    play(SWORD);
    toggleCaught(25);
    stop();
    caught.value = {};
    loadCaught();
    expect(caught.value).toEqual({ 'sword-shield': [25] });
  });

  it('follows other browser tabs', () => {
    stop = startSavingCaught();
    const other = JSON.stringify({ version: 1, caught: { 'sun-moon': [7] } });
    window.localStorage.setItem(CAUGHT_KEY, other);
    window.dispatchEvent(new StorageEvent('storage', { key: CAUGHT_KEY }));
    expect(caught.value).toEqual({ 'sun-moon': [7] });
  });

  it.each(['nonsense', '{}', '{"version":1,"caught":{"sun-moon":["x"]}}', '{"version":1,"caught":[]}'])(
    'ignores what it cannot read: %s',
    (text) => {
      window.localStorage.setItem(CAUGHT_KEY, text);
      loadCaught();
      expect(caught.value).toEqual({});
    },
  );
});

describe('the file', () => {
  it('gives back every game', () => {
    const all = { 'sword-shield': [25, 133], 'sun-moon': [1] };
    expect(parseCaughtFile(JSON.stringify({ format: 'pokemon-calc-caught', version: 1, caught: all }))).toEqual(all);
  });

  it.each([
    'nonsense',
    JSON.stringify({ format: 'pokemon-calc-team', version: 1, team: [] }),
    JSON.stringify({ format: 'pokemon-calc-caught', version: 2, caught: { 'sun-moon': [1] } }),
    JSON.stringify({ format: 'pokemon-calc-caught', version: 1, caught: { 'sun-moon': [1.5] } }),
    JSON.stringify({ format: 'pokemon-calc-caught', version: 1, caught: {} }),
  ])('refuses anything else: %s', (text) => {
    expect(parseCaughtFile(text)).toBeNull();
  });
});
