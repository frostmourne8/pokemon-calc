// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { GAMES } from '../../shared/games';
import { pairingCoverage } from '../../shared/team';
import { loadAttacks } from '../pokedex/attacks';
import { pairingsFor } from '../pokedex/pokedex';
import { caught } from '../state/caught';
import { pickToPokemon } from '../state/pick-attacks';
import { chosenGame, coverageSquare, cutoffs, game, resetPicks, suggestCaught, chosenMaxLevel, team } from '../state/picks';
import { Suggestions } from './Suggestions';

beforeEach(async () => {
  await Promise.all(GAMES.map(loadAttacks));
  play('sword-shield');
  team.value = [{ type1: 'Fir', type2: null, attacks: [] }];
});

afterEach(() => {
  cleanup();
  resetPicks();
  caught.value = {};
});

const boxes = (): readonly HTMLElement[] => screen.queryAllByRole('button', { name: /^Add .+, covers/ });
const box = (name: string): HTMLElement => screen.getByRole('button', { name: new RegExp(`^Add ${name},`) });
const upTo = (level: number | null): void => {
  void act(() => {
    chosenMaxLevel.value = level;
  });
};
const labels = (): readonly string[] => boxes().map((element) => element.getAttribute('aria-label') ?? '');

function play(id: string): void {
  const found = GAMES.find((known) => known.id === id);
  if (!found) throw new Error(`No game ${id}`);
  chosenGame.value = found;
}

it('shows the lowest level of each', () => {
  // Honedge's line, so that the list has them.
  caught.value = { 'sword-shield': [679, 680, 681] };
  suggestCaught.value = true;
  render(<Suggestions />);
  expect(box('Honedge').textContent).toContain('Lv. 15');
  expect(box('Doublade').textContent).toContain('Lv. 25');
  expect(box('Honedge').getAttribute('aria-label')).toContain(', from level 15');
});

it('keeps to what can be had by a level, fading the rest of their lines', () => {
  render(<Suggestions />);
  upTo(20);
  expect(boxes().length).toBeGreaterThan(10);
  const levels = boxes().map((element) => ({
    level: Number(/from level (\d+)/.exec(element.getAttribute('aria-label') ?? '')?.[1]),
    look: element.className,
  }));
  const above = levels.filter(({ level }) => level > 20);
  expect(above.length).toBeGreaterThan(0);
  expect(above.every(({ look }) => look.includes('dimmed'))).toBe(true);
  const best = levels.filter(({ look }) => look.includes('best'));
  expect(best.length).toBeGreaterThan(5);
  expect(best.every(({ level }) => level <= 20)).toBe(true);
});

it('works out attacks again for another level, and adds a Pokémon with exactly those it counted', () => {
  play('scarlet-violet');
  team.value = [{ type1: 'Gra', type2: null, attacks: [], species: 906 }];
  // Bronzor, whose best attacks without a level aren't the first that it learns.
  caught.value = { 'scarlet-violet': [436] };
  suggestCaught.value = true;
  const joined = [10, 25, null].map((level) => {
    const before = team.value;
    upTo(level);
    render(<Suggestions />);
    const promised = Number(/covers (\d+) more/.exec(box('Bronzor').getAttribute('aria-label') ?? '')?.[1]);
    const covered = (): number => {
      const pokemon = team.value.flatMap((member) => pickToPokemon(member) ?? []);
      return pairingCoverage(pokemon, cutoffs.value, pairingsFor(game.value, level)).filter(
        ({ memberIndexes }) => memberIndexes.length > 0,
      ).length;
    };
    const had = covered();
    fireEvent.click(box('Bronzor'));
    expect(covered() - had).toBe(promised);
    const moveset = team.value[1]?.moveset;
    expect(moveset).toHaveLength(4);
    team.value = before;
    cleanup();
    return moveset?.map(({ name }) => name).join();
  });
  expect(new Set(joined).size).toBe(3);
});

it('goes back to everyone when the level is cleared', () => {
  render(<Suggestions />);
  const before = labels();
  upTo(10);
  expect(labels()).not.toEqual(before);
  upTo(null);
  expect(labels()).toEqual(before);
});

it('works together with only caught', () => {
  caught.value = { 'sword-shield': [679, 680, 681] };
  suggestCaught.value = true;
  chosenMaxLevel.value = 20;
  render(<Suggestions />);
  expect(box('Honedge').className).toContain('best');
  expect(box('Doublade').className).toContain('dimmed');
});

it('says so when nobody can be had that soon', () => {
  render(<Suggestions />);
  void act(() => {
    play('gen-1');
  });
  upTo(1);
  expect(boxes()).toHaveLength(0);
  // Nobody to meet by then either.
  expect(screen.getByText('There are no type combinations to cover by level 1.')).toBeTruthy();
  caught.value = { 'gen-1': [150] };
  suggestCaught.value = true;
  upTo(10);
  expect(screen.getByText(/No Pokémon you've caught and can have by level 10 adds any coverage/)).toBeTruthy();
});

it('is there for suggested attacks too, which go by the same enemies', () => {
  team.value = [{ type1: 'Fir', type2: null, attacks: [] }];
  render(<Suggestions />);
  fireEvent.click(screen.getByRole('tab', { name: 'Suggested attacks' }));
  const offers = (): readonly (string | null)[] =>
    screen.getAllByRole('button', { name: /^Add .* to Pokémon 1/ }).map((offer) => offer.getAttribute('aria-label'));
  const before = offers();
  upTo(10);
  expect(offers()).not.toEqual(before);
  upTo(null);
  expect(offers()).toEqual(before);
});

const starters = (title = 'Starters'): HTMLElement | null => screen.queryByRole('list', { name: title });

it('offers the starters while the team is empty, with their evolutions tucked away', () => {
  play('scarlet-violet');
  team.value = [];
  render(<Suggestions />);
  const row = within(starters() ?? document.body);
  expect(row.getAllByRole('listitem')).toHaveLength(3);
  const names = (): readonly (string | undefined)[] =>
    row.getAllByRole('button', { name: /^Add / }).map((button) => /^Add ([^,]+),/.exec(button.getAttribute('aria-label') ?? '')?.[1]);
  expect(names()).toEqual(['Sprigatito', 'Fuecoco', 'Quaxly']);
  fireEvent.click(row.getByRole('button', { name: "The rest of Fuecoco's line" }));
  expect(names()).toEqual(['Sprigatito', 'Fuecoco', 'Crocalor', 'Skeledirge', 'Quaxly']);
  const skeledirge = row.getByRole('button', { name: /^Add Skeledirge, covers [1-9]/ });
  fireEvent.click(skeledirge);
  expect(team.value).toHaveLength(1);
  expect(team.value[0]?.name).toBe('Skeledirge');
  expect(starters()).toBeNull();
});

it('has a row for each set of starters where games are listed together', () => {
  play('gen-4');
  team.value = [];
  render(<Suggestions />);
  expect(starters('Starters in Diamond/Pearl/Platinum')).toBeTruthy();
  expect(starters('Starters in HeartGold/SoulSilver')).toBeTruthy();
});

it('never filters or fades the starters', async () => {
  play('scarlet-violet');
  team.value = [];
  render(<Suggestions />);
  const row = within(starters() ?? document.body);
  for (const name of ['Sprigatito', 'Fuecoco', 'Quaxly']) {
    fireEvent.click(row.getByRole('button', { name: `The rest of ${name}'s line` }));
  }
  const all = (): readonly HTMLElement[] => row.getAllByRole('button', { name: /^Add / });
  const counts = all().map(({ textContent }) => textContent);
  expect(counts).toHaveLength(9);
  // Ditto, a square that no starter covers, and a level below all of them.
  caught.value = { 'scarlet-violet': [132] };
  await act(() => {
    suggestCaught.value = true;
    coverageSquare.value = 'Ele/Fig';
  });
  expect(screen.getByRole('button', { name: 'Clear chosen square' })).toBeTruthy();
  expect(all().map(({ textContent }) => textContent)).toEqual(counts);
  for (const button of all()) expect(button.className).not.toContain('dimmed');
  await act(() => {
    chosenMaxLevel.value = 3;
  });
  expect(all()).toHaveLength(9);
  for (const button of all()) expect(button.className).not.toContain('dimmed');
});

it('explains itself only when asked', () => {
  render(<Suggestions />);
  const help = (): HTMLElement => screen.getByRole('button', { name: 'About suggestions' });
  const about = (): HTMLElement | null => screen.queryByRole('group', { name: 'About suggestions' });
  expect(about()).toBeNull();
  fireEvent.click(help());
  expect(about()?.textContent).toMatch(/how many more type combinations.*best attacks it can learn/);
  expect(about()?.textContent).toContain('Faded ones');
  fireEvent.keyDown(help(), { key: 'Escape' });
  expect(about()).toBeNull();
  fireEvent.click(screen.getByRole('tab', { name: 'Suggested attacks' }));
  fireEvent.click(help());
  expect(about()?.textContent).toContain('Attacks you chose stay');
});

it('still says when the team is full', () => {
  team.value = Array.from({ length: 6 }, () => ({ type1: 'Fir' as const, type2: null, attacks: [] }));
  render(<Suggestions />);
  expect(screen.getByText(/^Your team is full/)).toBeTruthy();
});

it('heads the list with what it is sorted by, or the square it is narrowed to', async () => {
  play('scarlet-violet');
  team.value = [];
  render(<Suggestions />);
  const heading = screen.getByRole('heading', { name: 'Most coverage' });
  // The starters come first, because the square doesn't apply to them.
  const row = screen.getByRole('list', { name: 'Starters' });
  expect(row.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Common' }));
  expect(screen.getByRole('heading', { name: 'Most commons' })).toBeTruthy();
  await act(() => {
    coverageSquare.value = 'Ele/Fig';
  });
  expect(screen.queryByRole('heading', { name: 'Most commons' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Clear chosen square' }));
  expect(screen.getByRole('heading', { name: 'Most commons' })).toBeTruthy();
});
