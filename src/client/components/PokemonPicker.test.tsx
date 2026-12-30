// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { afterEach, expect, it } from 'vitest';
import type { Pick } from '../state/picks';
import { EMPTY_PICK } from '../state/picks';
import { listed } from '../test-support';
import type { PickerKind } from './PokemonPicker';
import { PokemonPicker } from './PokemonPicker';

afterEach(cleanup);

interface HarnessProps {
  readonly initial?: Pick;
  readonly kind?: PickerKind;
}

function Harness({ initial = EMPTY_PICK, kind = 'own' }: HarnessProps): JSX.Element {
  const [pick, setPick] = useState<Pick>(initial);
  return (
    <PokemonPicker label="Your Pokémon" pick={pick} onChange={setPick} kind={kind} />
  );
}

const typeButton = (name: string): HTMLElement =>
  within(screen.getByRole('group', { name: 'Types' })).getByRole('button', { name });
const attackButton = (name: string): HTMLElement =>
  within(screen.getByRole('group', { name: 'Attacks' })).getByRole('button', { name });

it('is a group named by its label, with a pressed state on chosen types', () => {
  render(<Harness />);
  expect(screen.getByRole('group', { name: 'Your Pokémon' })).toBeTruthy();
  expect(typeButton('Fire').getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(typeButton('Fire'));
  expect(typeButton('Fire').getAttribute('aria-pressed')).toBe('true');
});

it('disables other types once two are chosen', () => {
  render(<Harness />);
  fireEvent.click(typeButton('Fire'));
  fireEvent.click(typeButton('Flying'));
  expect(typeButton('Water').hasAttribute('disabled')).toBe(true);
  expect(typeButton('Fire').hasAttribute('disabled')).toBe(false);
});

it('disables other attacks once four are chosen', () => {
  render(<Harness />);
  ['Water', 'Grass', 'Electric', 'Ice'].forEach((name) => fireEvent.click(attackButton(name)));
  expect(attackButton('Bug').hasAttribute('disabled')).toBe(true);
  expect(attackButton('Ice').hasAttribute('disabled')).toBe(false);
});

it('lists the attacks used, including own types filled in', () => {
  render(<Harness />);
  fireEvent.click(typeButton('Poison'));
  fireEvent.click(attackButton('Electric'));
  const used = screen.getByRole('list', { name: 'Attacks used' });
  expect(within(used).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
    'Electric',
    'Poison',
  ]);
});

it.each([
  ['own', 'Attacks'],
  ['opponent', 'Extra attacks'],
  ['trial', 'Try attacks'],
] as const)('does not offer own types as attacks (%s)', (kind, legend) => {
  const initial: Pick = { type1: 'Fir', type2: 'Gho', attacks: ['Fir', 'Gho', 'Gro', 'Psy'] };
  render(<Harness initial={initial} kind={kind} />);
  const group = within(screen.getByRole('group', { name: legend }));
  expect(group.getAllByRole('button', { name: /^(?!About)/ })).toHaveLength(16);
  expect(group.queryByRole('button', { name: 'Fire' })).toBeNull();
  expect(group.queryByRole('button', { name: 'Ghost' })).toBeNull();
  // Own types among the four leave room for more extras.
  fireEvent.click(group.getByRole('button', { name: 'Ice' }));
  fireEvent.click(group.getByRole('button', { name: 'Water' }));
  expect(group.getAllByRole('button', { pressed: true }).map((b) => b.textContent)).toEqual([
    'Water',
    'Ice',
    'Ground',
    'Psychic',
  ]);
  expect(group.getByRole('button', { name: 'Bug' }).hasAttribute('disabled')).toBe(true);
});

it('stops offering an attack once it is an own type', () => {
  render(<Harness />);
  expect(attackButton('Fire')).toBeTruthy();
  fireEvent.click(typeButton('Fire'));
  const attacks = within(screen.getByRole('group', { name: 'Attacks' }));
  expect(attacks.queryByRole('button', { name: 'Fire' })).toBeNull();
  fireEvent.click(typeButton('Fire'));
  expect(attackButton('Fire')).toBeTruthy();
});

it("adds an opponent's attacks to its own types", () => {
  render(<Harness initial={{ type1: 'Fir', type2: null, attacks: ['Wat'] }} kind="opponent" />);
  expect(screen.getByRole('group', { name: 'Extra attacks' })).toBeTruthy();
  expect(listed('Attacks used')).toEqual(['Fire', 'Water']);
});
