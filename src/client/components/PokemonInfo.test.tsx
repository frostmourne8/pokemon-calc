// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mainGameOf } from '../../shared/games';
import { pokedexFor } from '../pokedex/pokedex';
import { includeDlc, resetPicks } from '../state/picks';
import { PokemonInfo } from './PokemonInfo';

beforeEach(() => {
  resetPicks();
  includeDlc.value = false;
});
afterEach(cleanup);

function show(name: string): HTMLElement {
  const entry = pokedexFor(mainGameOf(9)).find((one) => one.name === name);
  if (!entry) throw new Error(`No ${name}`);
  const [type1 = null, type2 = null] = entry.types;
  const { baseElement } = render(
    <PokemonInfo pick={{ name: '', type1, type2, attacks: [], species: entry.id }} details={null} onChooseEntry={vi.fn()} />,
  );
  return baseElement as HTMLElement;
}

it.each([
  ['Pikachu', 'Mouse Pokémon'],
  ['Garchomp', 'Mach Pokémon'],
  ['Shroodle', 'Toxic Mouse Pokémon'],
  ['Dragonite', 'Dragon Pokémon'],
])('says what kind of Pokémon %s is, under its name', (name, kind) => {
  const container = show(name);
  const subtitle = screen.getByText(kind);
  expect(container.querySelector('[data-testid="name-pill"]')?.nextElementSibling).toBe(subtitle);
});

it('puts the name above the picture', () => {
  const container = show('Pikachu');
  const picture = container.querySelector('img');
  if (!picture) throw new Error('No picture');
  const order = screen.getAllByTestId('name-pill')[0]?.compareDocumentPosition(picture) ?? 0;
  expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it('says from what level it can be caught', () => {
  show('Pikachu');
  expect(screen.getByText(/^Catchable at level \d+$/)).toBeTruthy();
});
