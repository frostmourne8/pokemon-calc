// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { parsePokemon as P } from '../../shared/pokemon';
import { resetPicks, setCutoff } from '../state/picks';
import type { GridMember } from './CoverageGrid';
import { CoverageGrid } from './CoverageGrid';

beforeEach(resetPicks);
afterEach(cleanup);

const FIRE: GridMember = { label: '1. Fire', pokemon: P('Fir'), highlighted: false };
const WATER_GROUND: GridMember = {
  label: '2. Water/Ground',
  pokemon: P('Wat/Gro'),
  highlighted: false,
};

const squares = (name: string | RegExp): readonly HTMLElement[] =>
  screen.getAllByRole('button', { name });

it('shows each pair twice and each single type once', () => {
  render(<CoverageGrid members={[FIRE]} />);
  expect(screen.getAllByRole('button')).toHaveLength(324);
  expect(squares('Grass/Bug: covered by 1. Fire')).toHaveLength(2);
  expect(squares('Grass: covered by 1. Fire')).toHaveLength(1);
  expect(squares('Fire/Water: not covered')).toHaveLength(2);
});

it('counts each combination once and follows the cutoff', () => {
  render(<CoverageGrid members={[FIRE]} />);
  expect(screen.getByText('Covers 14 of 171 type combinations.')).toBeTruthy();
  setCutoff('upper', '1');
  cleanup();
  render(<CoverageGrid members={[FIRE]} />);
  expect(screen.getByText('Covers 51 of 171 type combinations.')).toBeTruthy();
});

it('fills in as members are added', () => {
  const { rerender } = render(<CoverageGrid members={[FIRE]} />);
  expect(squares('Electric: not covered')).toHaveLength(1);
  rerender(<CoverageGrid members={[FIRE, WATER_GROUND]} />);
  expect(squares('Electric: covered by 2. Water/Ground')).toHaveLength(1);
  expect(squares('Steel: covered by 1. Fire, 2. Water/Ground')).toHaveLength(1);
});

it('marks what the highlighted members cover', () => {
  render(<CoverageGrid members={[FIRE, { ...WATER_GROUND, highlighted: true }]} />);
  expect(squares('Electric: covered by 2. Water/Ground, highlighted')).toHaveLength(1);
  expect(squares('Grass: covered by 1. Fire')).toHaveLength(1);
  expect(screen.getByText('Highlighted Pokémon cover 17.')).toBeTruthy();
});

it('says who covers the chosen square', () => {
  render(<CoverageGrid members={[FIRE, WATER_GROUND]} />);
  const [square] = squares(/^Steel:/);
  if (square) fireEvent.click(square);
  const details = screen.getByRole('status');
  expect(within(details).getByText('Steel')).toBeTruthy();
  expect(within(details).getByText('Covered by 1. Fire, 2. Water/Ground')).toBeTruthy();
});

it('is one tab stop, moved with the arrow keys', () => {
  render(<CoverageGrid members={[FIRE]} />);
  const tabStops = (): readonly HTMLElement[] =>
    screen.getAllByRole('button').filter((square) => square.tabIndex === 0);
  expect(tabStops()).toHaveLength(1);
  const [first] = squares(/^Normal:/);
  first?.focus();
  if (first) fireEvent.keyDown(first, { key: 'ArrowRight' });
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Normal/Fire: not covered');
  if (document.activeElement) fireEvent.keyDown(document.activeElement, { key: 'ArrowDown' });
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Fire: not covered');
  if (document.activeElement) fireEvent.keyDown(document.activeElement, { key: 'End' });
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Fire/Fairy: not covered');
  expect(tabStops()).toEqual([document.activeElement]);
  // Stops at the edge.
  if (document.activeElement) fireEvent.keyDown(document.activeElement, { key: 'ArrowRight' });
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Fire/Fairy: not covered');
});

it('numbers only the squares that more than one member covers', () => {
  render(<CoverageGrid members={[FIRE, WATER_GROUND]} />);
  expect(squares('Steel: covered by 1. Fire, 2. Water/Ground')[0]?.textContent).toBe('2');
  expect(squares('Grass: covered by 1. Fire')[0]?.textContent).toBe('');
  expect(squares('Normal: not covered')[0]?.textContent).toBe('');
});

it('counts every member on a highlighted square, not just the highlighted ones', () => {
  render(<CoverageGrid members={[FIRE, { ...WATER_GROUND, highlighted: true }]} />);
  const [steel] = squares('Steel: covered by 1. Fire, 2. Water/Ground, highlighted');
  expect(steel?.textContent).toBe('2');
});

it('has no key', () => {
  render(<CoverageGrid members={[FIRE, WATER_GROUND]} />);
  expect(screen.queryByRole('list')).toBeNull();
});
