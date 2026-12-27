// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from './App';

beforeEach(() => {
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

it('sends unknown addresses to the Pokémon tab', async () => {
  window.history.replaceState(null, '', '/nowhere');
  render(<App />);
  expect(await screen.findByRole('heading', { level: 1, name: 'Pokémon' })).toBeTruthy();
});
