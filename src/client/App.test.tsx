// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from './App';
import { pokemonPick, resetPicks, team } from './state/picks';

beforeEach(() => {
  resetPicks();
  window.history.replaceState(null, '', '/');
  // jsdom has no scrolling; the router scrolls to the top on navigation.
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
});
afterEach(cleanup);

it.each(['Battle', 'Team', 'Caught', 'Type chart'])('opens the %s tab', async (name) => {
  render(<App />);
  expect(screen.getByRole('link', { name: 'Pokémon' }).getAttribute('aria-current')).toBe('page');
  fireEvent.click(screen.getByRole('link', { name }));
  expect(await screen.findByRole('heading', { level: 1, name })).toBeTruthy();
  expect(screen.getByRole('link', { name }).getAttribute('aria-current')).toBe('page');
  expect(screen.getByRole('link', { name: 'Pokémon' }).hasAttribute('aria-current')).toBe(false);
});

it("opens a member of the team on the Pokémon tab from its row", async () => {
  window.history.replaceState(null, '', '/team');
  pokemonPick.value = { type1: 'Nor', type2: null, attacks: [] };
  team.value = [
    { type1: 'Fir', type2: null, attacks: [] },
    { type1: 'Wat', type2: null, attacks: [], name: 'Splash' },
    { type1: null, type2: null, attacks: [] },
  ];
  render(<App />);
  const members = within(await screen.findByRole('list', { name: 'Team members' }));
  // There is nothing to show about one without a type.
  expect(members.getAllByRole('link').map((link) => link.getAttribute('aria-label'))).toEqual([
    'See Pokémon 1 on the Pokémon tab',
    'See Splash on the Pokémon tab',
  ]);
  fireEvent.click(members.getByRole('link', { name: /Splash/ }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Pokémon' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Splash' }).getAttribute('aria-pressed')).toBe('true');
});

it('says on every tab that it is unofficial', async () => {
  render(<App />);
  for (const name of ['Battle', 'Team', 'Type chart', 'Pokémon']) {
    fireEvent.click(screen.getByRole('link', { name }));
    await screen.findByRole('heading', { level: 1, name });
    expect(screen.getByRole('contentinfo').textContent).toMatch(/^Unofficial fan project, not affiliated with/);
  }
});

it('sends unknown addresses to the Pokémon tab', async () => {
  window.history.replaceState(null, '', '/nowhere');
  render(<App />);
  expect(await screen.findByRole('heading', { level: 1, name: 'Pokémon' })).toBeTruthy();
});

it('applies the cutoffs in the settings on every tab', async () => {
  const fire = { type1: 'Fir', type2: null, attacks: [] } as const;
  pokemonPick.value = fire;
  team.value = [fire];
  render(<App />);
  expect(screen.getByRole('button', { name: 'Grass: good (balanced)' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  // Fire against Grass is 4×, which 4 still includes.
  fireEvent.click(screen.getByRole('button', { name: 'Raise good cutoff' }));
  fireEvent.click(screen.getByRole('button', { name: 'Raise good cutoff' }));
  expect(screen.getByRole('button', { name: 'Grass: good (balanced)' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Raise good cutoff' }));
  expect(screen.getByRole('button', { name: 'Grass: neutral' })).toBeTruthy();
  fireEvent.click(screen.getByRole('link', { name: 'Team' }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Team' })).toBeTruthy();
  expect(screen.getAllByRole('group', { name: 'Cutoffs' })).toHaveLength(1);
  expect(screen.getByRole('button', { name: 'Grass: not covered' })).toBeTruthy();
});
