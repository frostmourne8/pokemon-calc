// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { TeamMember } from '../state/picks';
import { battleMember, opponentPick, pokemonPick, resetPicks, team } from '../state/picks';
import { listed } from '../test-support';
import { PokemonPage } from './PokemonPage';

beforeEach(resetPicks);
afterEach(cleanup);

it('asks for a type before showing results', () => {
  render(<PokemonPage />);
  expect(screen.getByText('Pick a type to see its matchups')).toBeTruthy();
  expect(screen.queryByRole('region', { name: 'Defences' })).toBeNull();
});

it('updates matchups as types are clicked', () => {
  render(<PokemonPage />);
  const types = screen.getByRole('group', { name: 'Types' });
  fireEvent.click(within(types).getByRole('button', { name: 'Fire' }));
  expect(listed('Good against')).toEqual(['Grass', 'Ice', 'Bug', 'Steel']);
  expect(listed('Bad against')).toEqual(['Water', 'Rock']);
});

it('shows defences, leaving out empty groups', () => {
  pokemonPick.value = { type1: 'Wat', type2: 'Gro', attacks: [] };
  render(<PokemonPage />);
  expect(listed('4× damage')).toEqual(['Grass']);
  expect(listed('No damage')).toEqual(['Electric']);
  expect(screen.queryByRole('list', { name: '0.25× damage' })).toBeNull();
});

it('says None when a list is empty', () => {
  pokemonPick.value = { type1: 'Nor', type2: null, attacks: [] };
  render(<PokemonPage />);
  const matchups = screen.getByRole('region', { name: 'Matchups' });
  expect(within(matchups).getAllByText('None')).toHaveLength(2);
});

it('looks up one attack type, with or without the enemy attacking back', () => {
  pokemonPick.value = { type1: 'Fir', type2: null, attacks: [] };
  render(<PokemonPage />);
  fireEvent.change(screen.getByLabelText('Attack type'), { target: { value: 'Fir' } });
  expect(listed('Attack result 3×')).toEqual(['Grass', 'Ice', 'Bug', 'Steel']);
  fireEvent.click(screen.getByLabelText("Count the enemy's attacks"));
  expect(listed('Attack result 4×')).toEqual(['Grass', 'Ice', 'Bug', 'Steel']);
});

it('grades the grid with the same cutoffs as the lists, as they change', () => {
  pokemonPick.value = { type1: 'Fir', type2: null, attacks: [] };
  render(<PokemonPage />);
  const grid = within(screen.getByRole('region', { name: 'Coverage' }));
  expect(listed('Good against')).toContain('Grass');
  expect(grid.getByRole('button', { name: 'Grass: good' })).toBeTruthy();
  fireEvent.input(screen.getByLabelText('Good above'), { target: { value: '4' } });
  expect(screen.queryByRole('list', { name: 'Good against' })?.textContent ?? '').not.toContain('Grass');
  expect(grid.getByRole('button', { name: 'Grass: neutral' })).toBeTruthy();
  fireEvent.input(screen.getByLabelText('Bad below'), { target: { value: '0.1' } });
  expect(grid.getByRole('button', { name: 'Water: neutral' })).toBeTruthy();
});

describe('the opponent view', () => {
  const view = (name: string): HTMLElement =>
    within(screen.getByRole('group', { name: 'View' })).getByRole('button', { name });
  const grid = (): HTMLElement => screen.getByRole('region', { name: 'Your options' });

  it('shows what to use against the opponent', () => {
    render(<PokemonPage />);
    expect(view('My Pokémon').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(view('Opponent'));
    expect(screen.getByText('Pick a type to see what to use against it')).toBeTruthy();
    const types = screen.getByRole('group', { name: 'Types' });
    fireEvent.click(within(types).getByRole('button', { name: 'Grass' }));

    expect(listed('Good choices')).toEqual(['Fire', 'Poison', 'Flying', 'Bug']);
    expect(listed('Bad choices')).toEqual(['Water', 'Ground']);
    expect(within(grid()).getAllByRole('button', { name: 'Fire/Bug: very good' })).toHaveLength(2);
    expect(within(grid()).getByRole('button', { name: 'Water: bad' })).toBeTruthy();
    expect(listed('2× damage')).toEqual(['Fire', 'Ice', 'Poison', 'Flying', 'Bug']);
  });

  it("counts the opponent's extra attacks and the cutoffs", () => {
    opponentPick.value = { type1: 'Gra', type2: null, attacks: [] };
    render(<PokemonPage />);
    fireEvent.click(view('Opponent'));
    const extras = screen.getByRole('group', { name: 'Extra attacks' });
    fireEvent.click(within(extras).getByRole('button', { name: 'Rock' }));
    expect(within(grid()).getByRole('button', { name: 'Fire: neutral' })).toBeTruthy();
    fireEvent.input(screen.getByLabelText('Good above'), { target: { value: '1' } });
    expect(within(grid()).getByRole('button', { name: 'Fire: good' })).toBeTruthy();
    expect(listed('Good choices')).toContain('Fire');
  });

  it('keeps your Pokémon and the opponent separate', () => {
    pokemonPick.value = { type1: 'Fir', type2: null, attacks: [] };
    opponentPick.value = { type1: 'Gra', type2: null, attacks: [] };
    render(<PokemonPage />);
    fireEvent.click(view('Opponent'));
    expect(screen.queryByRole('region', { name: 'One attack type' })).toBeNull();
    fireEvent.click(view('My Pokémon'));
    expect(listed('Good against')).toEqual(['Grass', 'Ice', 'Bug', 'Steel']);
    expect(opponentPick.value.type1).toBe('Gra');
  });
});

const BLAZE: TeamMember = { type1: 'Fir', type2: null, attacks: [], name: 'Blaze' };
const SPLASH: TeamMember = { type1: 'Wat', type2: null, attacks: [], name: 'Splash' };

describe('team members in your own view', () => {
  const pill = (name: string): HTMLElement =>
    within(screen.getByRole('group', { name: 'Show' })).getByRole('button', { name });
  const attack = (name: string): HTMLElement =>
    within(screen.getByRole('group', { name: 'Try attacks' })).getByRole('button', { name });

  it('shows a chosen member, and goes back to the custom entry', () => {
    pokemonPick.value = { type1: 'Gra', type2: null, attacks: [] };
    team.value = [BLAZE, SPLASH];
    render(<PokemonPage />);
    expect(pill('Custom').getAttribute('aria-pressed')).toBe('true');
    expect(listed('Good against')).toContain('Water');

    fireEvent.click(pill('Blaze'));
    expect(pill('Blaze').getAttribute('aria-pressed')).toBe('true');
    expect(listed('Good against')).toEqual(['Grass', 'Ice', 'Bug', 'Steel']);
    expect(screen.queryByRole('group', { name: 'Types' })).toBeNull();
    expect(battleMember.value).toBeNull();

    fireEvent.click(pill('Custom'));
    expect(listed('Good against')).toContain('Water');
    expect(pokemonPick.value.type1).toBe('Gra');
  });

  it('tries attacks without changing the team until they are saved', () => {
    team.value = [BLAZE];
    render(<PokemonPage />);
    fireEvent.click(pill('Blaze'));
    fireEvent.click(attack('Electric'));
    expect(team.value).toEqual([BLAZE]);

    // Looking at an opponent and coming back keeps the attacks being tried.
    fireEvent.click(screen.getByRole('button', { name: 'Opponent' }));
    fireEvent.click(screen.getByRole('button', { name: 'My Pokémon' }));
    expect(attack('Electric').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Save to team' }));
    expect(team.value).toEqual([{ ...BLAZE, attacks: ['Ele'] }]);
    expect(screen.getByText('Saved to your team.')).toBeTruthy();
  });
});

describe('team members in the opponent view', () => {
  const show = (members: readonly TeamMember[]): void => {
    team.value = members;
    opponentPick.value = { type1: 'Gra', type2: null, attacks: [] };
    render(<PokemonPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Opponent' }));
  };
  const good = (): readonly (string | null)[] =>
    within(screen.getByRole('list', { name: 'Good matchups on your team' }))
      .getAllByRole('listitem')
      .map((item) => item.textContent);

  it('lists those that are good matchups, best first', () => {
    show([SPLASH, BLAZE, { type1: 'Fir', type2: 'Bug', attacks: [], name: 'Moth' }]);
    expect(good()).toHaveLength(2);
    expect(good()[0]).toMatch(/Moth.*Very good: you deal 8× the damage you take/);
    expect(good()[1]).toMatch(/Blaze.*Good: you deal 4× the damage you take/);
  });

  it("counts members' saved attacks and follows the cutoffs", () => {
    // Steel with a Fire attack: 2 dealt, 0.75 taken.
    show([{ type1: 'Ste', type2: null, attacks: ['Fir'], name: 'Forge' }]);
    expect(screen.getByText('No one on your team is a good matchup at these cutoffs.')).toBeTruthy();
    fireEvent.input(screen.getByLabelText('Good above'), { target: { value: '2' } });
    expect(good()[0]).toContain('Forge');
  });

  it('says nothing about a team with no types', () => {
    show([{ type1: null, type2: null, attacks: [] }]);
    expect(screen.queryByRole('region', { name: 'From your team' })).toBeNull();
  });
});

it.each([
  ['My Pokémon', 'Coverage'],
  ['Opponent', 'Your options'],
])('puts the grid above the other results in the %s view', (view, grid) => {
  team.value = [BLAZE];
  pokemonPick.value = { type1: 'Fir', type2: null, attacks: [] };
  opponentPick.value = { type1: 'Gra', type2: null, attacks: [] };
  render(<PokemonPage />);
  fireEvent.click(screen.getByRole('button', { name: view }));
  const regions = screen.getAllByRole('region');
  expect(regions.length).toBeGreaterThan(2);
  expect(regions[0]).toBe(screen.getByRole('region', { name: grid }));
});
