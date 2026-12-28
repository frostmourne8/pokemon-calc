// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { cutoffs, resetPicks } from '../state/picks';
import { CutoffControls } from './CutoffControls';

beforeEach(resetPicks);
afterEach(cleanup);

const shown = (name: string): string | null => screen.getByRole('status', { name }).textContent;
const press = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

it('raises and lowers each cutoff by a half', () => {
  render(<CutoffControls />);
  expect([shown('Good above'), shown('Bad below')]).toEqual(['3×', '0.5×']);
  press('Raise good above');
  expect(shown('Good above')).toBe('3.5×');
  press('Lower good above');
  press('Lower good above');
  press('Raise bad below');
  expect([shown('Good above'), shown('Bad below')]).toEqual(['2.5×', '1×']);
  expect(cutoffs.value).toEqual({ upper: 2.5, lower: 1 });
});

it('stops at both ends', () => {
  cutoffs.value = { upper: 15.5, lower: 0.5 };
  render(<CutoffControls />);
  press('Raise good above');
  press('Lower bad below');
  expect(cutoffs.value).toEqual({ upper: 16, lower: 0 });
  for (const name of ['Raise good above', 'Lower bad below']) {
    expect(screen.getByRole<HTMLButtonElement>('button', { name }).disabled).toBe(true);
  }
});

it('takes a number typed into an earlier version to the next half', () => {
  cutoffs.value = { upper: 2.2, lower: 0.8 };
  render(<CutoffControls />);
  expect(shown('Good above')).toBe('2.2×');
  press('Raise good above');
  press('Lower bad below');
  expect(cutoffs.value).toEqual({ upper: 2.5, lower: 0.5 });
});
