// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { mainGameOf } from '../../shared/games';
import { parsePokemon as P } from '../../shared/pokemon';
import { chosenGame, includeDlc, resetPicks } from '../state/picks';
import { MatchupGrid } from './MatchupGrid';

beforeEach(() => {
  resetPicks();
  // The longer lists have more to go wrong.
  includeDlc.value = true;
});
afterEach(cleanup);

const square = (name: string): HTMLElement => {
  const [first] = screen.getAllByRole('button', { name });
  if (!first) throw new Error(`No square named ${name}`);
  return first;
};

it('grades every square, with a different look for each grade', () => {
  render(<MatchupGrid pokemon={P('Fir')} />);
  expect(screen.getAllByRole('button')).toHaveLength(284);
  const looks = [
    'Grass/Bug: very good',
    'Grass: good',
    'Fire: neutral',
    'Water: bad',
    'Water/Rock: very bad',
  ].map((name) => square(name).className);
  expect(new Set(looks).size).toBe(5);
});

it('marks only the extremes, with an emoji rather than a number', () => {
  render(<MatchupGrid pokemon={P('Fir')} />);
  expect(square('Grass/Bug: very good').textContent).toBe('💥');
  expect(square('Water/Rock: very bad').textContent).toBe('💀');
  for (const name of ['Grass: good', 'Fire: neutral', 'Water: bad']) {
    expect(square(name).textContent).toBe('');
  }
});

it('marks strong and weak choices against an opponent with their own emojis', () => {
  render(<MatchupGrid pokemon={P('Gra')} opponent />);
  expect(square('Fire/Bug: very good').textContent).toBe('💪');
  expect(square('Water/Ground: very bad').textContent).toBe('🥀');
  expect(square('Fire: good').textContent).toBe('');
});

it.each([false, true])('leaves combinations that no Pokémon has blank (opponent: %s)', (opponent) => {
  render(<MatchupGrid pokemon={P('Fir')} opponent={opponent} />);
  expect(screen.queryByRole('button', { name: /^Normal\/Ice:/ })).toBeNull();
  // Only Bibarel's family, which is not in Scarlet/Violet.
  expect(screen.queryByRole('button', { name: /^Normal\/Water:/ })).toBeNull();
  cleanup();
  chosenGame.value = mainGameOf(7);
  render(<MatchupGrid pokemon={P('Fir')} opponent={opponent} />);
  expect(screen.getAllByRole('button', { name: /^Normal\/Water:/ })).toHaveLength(2);
});

it('marks common combinations', () => {
  render(<MatchupGrid pokemon={P('Fir')} />);
  expect(square('Grass: good').getAttribute('aria-description')).toBe('Common');
  expect(screen.getByText(/Common ones are outlined\./)).toBeTruthy();
});

it('has no key', () => {
  render(<MatchupGrid pokemon={P('Fir')} />);
  expect(screen.queryByRole('list')).toBeNull();
});

it.each([
  ['Fir', 'Grass/Bug: very good', 'Very good: you deal 8× the damage you take'],
  ['Fir', 'Water: bad', 'Bad: you take 4× the damage you deal'],
  ['Fir', 'Fire: neutral', 'Neutral: you deal as much damage as you take'],
  ['Dar', 'Psychic: very good', "Very good: it can't damage you"],
  ['Fig', 'Ghost: very bad', "Very bad: you can't damage it"],
  ['Nor', 'Ghost: neutral', 'Neutral: neither can damage the other'],
])('explains the chosen square for %s against %s', (pokemon, name, details) => {
  render(<MatchupGrid pokemon={P(pokemon)} />);
  fireEvent.click(square(name));
  expect(screen.getByRole('status').textContent).toContain(details);
});
