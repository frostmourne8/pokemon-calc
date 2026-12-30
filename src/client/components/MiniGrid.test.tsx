// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { parsePokemon as P } from '../../shared/pokemon';
import { EMPTY_PICK, joiningMember, resetPicks } from '../state/picks';
import type { GridMember } from './CoverageGrid';
import { CoverageGrid } from './CoverageGrid';

const FIRE: GridMember = { label: '1. Fire', pokemon: P('Fir'), highlighted: false };

let scrollIntoView = vi.fn();
let report: (visible: boolean) => void = () => undefined;

beforeEach(() => {
  resetPicks();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: (entries: readonly { readonly isIntersecting: boolean; readonly intersectionRatio: number }[]) => void) {
        report = (isIntersecting) => {
          void act(() => {
            callback([{ isIntersecting, intersectionRatio: isIntersecting ? 1 : 0 }]);
          });
        };
      }
      readonly observe = vi.fn();
      readonly disconnect = vi.fn();
    },
  );
  joiningMember.value = null;
  // Not in jsdom.
  scrollIntoView = vi.fn();
  Element.prototype.scrollIntoView = scrollIntoView;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const mini = (): HTMLElement | null => screen.queryByRole('button', { name: 'Go to the coverage grid' });
const marked = (kind: string): number => mini()?.querySelectorAll(`[data-kind="${kind}"]`).length ?? 0;

it('shows only while the grid is out of view', () => {
  render(<CoverageGrid members={[FIRE]} mini />);
  expect(mini()).toBeNull();
  report(false);
  expect(mini()).not.toBeNull();
  report(true);
  expect(mini()).toBeNull();
});

it('has the same squares as the grid, and what someone joining would fill', () => {
  render(<CoverageGrid members={[FIRE]} mini />);
  report(false);
  const covered = screen.getAllByRole('button', { name: /: covered by/ }).length;
  expect(marked('covered')).toBe(covered);
  expect(marked('filling')).toBe(0);
  void act(() => {
    joiningMember.value = { ...EMPTY_PICK, type1: 'Wat' };
  });
  expect(marked('covered')).toBe(covered);
  expect(marked('filling')).toBe(screen.getAllByRole('button', { name: /would be by/ }).length);
  expect(marked('filling')).toBeGreaterThan(0);
});

it('goes to the grid when pressed', () => {
  render(<CoverageGrid members={[FIRE]} mini />);
  report(false);
  const button = mini();
  if (button) fireEvent.click(button);
  expect(scrollIntoView).toHaveBeenCalled();
  expect(document.activeElement?.contains(screen.getByRole('grid'))).toBe(true);
  expect(document.activeElement).not.toBe(document.body);
});

it('stays away with nothing to show, or where it was not asked for', () => {
  render(<CoverageGrid members={[]} mini />);
  report(false);
  expect(mini()).toBeNull();
  cleanup();
  report = () => undefined;
  render(<CoverageGrid members={[FIRE]} />);
  report(false);
  expect(mini()).toBeNull();
});
