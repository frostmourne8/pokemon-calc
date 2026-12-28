// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { Pick } from '../state/picks';
import { EMPTY_PICK, includeDlc, resetPicks, team } from '../state/picks';
import { teamFileText } from '../state/team-file';
import { listed } from '../test-support';
import { TeamPage } from './TeamPage';

const FIRE: Pick = { ...EMPTY_PICK, type1: 'Fir' };
const WATER_GROUND: Pick = { ...EMPTY_PICK, type1: 'Wat', type2: 'Gro' };

beforeEach(() => {
  resetPicks();
  // The longer lists have more to go wrong.
  includeDlc.value = true;
});
afterEach(cleanup);

const button = (name: string): HTMLElement => screen.getByRole('button', { name });

it('asks for a Pokémon when the team is empty', () => {
  render(<TeamPage />);
  expect(screen.getByText("Add a Pokémon to see your team's coverage")).toBeTruthy();
});

it('shows who covers each type and which common combinations nobody does', () => {
  team.value = [FIRE, WATER_GROUND];
  render(<TeamPage />);
  expect(button('Steel: covered by Fire, Water/Ground')).toBeTruthy();
  // Exactly the outlined squares that aren't covered, once each.
  const open = screen
    .getAllByRole('button', { name: /: not covered$/ })
    .filter((square) => square.getAttribute('aria-description') === 'Common')
    .map((square) => square.getAttribute('aria-label')?.replace(': not covered', '').replace('/', ' '));
  const commons = listed('Uncovered commons');
  expect([...commons].sort()).toEqual([...new Set(open)].sort());
  // Those with the most evolution lines come first.
  expect(commons[0]).toBe('Water');
});

it('leaves out members without a type', () => {
  team.value = [EMPTY_PICK, FIRE];
  render(<TeamPage />);
  expect(button('Steel: covered by Fire')).toBeTruthy();
});

it('asks for a type while no member has one', () => {
  team.value = [EMPTY_PICK];
  render(<TeamPage />);
  expect(screen.getByText("Pick a type to see your team's coverage")).toBeTruthy();
});

it('opens a new member for editing and closes it when done', () => {
  render(<TeamPage />);
  fireEvent.click(button('Add Pokémon'));
  const picker = screen.getByRole('group', { name: 'Pokémon 1' });
  fireEvent.click(
    within(within(picker).getByRole('group', { name: 'Types' })).getByRole('button', {
      name: 'Fire',
    }),
  );
  expect(team.value).toEqual([FIRE]);
  fireEvent.click(button('Done with Pokémon 1'));
  expect(screen.queryByRole('group', { name: 'Pokémon 1' })).toBeNull();
  fireEvent.click(button('Edit Pokémon 1'));
  expect(screen.getByRole('group', { name: 'Pokémon 1' })).toBeTruthy();
});

it('stops adding at six', () => {
  team.value = Array.from({ length: 6 }, () => FIRE);
  render(<TeamPage />);
  expect(button('Add Pokémon').hasAttribute('disabled')).toBe(true);
});

it('removes the chosen member and keeps editing the same one', () => {
  team.value = [FIRE, WATER_GROUND];
  render(<TeamPage />);
  fireEvent.click(button('Edit Pokémon 2'));
  fireEvent.click(button('Remove Pokémon 1'));
  expect(team.value).toEqual([WATER_GROUND]);
  expect(screen.getByRole('group', { name: 'Pokémon 1' })).toBeTruthy();
});

it('labels the attacks of a member that is not being edited', () => {
  team.value = [FIRE];
  render(<TeamPage />);
  expect(screen.getByText('Attacks used')).toBeTruthy();
  expect(listed('Attacks used')).toEqual(['Fire']);
});

it('moves keyboard focus to the added member, even the sixth', () => {
  team.value = Array.from({ length: 5 }, () => FIRE);
  render(<TeamPage />);
  fireEvent.click(button('Add Pokémon'));
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Pokémon 6' }));
});

it('moves keyboard focus to a neighbour after removing, or to Add when none is left', () => {
  team.value = [FIRE, WATER_GROUND];
  render(<TeamPage />);
  fireEvent.click(button('Remove Pokémon 2'));
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Pokémon 1' }));
  fireEvent.click(button('Remove Pokémon 1'));
  expect(document.activeElement).toBe(button('Add Pokémon'));
});

const isPressed = (name: string): boolean => button(name).getAttribute('aria-pressed') === 'true';

it('highlights what the selected members cover, one or several', () => {
  team.value = [FIRE, WATER_GROUND];
  render(<TeamPage />);
  fireEvent.click(button('Highlight Pokémon 2'));
  expect(isPressed('Highlight Pokémon 2')).toBe(true);
  expect(button('Electric: covered by Water/Ground, highlighted')).toBeTruthy();
  expect(button('Grass: covered by Fire')).toBeTruthy();
  fireEvent.click(button('Highlight Pokémon 1'));
  expect(button('Grass: covered by Fire, highlighted')).toBeTruthy();
  fireEvent.click(button('Highlight Pokémon 2'));
  expect(button('Electric: covered by Water/Ground')).toBeTruthy();
});

it('highlights from the types or the name, also while editing', () => {
  team.value = [FIRE];
  render(<TeamPage />);
  expect(button('Highlight Pokémon 1').textContent).toBe('Fire');
  fireEvent.click(screen.getByRole('heading', { name: 'Pokémon 1' }));
  expect(isPressed('Highlight Pokémon 1')).toBe(true);
  fireEvent.click(button('Edit Pokémon 1'));
  fireEvent.click(button('Highlight Pokémon 1'));
  expect(isPressed('Highlight Pokémon 1')).toBe(false);
  expect(screen.getAllByTestId('type-callout')).toHaveLength(1);
});

it('shows how many squares only each member covers', () => {
  const counts = (): readonly (string | null)[] =>
    screen.queryAllByTitle(/^Squares that only .+ covers$/).map((element) => element.textContent);
  const uniques = (): readonly number[] => counts().map((text) => parseInt(text ?? '', 10));
  team.value = [EMPTY_PICK, FIRE];
  render(<TeamPage />);
  // Alone, everything it covers; nothing for the member without a type.
  expect(counts()).toHaveLength(1);
  expect(counts()[0]).toMatch(/^13 unique[1-9]\d* common$/);
  cleanup();
  team.value = [FIRE, WATER_GROUND, FIRE];
  render(<TeamPage />);
  expect([uniques()[0], uniques()[2]]).toEqual([0, 0]);
  expect(uniques()[1]).toBeGreaterThan(0);
});

it('keeps the same members highlighted when another is removed', () => {
  team.value = [FIRE, WATER_GROUND];
  render(<TeamPage />);
  fireEvent.click(button('Highlight Pokémon 2'));
  fireEvent.click(button('Remove Pokémon 1'));
  expect(isPressed('Highlight Pokémon 1')).toBe(true);
  fireEvent.click(button('Remove Pokémon 1'));
  fireEvent.click(button('Add Pokémon'));
  fireEvent.click(
    within(screen.getByRole('group', { name: 'Types' })).getByRole('button', { name: 'Fire' }),
  );
  expect(isPressed('Highlight Pokémon 1')).toBe(false);
});

it('cannot highlight a member that has no type', () => {
  team.value = [EMPTY_PICK, FIRE];
  render(<TeamPage />);
  expect(screen.queryByRole('button', { name: 'Highlight Pokémon 1' })).toBeNull();
  fireEvent.click(screen.getByRole('heading', { name: 'Pokémon 1' }));
  expect(screen.queryByText(/^Highlighted:/)).toBeNull();
  fireEvent.click(button('Highlight Pokémon 2'));
  expect(button('Steel: covered by Fire, highlighted')).toBeTruthy();
});

const typeName = (text: string): void => {
  fireEvent.input(screen.getByLabelText('Name (optional)'), { target: { value: text } });
};

it('names a member and uses the name everywhere', () => {
  team.value = [WATER_GROUND, FIRE];
  render(<TeamPage />);
  fireEvent.click(button('Edit Pokémon 2'));
  typeName('Blaze');
  fireEvent.click(button('Done with Blaze'));
  expect(screen.getByRole('heading', { name: 'Blaze' })).toBeTruthy();
  expect(button('Grass: covered by Blaze')).toBeTruthy();
  fireEvent.click(button('Highlight Blaze'));
  expect(button('Steel: covered by Water/Ground, Blaze, highlighted')).toBeTruthy();
});

it('goes back to the numbered name when the name is cleared or blank', () => {
  team.value = [{ ...FIRE, name: 'Blaze' }];
  render(<TeamPage />);
  fireEvent.click(button('Edit Blaze'));
  typeName('   ');
  expect(screen.getByRole('heading', { name: 'Pokémon 1' })).toBeTruthy();
  expect(button('Grass: covered by Fire')).toBeTruthy();
});

it('keeps the name when types change and when another member is removed', () => {
  team.value = [WATER_GROUND, { ...FIRE, name: 'Blaze' }];
  render(<TeamPage />);
  fireEvent.click(button('Edit Blaze'));
  const types = within(screen.getByRole('group', { name: 'Blaze' })).getByRole('group', {
    name: 'Types',
  });
  fireEvent.click(within(types).getByRole('button', { name: 'Flying' }));
  fireEvent.click(button('Remove Pokémon 1'));
  expect(team.value).toEqual([{ ...FIRE, type2: 'Fly', name: 'Blaze' }]);
  expect(screen.getByRole('heading', { name: 'Blaze' })).toBeTruthy();
});

const importFile = (text: string): void => {
  const files = [new File([text], 'my-team.json', { type: 'application/json' })];
  fireEvent.change(screen.getByLabelText('Team file to import'), { target: { files } });
};

it('imports a team in place of the current one, and can undo it', async () => {
  team.value = [FIRE, WATER_GROUND];
  render(<TeamPage />);
  fireEvent.click(button('Highlight Pokémon 1'));
  fireEvent.click(button('Edit Pokémon 1'));
  importFile(teamFileText([{ ...WATER_GROUND, name: 'Mud' }]));
  await screen.findByText('Imported 1 Pokémon from my-team.json.');
  expect(team.value).toEqual([{ ...WATER_GROUND, name: 'Mud' }]);
  // Nothing about the old first member carries over to the new one.
  expect(isPressed('Highlight Mud')).toBe(false);
  expect(button('Edit Mud')).toBeTruthy();

  fireEvent.click(button('Undo import'));
  expect(team.value).toEqual([FIRE, WATER_GROUND]);
  expect(screen.queryByRole('button', { name: 'Undo import' })).toBeNull();
});

it('stops offering undo once the imported team is changed', async () => {
  team.value = [FIRE];
  render(<TeamPage />);
  importFile(teamFileText([WATER_GROUND]));
  await screen.findByRole('button', { name: 'Undo import' });
  fireEvent.click(button('Add Pokémon'));
  // Still there, so that the page doesn't jump.
  expect(button('Undo import').hasAttribute('disabled')).toBe(true);
});

it('keeps the current team when the file is not a team', async () => {
  team.value = [FIRE];
  render(<TeamPage />);
  importFile('hello');
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toBe(
    "my-team.json isn't a team exported from this app. Your team hasn't changed.",
  );
  expect(team.value).toEqual([FIRE]);
});

it('has nothing to export until there is a team', () => {
  render(<TeamPage />);
  expect(button('Export team').hasAttribute('disabled')).toBe(true);
  expect(button('Import team').hasAttribute('disabled')).toBe(false);
});
