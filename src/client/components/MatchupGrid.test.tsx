// @vitest-environment jsdom
import { signal } from '@preact/signals';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { mainGameOf } from '../../shared/games';
import { parsePokemon as P } from '../../shared/pokemon';
import { chosenGame, chosenMaxLevel, includeDlc, resetPicks } from '../state/picks';
import { MatchupGrid, MatchupHelp } from './MatchupGrid';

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
  render(<MatchupGrid chosen={signal<string | null>(null)} pokemon={P('Fir')} />);
  expect(screen.getAllByRole('button')).toHaveLength(284);
  const looks = [
    'Grass/Bug: very good (offensive)',
    'Grass: good (balanced)',
    'Fire: neutral',
    'Water: bad',
    'Water/Rock: very bad',
  ].map((name) => square(name).className);
  expect(new Set(looks).size).toBe(5);
});

it('marks what each good square leans on, and the extremes with arrows', () => {
  render(<MatchupGrid chosen={signal<string | null>(null)} pokemon={P('Ele/Ste')} />);
  const marks = (name: string): readonly (string | null)[] =>
    [...square(name).querySelectorAll('svg')].map((svg) => svg.getAttribute('data-mark'));
  expect(marks('Water/Flying: good (offensive)')).toEqual(['offense']);
  expect(marks('Fire: neutral')).toEqual([]);
  cleanup();
  render(<MatchupGrid chosen={signal<string | null>(null)} pokemon={P('Fir')} />);
  expect(marks('Grass: good (balanced)')).toEqual(['balanced']);
  expect(marks('Grass/Bug: very good (offensive)')).toEqual(['offense', 'up']);
  expect(marks('Water: bad')).toEqual([]);
  expect(marks('Water/Rock: very bad')).toEqual(['down']);
});

it('has no button for combinations that no Pokémon has', () => {
  render(<MatchupGrid chosen={signal<string | null>(null)} pokemon={P('Fir')} />);
  expect(screen.queryByRole('button', { name: /^Normal\/Ice:/ })).toBeNull();
  // Only Bibarel's family, which is not in Scarlet/Violet.
  expect(screen.queryByRole('button', { name: /^Normal\/Water:/ })).toBeNull();
  cleanup();
  chosenGame.value = mainGameOf(7);
  render(<MatchupGrid chosen={signal<string | null>(null)} pokemon={P('Fir')} />);
  expect(screen.getAllByRole('button', { name: /^Normal\/Water:/ })).toHaveLength(2);
});

it('looks the same for every combination that no Pokémon has, however it would go', () => {
  render(<MatchupGrid chosen={signal<string | null>(null)} pokemon={P('Fir')} />);
  const missing = (name: string): readonly HTMLElement[] => screen.getAllByRole('img', { name });
  const good = missing('Grass/Steel: no Pokémon in Scarlet/Violet has these types');
  const neutral = missing('Normal/Ice: no Pokémon in Scarlet/Violet has these types');
  expect(good).toHaveLength(2);
  expect(good[0]?.className).toBe(neutral[0]?.className);
  // Every combination is there: 18 single types, and each pair twice.
  expect(screen.getAllByRole('button').length + screen.getAllByRole('img').length).toBe(18 * 18);
  render(<MatchupHelp />);
  expect(screen.getByText(/Striped ones don't exist\./)).toBeTruthy();
});

it('shows how combinations not met by the max level will go, apart from those that never come', () => {
  chosenMaxLevel.value = 5;
  render(<MatchupGrid chosen={signal<string | null>(null)} pokemon={P('Fir')} />);
  const look = (name: string): string | undefined => screen.getAllByRole('img', { name })[0]?.className;
  const looks = [
    'Grass/Steel: no Pokémon in Scarlet/Violet has these types',
    "Fire/Dragon: bad, but you wouldn't meet these types by level 5",
    "Fire/Ghost: neutral, but you wouldn't meet these types by level 5",
  ].map(look);
  expect(new Set(looks).size).toBe(3);
  render(<MatchupHelp />);
  expect(screen.getByText(/Faint ones come after that level, and green stripes never do\./)).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Fire\/Dragon:/ })).toBeNull();
  expect(
    screen.getAllByRole('img', { name: "Fire/Dragon: bad, but you wouldn't meet these types by level 5" }),
  ).toHaveLength(2);
});

it('marks common combinations', () => {
  render(<MatchupGrid chosen={signal<string | null>(null)} pokemon={P('Fir')} />);
  expect(square('Grass: good (balanced)').getAttribute('aria-description')).toBe('Common');
  render(<MatchupHelp />);
  expect(screen.getByText(/Common ones are outlined\./)).toBeTruthy();
});

it('has no key', () => {
  render(<MatchupGrid chosen={signal<string | null>(null)} pokemon={P('Fir')} />);
  expect(screen.queryByRole('list')).toBeNull();
});

it.each([
  ['Fir', 'Grass/Bug: very good (offensive)', 'Very good: you deal 8× the damage you take (offensive)'],
  ['Fir', 'Water: bad', 'Bad: you take 4× the damage you deal'],
  ['Fir', 'Fire: neutral', 'Neutral: you deal as much damage as you take'],
  ['Dar', 'Psychic: very good (defensive)', "Very good: it can't damage you (defensive)"],
  ['Fig', 'Ghost: very bad', "Very bad: you can't damage it"],
  ['Nor', 'Ghost: neutral', 'Neutral: neither can damage the other'],
])('explains the chosen square for %s against %s', (pokemon, name, details) => {
  render(<MatchupGrid chosen={signal<string | null>(null)} pokemon={P(pokemon)} />);
  fireEvent.click(square(name));
  expect(screen.getByRole('status').textContent).toContain(details);
});
