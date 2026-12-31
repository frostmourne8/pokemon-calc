// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mainGameOf } from '../../shared/games';
import { withStrengths } from '../../shared/matchups';
import { parsePokemon as P } from '../../shared/pokemon';
import { chosenGame, cutoffs, EMPTY_PICK, includeDlc, pairings, previewedMember, resetPicks } from '../state/picks';
import type { GridMember } from './CoverageGrid';
import { CoverageGrid } from './CoverageGrid';

beforeEach(() => {
  resetPicks();
  // The longer lists have more to go wrong.
  includeDlc.value = true;
  previewedMember.value = null;
});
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
  expect(screen.getAllByRole('button')).toHaveLength(284);
  expect(squares('Grass/Bug: covered by 1. Fire')).toHaveLength(2);
  expect(squares('Grass: covered by 1. Fire')).toHaveLength(1);
  expect(squares('Fire/Water: not covered')).toHaveLength(2);
});

it('leaves combinations that no Pokémon has blank, and does not count them', () => {
  render(<CoverageGrid members={[FIRE]} />);
  // No Pokémon has ever been Normal/Ice.
  expect(screen.queryByRole('button', { name: /^Normal\/Ice:/ })).toBeNull();
  const rows = screen.getAllByRole('row').slice(1);
  expect(rows.map((row) => row.querySelectorAll('td').length)).toEqual(rows.map(() => 18));
  cleanup();
  chosenGame.value = mainGameOf(1);
  render(<CoverageGrid members={[FIRE]} />);
  expect(screen.getByText(/^Covers \d+ of 33 type combinations\.$/)).toBeTruthy();
});

it('skips blanks with the arrow keys, and still has a tab stop when the first square is blank', () => {
  render(<CoverageGrid members={[FIRE]} />);
  const press = (key: string): string | null | undefined => {
    if (document.activeElement) fireEvent.keyDown(document.activeElement, { key });
    return document.activeElement?.getAttribute('aria-label');
  };
  squares(/^Normal\/Grass:/)[0]?.focus();
  // Normal/Ice is next, and blank.
  expect(press('ArrowRight')).toMatch(/^Normal\/Fighting:/);
  expect(press('ArrowLeft')).toMatch(/^Normal\/Grass:/);
  squares(/^Ice:/)[0]?.focus();
  // Normal/Ice and Fire/Ice are blank.
  expect(press('Home')).toMatch(/^Water\/Ice:/);
  cleanup();
  // Gen 1 has no Pokémon with Ice alone, where the tab stop is left.
  render(<CoverageGrid members={[FIRE]} />);
  squares(/^Ice:/)[0]?.focus();
  const [ice] = squares(/^Ice:/);
  if (ice) fireEvent.click(ice);
  void act(() => {
    chosenGame.value = mainGameOf(1);
  });
  expect(screen.queryByRole('button', { name: /^Ice:/ })).toBeNull();
  expect(screen.getAllByRole('button').filter((square) => square.tabIndex === 0)).toHaveLength(1);
});

it('counts each combination once and follows the cutoff', () => {
  render(<CoverageGrid members={[FIRE]} />);
  expect(screen.getByText('Covers 13 of 151 type combinations.')).toBeTruthy();
  cutoffs.value = { upper: 1.5, lower: 0.5 };
  cleanup();
  render(<CoverageGrid members={[FIRE]} />);
  expect(screen.getByText('Covers 44 of 151 type combinations.')).toBeTruthy();
});

it('fills in as members are added', () => {
  const { rerender } = render(<CoverageGrid members={[FIRE]} />);
  expect(squares('Electric: not covered')).toHaveLength(1);
  rerender(<CoverageGrid members={[FIRE, WATER_GROUND]} />);
  expect(squares('Electric: covered by 2. Water/Ground')).toHaveLength(1);
  expect(squares('Steel: covered by 1. Fire, 2. Water/Ground')).toHaveLength(1);
});

/** How many common and rare ones are covered. */
const countLines = (): readonly string[] =>
  screen.queryAllByText(/^\d+ of \d+ (common|rare)/).map(({ textContent }) => textContent);

it('marks what the highlighted members cover', () => {
  render(<CoverageGrid members={[FIRE, { ...WATER_GROUND, highlighted: true }]} />);
  expect(squares('Electric: covered by 2. Water/Ground, highlighted (defensive)')).toHaveLength(1);
  expect(squares('Grass: covered by 1. Fire')).toHaveLength(1);
  const [common, rare] = countLines().map((line) => Number(/, (\d+) highlighted$/.exec(line)?.[1]));
  expect((common ?? 0) + (rare ?? 0)).toBe(17);
});

it('counts below the grid, where the details of a chosen square take their place', () => {
  render(<CoverageGrid members={[FIRE, WATER_GROUND]} />);
  const [common, rare] = countLines();
  expect(common).toMatch(/^\d+ of 55 common$/);
  expect(rare).toMatch(/^\d+ of 96 rare$/);
  const [steel] = squares(/^Steel:/);
  if (steel) fireEvent.click(steel);
  expect(countLines()).toEqual([]);
  if (steel) fireEvent.click(steel);
  expect(countLines()).toEqual([common, rare]);
});

it('says who covers the chosen square', () => {
  render(<CoverageGrid members={[FIRE, WATER_GROUND]} />);
  const [square] = squares(/^Steel:/);
  if (square) fireEvent.click(square);
  const details = screen.getByRole('status');
  expect(within(details).getByText('Steel')).toBeTruthy();
  expect(within(details).getByText('Covered by 1. Fire, 2. Water/Ground')).toBeTruthy();
});

it('lets go of the chosen square when it is chosen again', () => {
  render(<CoverageGrid members={[FIRE]} />);
  const [square] = squares(/^Steel:/);
  if (square) fireEvent.click(square);
  expect(square?.getAttribute('aria-pressed')).toBe('true');
  if (square) fireEvent.click(square);
  expect(square?.getAttribute('aria-pressed')).toBe('false');
  expect(screen.getByRole('status').textContent).toBe('');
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
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Fire/Steel: not covered');
  expect(tabStops()).toEqual([document.activeElement]);
  // Stops at the last square; Fire/Fairy is blank.
  if (document.activeElement) fireEvent.keyDown(document.activeElement, { key: 'ArrowRight' });
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Fire/Steel: not covered');
});

it('numbers only the squares that more than one member covers', () => {
  render(<CoverageGrid members={[FIRE, WATER_GROUND]} />);
  expect(squares('Steel: covered by 1. Fire, 2. Water/Ground')[0]?.textContent).toBe('2');
  expect(squares('Grass: covered by 1. Fire')[0]?.textContent).toBe('');
  expect(squares('Normal: not covered')[0]?.textContent).toBe('');
});

const mark = (name: string | RegExp): string | null | undefined =>
  squares(name)[0]?.querySelector('svg')?.getAttribute('data-mark');

it('marks what each square leans on when one member is highlighted, but not for more', () => {
  const highlighted = { ...WATER_GROUND, highlighted: true };
  render(<CoverageGrid members={[FIRE, WATER_GROUND]} />);
  expect(document.querySelector('svg')).toBeNull();
  cleanup();
  render(<CoverageGrid members={[FIRE, highlighted]} />);
  expect(mark(/^Electric: .*highlighted \(defensive\)$/)).toBe('defense');
  expect(mark(/^Fire\/Ground: .*highlighted \(offensive\)$/)).toBe('offense');
  expect(mark(/^Grass: /)).toBeUndefined();
  cleanup();
  render(<CoverageGrid members={[{ ...FIRE, highlighted: true }, highlighted]} />);
  expect(document.querySelector('svg')).toBeNull();
  // Then the number is how many cover it.
  expect(squares('Steel: covered by 1. Fire, 2. Water/Ground, highlighted')[0]?.textContent).toBe('2');
});

it('marks what the squares that a suggestion fills lean on, and only those', () => {
  previewedMember.value = { ...EMPTY_PICK, type1: 'Ele' };
  render(<CoverageGrid members={[FIRE, { ...WATER_GROUND, highlighted: true }]} />);
  expect(mark('Water/Flying: not covered, but would be by Electric (offensive)')).toBe('offense');
  expect(mark('Flying: not covered, but would be by Electric (balanced)')).toBe('balanced');
  expect(mark(/^Electric: covered by .*highlighted$/)).toBeUndefined();
});

it('tells common combinations from rare ones', () => {
  render(<CoverageGrid members={[FIRE, { ...WATER_GROUND, highlighted: true }]} />);
  const [covered = 0, coveredRare = 0] = countLines().map(Number.parseFloat);
  expect(covered + coveredRare).toBe(29);
  const [grass] = squares(/^Grass:/);
  const [grassBug] = squares(/^Grass\/Fire:|^Fire\/Grass:/);
  // Both are uncovered or covered alike by class; only the common one is outlined and described.
  expect(grass?.getAttribute('aria-description')).toBe('Common');
  expect(grassBug?.getAttribute('aria-description')).toBeNull();
  if (grass) fireEvent.click(grass);
  expect(screen.getByRole('status').textContent).toContain('Common: 20 evolution lines');
  if (grassBug) fireEvent.click(grassBug);
  expect(screen.getByRole('status').textContent).toMatch(/Rare: [12] evolution lines?/);
});

it('has no key', () => {
  render(<CoverageGrid members={[FIRE, WATER_GROUND]} />);
  expect(screen.queryByRole('list')).toBeNull();
});

it('marks what a swap would gain and lose', () => {
  render(<CoverageGrid members={[FIRE, WATER_GROUND]} swap={{ out: 0, into: { label: 'Bolt', pokemon: P('Ele') } }} />);
  // Fire alone is good against Grass, and Electric against Flying.
  expect(squares('Grass: covered by 1. Fire, but not after the swap')[0]?.textContent).toBe('−');
  expect(mark('Flying: not covered, but would be by Bolt (balanced)')).toBe('balanced');
  expect(squares('Rock: covered by 2. Water/Ground')).toHaveLength(1);
});

describe('an attack that is too weak', () => {
  const golett = (mudSlap: number, highlighted = false): GridMember => ({
    label: 'Golett',
    pokemon: withStrengths(
      P('Gro[Gro,Wat]'),
      { Gro: { name: 'Mud-Slap', strength: mudSlap }, Wat: { name: 'Surf', strength: 90 } },
      pairings.value,
    ),
    highlighted,
  });
  const coveredCount = (): number => Number(/^Covers (\d+)/.exec(screen.getByText(/^Covers/).textContent)?.[1]);

  it('covers a square only weakly, which is not counted, and says why', () => {
    render(<CoverageGrid members={[golett(100)]} />);
    const strong = coveredCount();
    expect(squares(/^Poison: covered by Golett$/)).toHaveLength(1);
    cleanup();
    render(<CoverageGrid members={[golett(3)]} />);
    expect(coveredCount()).toBeLessThan(strong);
    expect(screen.getByText(/^Covers \d+ of 151 type combinations, and \d+ weakly\.$/)).toBeTruthy();
    const [poison] = squares('Poison: weakly covered by Golett');
    if (poison) fireEvent.click(poison);
    expect(screen.getByText("Weak: Golett's Mud-Slap is 3×, but Surf does more")).toBeTruthy();
  });

  it('leaves the square to anyone who covers it well', () => {
    render(<CoverageGrid members={[golett(3), { ...golett(100), label: 'Diglett' }]} />);
    expect(squares('Poison: covered by Diglett')).toHaveLength(1);
    cleanup();
    render(
      <CoverageGrid members={[golett(3)]} swap={{ out: -1, into: { label: 'Diglett', pokemon: golett(100).pokemon } }} />,
    );
    expect(mark(/^Poison: only weakly covered, but would be by Diglett \(/)).toBeTruthy();
  });
});
