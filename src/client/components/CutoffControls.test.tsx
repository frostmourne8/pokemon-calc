// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { cutoffs, resetPicks } from '../state/picks';
import { CutoffControls } from './CutoffControls';

beforeEach(resetPicks);
afterEach(cleanup);

const upper = (): HTMLInputElement => screen.getByLabelText('Good above');

it('starts at the defaults and applies a new cutoff', () => {
  render(<CutoffControls />);
  expect(upper().value).toBe('3');
  fireEvent.input(upper(), { target: { value: '2.5' } });
  expect(cutoffs.value.upper).toBe(2.5);
});

it('keeps half-typed text as typed', () => {
  render(<CutoffControls />);
  fireEvent.input(upper(), { target: { value: '2.' } });
  expect(upper().value).toBe('2.');
});

it('alerts on an unusable cutoff and keeps the last one', () => {
  render(<CutoffControls />);
  expect(screen.queryByRole('alert')).toBeNull();
  fireEvent.input(upper(), { target: { value: '' } });
  expect(screen.getByRole('alert').textContent).toBe(
    'Good above needs 0 or more; using 3×.',
  );
  expect(cutoffs.value.upper).toBe(3);
});

it('resets both cutoffs and clears the alert', () => {
  render(<CutoffControls />);
  fireEvent.input(upper(), { target: { value: '2' } });
  fireEvent.input(screen.getByLabelText('Bad below'), { target: { value: 'x' } });
  fireEvent.click(screen.getByRole('button', { name: 'Reset cutoffs' }));
  expect(upper().value).toBe('3');
  expect(screen.queryByRole('alert')).toBeNull();
});

it('can leave out the lower cutoff where it has no effect', () => {
  render(<CutoffControls showLower={false} />);
  expect(screen.queryByLabelText('Bad below')).toBeNull();
  expect(upper()).toBeTruthy();
});

it('leaves a hidden lower cutoff alone when resetting', () => {
  cutoffs.value = { upper: 2, lower: 0.8 };
  render(<CutoffControls showLower={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'Reset cutoff' }));
  expect(cutoffs.value).toEqual({ upper: 3, lower: 0.8 });
});

it('shows a cutoff changed elsewhere after one was typed here', () => {
  render(<CutoffControls />);
  fireEvent.input(upper(), { target: { value: '2' } });
  void act(() => {
    cutoffs.value = { upper: 5, lower: 0.5 };
  });
  expect(upper().value).toBe('5');
});
