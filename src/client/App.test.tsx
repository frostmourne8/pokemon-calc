// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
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

it.each(['Battle', 'Team', 'Type chart'])('opens the %s tab', async (name) => {
  render(<App />);
  expect(screen.getByRole('link', { name: 'Pokémon' }).getAttribute('aria-current')).toBe('page');
  fireEvent.click(screen.getByRole('link', { name }));
  expect(await screen.findByRole('heading', { level: 1, name })).toBeTruthy();
  expect(screen.getByRole('link', { name }).getAttribute('aria-current')).toBe('page');
  expect(screen.getByRole('link', { name: 'Pokémon' }).hasAttribute('aria-current')).toBe(false);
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

it('applies the cutoffs in the header on every tab', async () => {
  const fire = { type1: 'Fir', type2: null, attacks: [] } as const;
  pokemonPick.value = fire;
  team.value = [fire];
  render(<App />);
  expect(screen.getByRole('button', { name: 'Grass: good' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Raise good above' }));
  fireEvent.click(screen.getByRole('button', { name: 'Raise good above' }));
  expect(screen.getByRole('button', { name: 'Grass: neutral' })).toBeTruthy();
  fireEvent.click(screen.getByRole('link', { name: 'Team' }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Team' })).toBeTruthy();
  expect(screen.getAllByRole('group', { name: 'Cutoffs' })).toHaveLength(1);
  expect(screen.getByRole('button', { name: 'Grass: not covered' })).toBeTruthy();
});
