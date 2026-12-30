// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { LocationProvider } from 'preact-iso';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_GAME } from '../../shared/games';
import { loadAttacks } from '../pokedex/attacks';
import type { Pick, TeamMember } from '../state/picks';
import {
  battleRight,
  chosenMaxLevel,
  EMPTY_PICK,
  pokemonMember,
  resetPicks,
  team,
  withMoveset,
} from '../state/picks';
import { findByType, listed } from '../test-support';
import { BattlePage } from './BattlePage';

const GARCHOMP: TeamMember = {
  ...withMoveset({ type1: 'Dra', type2: 'Gro', attacks: [], species: 445 }, [
    { type: 'Dar', name: 'Crunch' },
    { type: 'Gro', name: 'Earthquake' },
    { type: 'Fir', name: 'Fire Fang' },
  ]),
  name: 'Garchomp',
};
const BLAZE: TeamMember = { ...EMPTY_PICK, type1: 'Fir', name: 'Blaze' };
const GYARADOS: Pick = { type1: 'Wat', type2: 'Fly', attacks: [], species: 130 };
const GRASS: Pick = { ...EMPTY_PICK, type1: 'Gra' };

beforeEach(async () => {
  await loadAttacks(DEFAULT_GAME);
  resetPicks();
  window.history.replaceState(null, '', '/battle');
});
afterEach(cleanup);

function show(): void {
  render(
    <LocationProvider>
      <BattlePage />
    </LocationProvider>,
  );
}
const button = (name: string | RegExp): HTMLElement => screen.getByRole('button', { name });
const rows = (): readonly HTMLElement[] =>
  Array.from(screen.getByRole('list', { name: 'Team, best first' }).children) as HTMLElement[];
const list = (row: HTMLElement | undefined, name: string): string | undefined =>
  row && within(row).queryByRole('list', { name })?.textContent;

it('asks for an opponent, and nothing else', () => {
  team.value = [BLAZE];
  show();
  expect(screen.getByText(/^Choose the Pokémon you are up against/)).toBeTruthy();
  expect(screen.queryAllByRole('region')).toHaveLength(0);
});

it('finds the opponent by name', () => {
  show();
  const opponent = within(screen.getByRole('group', { name: 'Opponent' }));
  fireEvent.input(opponent.getByRole('combobox', { name: 'Search by name' }), { target: { value: 'gyarados' } });
  fireEvent.keyDown(opponent.getByRole('combobox', { name: 'Search by name' }), { key: 'Enter' });
  expect(battleRight.value).toEqual(GYARADOS);
  expect(listed('4× damage')).toEqual(['Electric']);
});

it('says who the opponent is with its defences, apart from the search', () => {
  battleRight.value = GYARADOS;
  show();
  const about = screen.getByRole('region', { name: 'Defences' }).parentElement;
  expect(about?.textContent).toMatch(/^Gyarados/);
  expect(screen.getByRole('group', { name: 'Opponent' }).parentElement?.textContent).not.toContain('Gyarados');
});

it('finds the opponent by its types', () => {
  show();
  findByType('Water', 'Flying');
  fireEvent.click(button('Choose Gyarados'));
  expect(battleRight.value).toEqual(GYARADOS);
  expect(screen.queryByRole('group', { name: 'Types' })).toBeNull();
});

it('ranks the team with the attack to use and what it takes', () => {
  team.value = [{ ...EMPTY_PICK, type1: 'Wat', type2: 'Gro' }, EMPTY_PICK, BLAZE];
  battleRight.value = GRASS;
  show();
  expect(rows()).toHaveLength(2);
  const [first, last] = rows();
  expect(first?.dataset.grade).toBe('good');
  expect(list(first, 'Use')).toBe('Fire 3×');
  expect(list(first, 'Takes')).toBe('Grass 0.75×');
  expect(last?.textContent).toContain('Water/Ground');
  expect(last?.dataset.grade).toMatch(/bad/);
});

it('names real attacks, the best one first', () => {
  team.value = [GARCHOMP];
  battleRight.value = { ...EMPTY_PICK, type1: 'Ste' };
  show();
  expect(list(rows()[0], 'Use')).toBe('Earthquake 3×');
  expect(list(rows()[0], 'Other attacks')).toBe('Fire Fang 2×Crunch 1×');
});

it('says when nobody is good against it', () => {
  team.value = [BLAZE];
  battleRight.value = { ...EMPTY_PICK, type1: 'Wat' };
  show();
  expect(screen.getByText('Nobody on your team is good against it.')).toBeTruthy();
});

it('points to the Team tab when there is no team', () => {
  battleRight.value = GRASS;
  show();
  expect(screen.getByRole('link', { name: 'Team' }).getAttribute('href')).toBe('/team');
});

it('leads from a member to the Pokémon tab', () => {
  team.value = [EMPTY_PICK, BLAZE];
  battleRight.value = GRASS;
  show();
  fireEvent.click(screen.getByRole('link', { name: 'See Blaze on the Pokémon tab' }));
  expect(pokemonMember.value).toBe(1);
});

describe('attacks that the opponent has used', () => {
  it('count for a real one, whatever the max level', () => {
    const iceFang = (): HTMLElement =>
      within(screen.getByRole('table', { name: 'By leveling up' })).getByRole('button', { name: 'Ice Fang' });
    chosenMaxLevel.value = 5;
    team.value = [GARCHOMP];
    battleRight.value = GYARADOS;
    show();
    expect(list(rows()[0], 'Takes')).toBe('Water 1.5×Flying 1.5×');
    fireEvent.click(iceFang());
    expect(list(rows()[0], 'Takes')).toBe('Ice Fang 4×');
    expect(iceFang().getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(iceFang());
    expect(list(rows()[0], 'Takes')).toBe('Water 1.5×Flying 1.5×');
  });

  it('can be found by name, and stay on show with the lists closed', () => {
    team.value = [GARCHOMP];
    battleRight.value = GYARADOS;
    show();
    const box = (): HTMLInputElement => screen.getByRole('combobox', { name: 'Find an attack' });
    const use = (text: string): void => {
      fireEvent.input(box(), { target: { value: text } });
      fireEvent.keyDown(box(), { key: 'Enter' });
    };
    fireEvent.input(box(), { target: { value: 'fang' } });
    expect(screen.getAllByRole('option').map(({ textContent }) => textContent)).toContain('Ice Fang65 AtkIce');
    use('ice f');
    expect(box().value).toBe('');
    expect(list(rows()[0], 'Takes')).toBe('Ice Fang 4×');
    expect(listed('Used so far')[0]).toContain('Ice Fang');
    // Those it has used already aren't offered again.
    fireEvent.input(box(), { target: { value: 'ice fang' } });
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    for (const name of ['Crunch', 'Waterfall', 'Hurricane']) use(name);
    expect(battleRight.value.moveset?.map(({ name }) => name)).toEqual(['Ice Fang', 'Crunch', 'Waterfall', 'Hurricane']);
    expect(box().disabled).toBe(true);
    fireEvent.click(button('Take out Crunch'));
    expect(box().disabled).toBe(false);
    expect(listed('Used so far').at(-1)).toBe('Not seen yet');
  });

  it('are types for one from an older save that is just types, besides its own', () => {
    team.value = [BLAZE];
    battleRight.value = GRASS;
    show();
    const used = within(screen.getByRole('group', { name: 'Attacks it has used' }));
    expect(used.queryByRole('button', { name: 'Grass' })).toBeNull();
    fireEvent.click(used.getByRole('button', { name: 'Rock' }));
    expect(list(rows()[0], 'Takes')).toBe('Rock 2×');
  });
});

it('says when the opponent is not in the chosen game', () => {
  battleRight.value = { type1: 'Bug', type2: null, attacks: [], species: 10 };
  show();
  expect(screen.getByText(/^Caterpie isn't in/)).toBeTruthy();
});
