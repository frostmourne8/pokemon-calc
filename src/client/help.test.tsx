// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import type { JSX } from 'preact';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { DEFAULT_GAME } from '../shared/games';
import { Settings } from './components/Settings';
import { BattlePage } from './pages/BattlePage';
import { ChartPage } from './pages/ChartPage';
import { PokemonPage } from './pages/PokemonPage';
import { TeamPage } from './pages/TeamPage';
import { loadAttacks } from './pokedex/attacks';
import type { TeamMember } from './state/picks';
import { battleRight, pokemonPick, resetPicks, team } from './state/picks';

const GARCHOMP: TeamMember = { type1: 'Dra', type2: 'Gro', attacks: [], species: 445, name: 'Garchomp' };

beforeEach(async () => {
  await loadAttacks(DEFAULT_GAME);
  resetPicks();
  pokemonPick.value = GARCHOMP;
  battleRight.value = { type1: 'Fir', type2: null, attacks: [] };
});
afterEach(cleanup);

const button = (name: string): HTMLElement => screen.getByRole('button', { name });
const panel = (name: string): HTMLElement | null => screen.queryByRole('group', { name });

/** Presses a "?" after checking that what it says isn't on show, and gives that. */
function ask(name: string): string {
  expect(panel(name)).toBeNull();
  fireEvent.click(button(name));
  return panel(name)?.textContent ?? '';
}

it('explains the grid and the attacks of a Pokémon only when asked', async () => {
  render(<PokemonPage />);
  await screen.findByRole('table', { name: 'By leveling up' });
  expect(ask('About coverage')).toMatch(/cutoffs in the settings.*outlined.*Choose a square.*damage you deal/);
  expect(ask('About attacks it learns')).toMatch(/Choose an attack to try it.*green number.*red one.*take one out/);
  expect(screen.getAllByRole('status').every(({ textContent }) => textContent === '')).toBe(true);
});

it('explains team coverage only when asked', () => {
  team.value = [GARCHOMP];
  render(<TeamPage />);
  expect(ask('About coverage')).toMatch(/covered.*outlined.*Striped.*who covers it.*damage you deal/);
});

it('explains the choices and the ranking of a battle only when asked', () => {
  team.value = [GARCHOMP];
  render(<BattlePage />);
  expect(ask('About types')).toContain('one or two');
  expect(ask('About extra attacks')).toContain('added to its own types');
  expect(ask('About the ranking')).toMatch(/Best first/);
});

it.each([
  [<ChartPage key="chart" />, 'About the type chart', 'Rows attack'],
])('explains %s only when asked', (page: JSX.Element, name, text) => {
  render(page);
  expect(ask(name)).toContain(text);
});

it('explains export inside the settings, which Escape leaves open', () => {
  render(<Settings />);
  fireEvent.click(button('Settings'));
  expect(ask('About export and import')).toContain('Importing one replaces them');
  fireEvent.keyDown(button('About export and import'), { key: 'Escape' });
  expect(panel('About export and import')).toBeNull();
  expect(panel('Settings')).toBeTruthy();
});
