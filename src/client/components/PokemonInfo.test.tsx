// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it } from 'vitest';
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
    <PokemonInfo pick={{ name: '', type1, type2, attacks: [], species: entry.id }} details={null} />,
  );
  return baseElement as HTMLElement;
}

it.each([
  ['Pikachu', 'Electric Mouse Pokémon'],
  ['Garchomp', 'Dragon/Ground Mach Pokémon'],
  // Types that the kind already names aren't said twice.
  ['Dratini', 'Dragon Pokémon'],
  ['Sprigatito', 'Grass Cat Pokémon'],
  ['Dragonite', 'Flying Dragon Pokémon'],
])('says what kind of Pokémon %s is, under its name', (name, kind) => {
  const container = show(name);
  const subtitle = screen.getByText(kind);
  expect(container.querySelector('[data-testid="name-pill"]')?.nextElementSibling).toBe(subtitle);
});

it('puts the name above the picture', () => {
  const container = show('Pikachu');
  const picture = container.querySelector('img');
  if (!picture) throw new Error('No picture');
  const order = screen.getByText('Pikachu').compareDocumentPosition(picture);
  expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it('says from what level it can be caught', () => {
  show('Pikachu');
  expect(screen.getByText(/^Catchable at level \d+$/)).toBeTruthy();
});
