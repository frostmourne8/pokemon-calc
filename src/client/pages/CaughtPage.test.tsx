// @vitest-environment jsdom
import type { BoundFunctions, queries } from '@testing-library/preact';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { findGame } from '../../shared/games';
import { loadAttacks } from '../pokedex/attacks';
import { pokedexFor } from '../pokedex/pokedex';
import { caught } from '../state/caught';
import { chosenGame, game, includeDlc, resetPicks, suggestCaught, team } from '../state/picks';
import { CaughtPage } from './CaughtPage';
import { TeamPage } from './TeamPage';

beforeEach(async () => {
  resetPicks();
  caught.value = {};
  const sword = findGame('sword-shield');
  if (!sword) throw new Error('No Sword/Shield');
  chosenGame.value = sword;
  await loadAttacks(sword);
});
afterEach(cleanup);

const boxes = (): readonly HTMLInputElement[] => screen.getAllByRole('checkbox');
const box = (name: string): HTMLInputElement => screen.getByRole('checkbox', { name });
const filter = (text: string): void => {
  fireEvent.input(screen.getByRole('searchbox', { name: 'Filter by name' }), { target: { value: text } });
};

it('lists everything in the chosen game and counts what is checked off', () => {
  render(<CaughtPage />);
  const count = pokedexFor(game.value).length;
  expect(screen.getByText(`0 of ${count} caught`)).toBeTruthy();
  fireEvent.click(box('Pikachu'));
  expect(box('Pikachu').checked).toBe(true);
  expect(caught.value).toEqual({ 'sword-shield': [25] });
  expect(screen.getByText(`1 of ${count} caught`)).toBeTruthy();
  fireEvent.click(box('Pikachu'));
  expect(box('Pikachu').checked).toBe(false);
});

it('leaves out of the count what the list does not have', () => {
  includeDlc.value = true;
  const all = pokedexFor(game.value);
  includeDlc.value = false;
  const base = pokedexFor(game.value);
  const extra = all.find(({ id }) => !base.some((entry) => entry.id === id));
  if (!extra) throw new Error('No Pokémon only in the DLC');
  caught.value = { 'sword-shield': [25, extra.id] };
  render(<CaughtPage />);
  expect(screen.getByText(`1 of ${base.length} caught`)).toBeTruthy();
});

const lines = (): readonly string[] =>
  screen
    .getAllByRole('listitem')
    .map((line) => line.textContent.replaceAll(/Lv\. \d+/g, ''));

function play(id: string): void {
  const next = findGame(id);
  if (!next) throw new Error(`No game ${id}`);
  chosenGame.value = next;
}

it('has arrows between the stages on a card', () => {
  render(<CaughtPage />);
  expect(lines()).toContain('Eevee');
  filter('vapor');
  // Looked for by name, all are out. Those that Eevee can become are all one step from it.
  expect(lines().find((line) => line.startsWith('Eevee'))).toMatch(/^Eevee›Vaporeon[^›]+$/);
});

const opener = (name: string): HTMLElement => {
  const card = box(name).closest('li');
  if (!card) throw new Error(`No card for ${name}`);
  return within(card).getByRole('button');
};

it('opens the rest of the line that is in other sections, to look at or check off', () => {
  play('scarlet-violet');
  render(<CaughtPage />);
  expect(opener('Tinkatink').getAttribute('aria-label')).toBe("The rest of Tinkatink's line");
  expect(box('Ditto').closest('li')?.querySelector('button')).toBeNull();
  expect(opener('Tinkatink').getAttribute('aria-expanded')).toBe('false');
  const count = boxes().length;
  fireEvent.click(opener('Tinkatink'));
  const rest = within(screen.getByRole('group', { name: "The rest of Tinkatink's line" }));
  expect(rest.getAllByRole('checkbox')).toHaveLength(2);
  fireEvent.click(rest.getByRole('checkbox', { name: 'Tinkaton' }));
  // It is the same one as in its own section.
  const both = screen.getAllByRole<HTMLInputElement>('checkbox', { name: 'Tinkaton' });
  expect(both.map(({ checked }) => checked)).toEqual([true, true]);
  fireEvent.click(screen.getByRole('button', { expanded: true }));
  expect(boxes()).toHaveLength(count);
});

it('opens what comes before a Pokémon as well as what comes after', () => {
  play('scarlet-violet');
  render(<CaughtPage />);
  const restOf = (name: string): readonly (string | null)[] => {
    fireEvent.click(opener(name));
    const rest = within(screen.getByRole('group', { name: `The rest of ${name}'s line` }));
    const names = rest.getAllByRole('checkbox').map((element) => element.getAttribute('aria-label'));
    fireEvent.click(screen.getByRole('button', { expanded: true }));
    return names;
  };
  expect(restOf('Tinkatuff')).toEqual(['Tinkatink', 'Tinkaton']);
  expect(restOf('Tinkaton')).toEqual(['Tinkatink', 'Tinkatuff']);
});

it('closes the rest of the line with Escape, or by choosing something else', () => {
  play('scarlet-violet');
  render(<CaughtPage />);
  const open = (): readonly HTMLElement[] => screen.queryAllByRole('group', { name: /^The rest of/ });
  const button = opener('Tinkatink');
  fireEvent.click(button);
  expect(open()).toHaveLength(1);
  const [first] = within(screen.getByRole('group', { name: "The rest of Tinkatink's line" })).getAllByRole('checkbox');
  first?.focus();
  fireEvent.keyDown(first ?? button, { key: 'Escape' });
  expect(open()).toHaveLength(0);
  expect(document.activeElement).toBe(button);
  fireEvent.click(button);
  fireEvent.pointerDown(document.body);
  expect(open()).toHaveLength(0);
});

it('has every card back in its place once what it had open is on it', () => {
  render(<CaughtPage />);
  fireEvent.click(opener('Eevee'));
  expect(box('Eevee').closest('li')?.className).toContain('out');
  filter('eevee');
  expect(box('Eevee').closest('li')?.className).not.toContain('out');
});

const headings = (): readonly string[] => screen.getAllByRole('heading', { level: 2 }).map(({ textContent }) => textContent);
const inGroup = (name: string): BoundFunctions<typeof queries> => within(screen.getByRole('region', { name }));

it('groups the lines by level, each with its own count, and shows the level of each', () => {
  render(<CaughtPage />);
  expect(headings().slice(0, 3)).toEqual(['Level 1–9', 'Level 10–19', 'Level 20–29']);
  const total = Number(/^0 of (\d+)$/.exec(inGroup('Level 10–19').getByText(/^0 of/).textContent)?.[1]);
  // Some are tucked away.
  expect(total).toBeGreaterThan(inGroup('Level 10–19').getAllByRole('checkbox').length);
  fireEvent.click(inGroup('Level 10–19').getByRole('checkbox', { name: 'Pawniard' }));
  expect(inGroup('Level 10–19').getByText(`1 of ${total}`)).toBeTruthy();
  expect(inGroup('Level 40–49').getByRole('checkbox', { name: 'Bisharp' })).toBeTruthy();
  expect(inGroup('Level 1–9').getByText(/^0 of/)).toBeTruthy();
  expect(box('Bisharp').closest('label')?.textContent).toContain('Lv. 45');
  filter('bisharp');
  // Its whole line, each where it belongs.
  expect(headings()).toEqual(['Level 10–19', 'Level 40–49']);
  expect(inGroup('Level 10–19').getByText(`1 of ${total}`)).toBeTruthy();
});

it('filters by any part of the name, showing the whole line', () => {
  render(<CaughtPage />);
  const before = boxes().length;
  filter('ZARD');
  expect(boxes().map((element) => element.getAttribute('aria-label'))).toEqual(['Charmander', 'Charmeleon', 'Charizard']);
  filter('chu');
  expect(lines()).toContain('Pichu›Pikachu›Raichu');
  fireEvent.click(box('Raichu'));
  filter('zzz');
  expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  expect(screen.getByText('No Pokémon in Sword/Shield without DLC has that in its name.')).toBeTruthy();
  filter('');
  expect(boxes()).toHaveLength(before);
  filter('raichu');
  expect(box('Raichu').checked).toBe(true);
});

const suggested = (): readonly HTMLElement[] => screen.queryAllByRole('button', { name: /^Add .+, covers/ });
const onlyCaught = (): HTMLElement => screen.getByRole('checkbox', { name: 'Only caught' });

it('narrows the suggested teammates to those caught, fading the rest of their lines', () => {
  team.value = [{ type1: 'Fir', type2: null, attacks: [] }];
  // Machoke, and Bisharp.
  caught.value = { 'sword-shield': [67, 625], 'sun-moon': [1] };
  render(<TeamPage />);
  expect(suggested().length).toBeGreaterThan(10);
  fireEvent.click(onlyCaught());
  expect(suggestCaught.value).toBe(true);
  const names = suggested().map((element) => /^Add ([^,]+),/.exec(element.getAttribute('aria-label') ?? '')?.[1]);
  expect(names.toSorted()).toEqual(['Bisharp', 'Machamp', 'Machoke', 'Machop', 'Pawniard']);
  const label = (name: string): string =>
    suggested().find((element) => element.getAttribute('aria-label')?.startsWith(`Add ${name},`))?.getAttribute('aria-label') ?? '';
  expect(label('Machamp')).toContain('not caught');
  expect(label('Machoke')).not.toContain('not caught');
  // The one that counts is caught, though Machamp would do at least as well.
  expect(screen.getByRole('button', { name: /^Add Machamp,/ }).className).toContain('dimmed');
  expect(screen.getByRole('button', { name: /^Add Machoke,/ }).className).toContain('best');
});

it('says what to do when nothing is caught in this game', () => {
  caught.value = { 'sun-moon': [1] };
  render(<TeamPage />);
  fireEvent.click(onlyCaught());
  expect(screen.queryByRole('list', { name: 'Suggested teammates' })).toBeNull();
  const suggestions = within(screen.getByRole('region', { name: 'Suggestions' }));
  expect(suggestions.getByText(/You haven't checked off any Pokémon in Sword\/Shield/)).toBeTruthy();
  expect(suggestions.getByRole('link', { name: 'Caught' }).getAttribute('href')).toBe('/caught');
});

it('says so when none of those caught help', () => {
  team.value = [{ type1: 'Fir', type2: null, attacks: [] }];
  // Ditto, whose Normal is good against nothing.
  caught.value = { 'sword-shield': [132] };
  suggestCaught.value = true;
  render(<TeamPage />);
  expect(suggested()).toHaveLength(0);
  expect(screen.getByText(/No Pokémon you've caught adds any coverage/)).toBeTruthy();
});
