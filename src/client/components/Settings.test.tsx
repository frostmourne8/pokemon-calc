// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { findGame } from '../../shared/games';
import { TeamPage } from '../pages/TeamPage';
import { findByName } from '../test-support';
import { backupText } from '../state/backup';
import { caught } from '../state/caught';
import type { Pick } from '../state/picks';
import { chooseGame, chosenGame, chosenMaxLevel, EMPTY_PICK, resetPicks, team } from '../state/picks';
import { Settings } from './Settings';

const FIRE: Pick = { ...EMPTY_PICK, type1: 'Fir' };
const WATER: Pick = { ...EMPTY_PICK, type1: 'Wat' };

beforeEach(() => {
  resetPicks();
  caught.value = {};
});
afterEach(cleanup);

const button = (name: string): HTMLButtonElement => screen.getByRole('button', { name });
const panel = (): HTMLElement | null => screen.queryByRole('group', { name: 'Settings' });
const open = (): void => {
  fireEvent.click(button('Settings'));
};
const importFile = (text: string): void => {
  const files = [new File([text], 'mine.json', { type: 'application/json' })];
  fireEvent.change(screen.getByLabelText('File to import'), { target: { files } });
};

it('is put away behind a button until needed', () => {
  render(<Settings />);
  expect(panel()).toBeNull();
  expect(screen.queryByRole('combobox', { name: 'Game' })).toBeNull();
  expect(button('Settings').getAttribute('aria-expanded')).toBe('false');
  open();
  const inside = within(panel() ?? document.body);
  expect(inside.getByRole('combobox', { name: 'Game' })).toBeTruthy();
  expect(inside.getByRole('group', { name: 'Cutoffs' })).toBeTruthy();
  expect(inside.getByRole('button', { name: 'Export' })).toBeTruthy();
  open();
  expect(panel()).toBeNull();
});

it('has the max level, which takes only levels that exist and can be cleared', () => {
  render(<Settings />);
  open();
  const level = (): HTMLInputElement => screen.getByLabelText('Max level');
  const type = (value: string): void => {
    fireEvent.input(level(), { target: { value } });
  };
  type('20');
  expect(chosenMaxLevel.value).toBe(20);
  type('250');
  expect(chosenMaxLevel.value).toBe(100);
  expect(level().value).toBe('100');
  type('0');
  expect(chosenMaxLevel.value).toBeNull();
  type('15');
  type('');
  expect(chosenMaxLevel.value).toBeNull();
});

it('closes with Escape or by pressing outside, but not inside', () => {
  render(<Settings />);
  open();
  const raise = button('Raise good cutoff');
  fireEvent.pointerDown(raise);
  raise.focus();
  expect(panel()).toBeTruthy();
  fireEvent.keyDown(raise, { key: 'Escape' });
  expect(panel()).toBeNull();
  expect(document.activeElement).toBe(button('Settings'));
  open();
  fireEvent.pointerDown(document.body);
  expect(panel()).toBeNull();
});

it('imports everything in place of what was there, and can undo it', async () => {
  team.value = [WATER];
  caught.value = { 'sun-moon': [1, 2] };
  const file = backupText();
  team.value = [FIRE, FIRE];
  caught.value = { 'gen-1': [25] };
  render(<Settings />);
  render(<TeamPage />);
  fireEvent.click(button('Highlight Pokémon 1'));
  open();
  importFile(file);
  expect(await screen.findByText('Imported 1 team and 2 caught Pokémon from mine.json.')).toBeTruthy();
  expect(team.value).toEqual([WATER]);
  expect(caught.value).toEqual({ 'sun-moon': [1, 2] });
  // Nothing about the old first member carries over to the new one.
  expect(button('Highlight Pokémon 1').getAttribute('aria-pressed')).toBe('false');

  // Having a look at another game doesn't stand in the way.
  const sword = findGame('sword-shield');
  if (sword) chooseGame(sword);
  fireEvent.click(await screen.findByRole('button', { name: 'Undo import' }));
  expect(chosenGame.value.id).toBe('scarlet-violet');
  expect(team.value).toEqual([FIRE, FIRE]);
  expect(caught.value).toEqual({ 'gen-1': [25] });
  expect(screen.queryByRole('button', { name: 'Undo import' })).toBeNull();
  // The button that had focus is gone, so Escape would otherwise go nowhere.
  expect(document.activeElement).toBe(button('Import'));
});

it('stops offering undo once something is changed', async () => {
  render(<Settings />);
  render(<TeamPage />);
  open();
  importFile(backupText());
  await screen.findByText('Imported your settings from mine.json.');
  fireEvent.click(button('Add Pokémon'));
  // Adding one starts with a search, which closes the panel.
  await waitFor(() => {
    expect(panel()).toBeNull();
  });
  findByName('Garchomp');
  fireEvent.click(button('Add to team'));
  open();
  expect(button('Undo import').disabled).toBe(true);
});

it('changes nothing when the file is not one of these', async () => {
  team.value = [FIRE];
  render(<Settings />);
  open();
  importFile('hello');
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toBe("mine.json isn't a file exported from this app. Nothing has changed.");
  expect(team.value).toEqual([FIRE]);
});
