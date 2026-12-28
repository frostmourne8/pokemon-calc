// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GenerationSelect } from './components/GenerationSelect';
import { BattlePage } from './pages/BattlePage';
import { ChartPage } from './pages/ChartPage';
import { PokemonPage } from './pages/PokemonPage';
import { TeamPage } from './pages/TeamPage';
import {
  battleRight,
  cutoffs,
  EMPTY_PICK,
  generation,
  opponentPick,
  pokemonMember,
  pokemonPick,
  pokemonView,
  resetPicks,
  team,
} from './state/picks';

beforeEach(resetPicks);
afterEach(cleanup);

const GARCHOMP = { type1: 'Dra', type2: 'Gro', attacks: [], species: 445 } as const;

const button = (name: string | RegExp): HTMLElement => screen.getByRole('button', { name });

function search(text: string, within_: HTMLElement = document.body): HTMLElement {
  const box = within(within_).getByRole('combobox', { name: 'Search by name' });
  fireEvent.input(box, { target: { value: text } });
  return box;
}

function buttonsIn(group: string): readonly (string | null)[] {
  return within(screen.getByRole('group', { name: group }))
    .getAllByRole('button')
    .map((element) => element.textContent);
}

describe('searching by name', () => {
  it('sets the types and name, and offers only attacks it can learn', () => {
    render(<PokemonPage />);
    search('garch');
    fireEvent.click(screen.getByRole('option', { name: /^Garchomp/ }));
    expect(pokemonPick.value).toEqual(GARCHOMP);
    expect(screen.getByRole<HTMLInputElement>('combobox', { name: 'Search by name' }).value).toBe('Garchomp');
    expect(buttonsIn('Attacks')).toContain('Fire');
    expect(buttonsIn('Attacks')).not.toContain('Grass');
    expect(buttonsIn('Types')).toHaveLength(18);
  });

  it('works from the keyboard', () => {
    render(<BattlePage />);
    const opponent = screen.getByRole('group', { name: 'Opponent' });
    const box = search('char', opponent);
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    const second = screen.getAllByRole('option')[1];
    expect(second?.getAttribute('aria-selected')).toBe('true');
    expect(box.getAttribute('aria-activedescendant')).toBe(second?.id);
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(battleRight.value.species).toBe(5);
    search('pika', opponent);
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(battleRight.value.species).toBe(5);
  });

  it('says when nothing matches, and finds only the generation in use', () => {
    generation.value = 3;
    render(<PokemonPage />);
    search('garchomp');
    expect(screen.getByText('No Pokémon in Gen 3 has that in its name.')).toBeTruthy();
  });

  it('names a team member, until its types are changed by hand', () => {
    render(<TeamPage />);
    fireEvent.click(button('Add Pokémon'));
    search('garchomp');
    fireEvent.click(screen.getByRole('option', { name: /^Garchomp/ }));
    expect(team.value).toEqual([{ ...GARCHOMP, name: 'Garchomp' }]);
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Types' })).getByRole('button', { name: 'Ground' }),
    );
    expect(team.value).toEqual([{ type1: 'Dra', type2: null, attacks: [] }]);
  });

  it('limits every attack choice on the Pokémon tab', () => {
    pokemonPick.value = { type1: 'Wat', type2: null, attacks: [], species: 129 };
    generation.value = 1;
    render(<PokemonPage />);
    const options = within(screen.getByRole('combobox', { name: 'Attack type' })).getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['Choose a type', 'Normal']);
    expect(screen.queryByRole('list', { name: 'Attacks used' })).toBeNull();
  });
});

describe('matching Pokémon', () => {
  it('lists families with the chosen types, and chooses one', () => {
    pokemonPick.value = { type1: 'Gro', type2: 'Dra', attacks: [] };
    render(<PokemonPage />);
    const panel = screen.getByRole('region', { name: 'Pokémon with these types' });
    const row = within(panel)
      .getAllByRole('listitem')
      .find((item) => item.textContent.includes('Garchomp'));
    expect(row?.textContent).toMatch(/Gible.*Gabite.*Garchomp/);
    fireEvent.click(button('Choose Garchomp'));
    expect(pokemonPick.value).toEqual(GARCHOMP);
    expect(button('Choose Garchomp').getAttribute('aria-pressed')).toBe('true');
  });

  it('leaves the team alone when a member is shown', () => {
    team.value = [{ type1: 'Gro', type2: 'Dra', attacks: [] }];
    pokemonMember.value = 0;
    render(<PokemonPage />);
    fireEvent.click(button('Choose Garchomp'));
    expect(team.value[0]?.species).toBeUndefined();
    expect([pokemonMember.value, pokemonPick.value]).toEqual(['custom', GARCHOMP]);
  });

  it('is there for opponents, and says when there are none', () => {
    pokemonView.value = 'opponent';
    opponentPick.value = { type1: 'Gro', type2: 'Dra', attacks: [] };
    render(<PokemonPage />);
    fireEvent.click(button('Choose Garchomp'));
    expect(opponentPick.value).toEqual(GARCHOMP);
    generation.value = 1;
    cleanup();
    opponentPick.value = { type1: 'Gro', type2: 'Fir', attacks: [] };
    render(<PokemonPage />);
    expect(screen.getByText('No Pokémon in Gen 1 has exactly these types.')).toBeTruthy();
  });
});

describe('suggested teammates', () => {
  const covered = (): number =>
    Number(/Covers (\d+) of/.exec(screen.getByText(/^Covers \d+ of/).textContent)?.[1]);

  it('adds one with its attacks, covering as many more as it said', () => {
    team.value = [{ type1: 'Fir', type2: null, attacks: [] }];
    cutoffs.value = { upper: 1.5, lower: 0.5 };
    render(<TeamPage />);
    const before = covered();
    const [first] = within(screen.getByRole('list', { name: 'Suggested teammates' })).getAllByRole('button');
    const more = Number(/covers (\d+) more/.exec(first?.getAttribute('aria-label') ?? '')?.[1]);
    expect(more).toBeGreaterThan(0);
    if (first) fireEvent.click(first);
    expect(team.value).toHaveLength(2);
    expect(team.value[1]?.name).toBeTruthy();
    expect(team.value[1]?.species).toBeTruthy();
    expect(covered()).toBe(before + more);
    expect(screen.getByText(/^Added .+ to your team\.$/)).toBeTruthy();
  });

  it('can start a team, and stops when it is full', () => {
    render(<TeamPage />);
    expect(screen.getByRole('list', { name: 'Suggested teammates' })).toBeTruthy();
    cleanup();
    team.value = Array.from({ length: 6 }, () => EMPTY_PICK);
    render(<TeamPage />);
    expect(screen.getByText(/Your team is full/)).toBeTruthy();
    expect(screen.getAllByRole<HTMLButtonElement>('button', { name: /^Add .*covers/ }).every(({ disabled }) => disabled)).toBe(true);
  });
});

describe('generation', () => {
  it('changes the types, chart and grid everywhere', () => {
    render(<GenerationSelect />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Generation' }), { target: { value: '1' } });
    expect(generation.value).toBe(1);
    render(<ChartPage />);
    expect(screen.getAllByRole('columnheader')).toHaveLength(15);
    cleanup();
    pokemonPick.value = { type1: 'Fir', type2: null, attacks: [] };
    render(<PokemonPage />);
    expect(buttonsIn('Types')).not.toContain('Steel');
    expect(within(screen.getByRole('grid')).getAllByRole('columnheader')).toHaveLength(15);
  });

  it('keeps members it does not have, but leaves them out of results', () => {
    team.value = [{ ...GARCHOMP, name: 'Garchomp' }, { type1: 'Fir', type2: null, attacks: [] }];
    generation.value = 3;
    render(<TeamPage />);
    expect(screen.getByText("Garchomp isn't in Gen 3")).toBeTruthy();
    expect(screen.queryByRole('button', { name: /covered by.*Garchomp/ })).toBeNull();
    expect(team.value).toHaveLength(2);
  });
});
