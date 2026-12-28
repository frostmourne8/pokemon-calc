// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TypeName } from '../../shared/types';
import { battleLeft, battleMember, battleRight, EMPTY_PICK, resetPicks, team } from '../state/picks';
import { listed } from '../test-support';
import { BattlePage } from './BattlePage';

// jsdom has no layout, so it leaves this out.
const scrollIntoView = vi.fn();
Element.prototype.scrollIntoView = scrollIntoView;

beforeEach(() => {
  resetPicks();
  scrollIntoView.mockClear();
});
afterEach(cleanup);

function battle(left: TypeName, right: TypeName): void {
  battleLeft.value = { ...EMPTY_PICK, type1: left };
  battleRight.value = { ...EMPTY_PICK, type1: right };
  render(<BattlePage />);
}

const region = (name: string): HTMLElement => screen.getByRole('region', { name });

it('asks for both Pokémon', () => {
  const { unmount } = render(<BattlePage />);
  expect(screen.getByText('Choose both Pokémon to see how they match up')).toBeTruthy();
  unmount();
  battleLeft.value = { ...EMPTY_PICK, type1: 'Fir' };
  render(<BattlePage />);
  expect(screen.getByText('Choose both Pokémon to see how they match up')).toBeTruthy();
});

it('has a picker with attacks for each side', () => {
  render(<BattlePage />);
  for (const name of ['Your Pokémon', 'Opponent']) {
    const picker = screen.getByRole('group', { name });
    expect(within(picker).getByRole('group', { name: 'Types' })).toBeTruthy();
    expect(within(picker).getAllByRole('group', { name: /attacks/i })).toHaveLength(1);
  }
});

it('shows the best and scariest attacks and the edge', () => {
  battle('Fir', 'Gra');
  expect(listed('Your best attacks, any type')).toEqual(['Fire']);
  expect(listed('Their scariest attacks, any type')).toEqual(['Water', 'Ground', 'Rock']);
  expect(within(region('Your best attacks')).getAllByText('3×')).toHaveLength(2);
  expect(within(region('Their scariest attacks')).getByText('2×')).toBeTruthy();
  expect(within(region('With these attacks')).getByText('You have the edge')).toBeTruthy();
  expect(within(region('With these attacks')).getByText('4×')).toBeTruthy();
});

it.each([
  ['Gra', 'Fir', 'Opponent has the edge'],
  ['Fir', 'Fir', 'Even'],
  ['Nor', 'Gho', 'Neither can damage the other'],
  ['Gro', 'Fly', 'Opponent has the edge'],
  ['Fly', 'Gro', 'You have the edge'],
] as const)('words the edge for %s against %s', (left, right, wording) => {
  battle(left, right);
  expect(within(region('With these attacks')).getByText(wording)).toBeTruthy();
});

const option = (name: string): HTMLElement =>
  within(screen.getByRole('group', { name: 'Battle with' })).getByRole('button', { name });
const TEAM = [
  { ...EMPTY_PICK, type1: 'Wat', type2: 'Gro' },
  { ...EMPTY_PICK, type1: 'Fir', name: 'Blaze' },
  EMPTY_PICK,
] as const;

it("adds attacks to the opponent's own types", () => {
  battle('Fir', 'Gra');
  const extras = within(screen.getByRole('group', { name: 'Opponent' })).getByRole('group', {
    name: 'Extra attacks',
  });
  fireEvent.click(within(extras).getByRole('button', { name: 'Rock' }));
  expect(listed('Their scariest attacks, used')).toEqual(['Rock']);
  expect(within(region('With these attacks')).getByText('1.5×')).toBeTruthy();
  fireEvent.click(within(extras).getByRole('button', { name: 'Rock' }));
  expect(listed('Their scariest attacks, used')).toEqual(['Grass']);
});

const yourSide = (): HTMLElement => screen.getByRole('group', { name: 'Your Pokémon' });

it('battles with a team member or the custom entry, keeping both', () => {
  team.value = TEAM;
  battle('Nor', 'Gra');
  // Nothing is chosen at first, so there is nothing to fill in.
  expect(option('Custom').getAttribute('aria-pressed')).toBe('false');
  expect(screen.queryByRole('group', { name: 'Your Pokémon' })).toBeNull();
  expect(screen.getByText('Choose both Pokémon to see how they match up')).toBeTruthy();
  fireEvent.click(option('Blaze'));
  expect(option('Blaze').getAttribute('aria-pressed')).toBe('true');
  expect(within(region('With these attacks')).getByText('4×')).toBeTruthy();
  expect(within(yourSide()).queryByRole('group', { name: 'Types' })).toBeNull();
  fireEvent.click(option('Custom'));
  expect(battleLeft.value.type1).toBe('Nor');
  expect(screen.getByRole('group', { name: 'Your Pokémon' })).toBeTruthy();
});

it('uses the attacks chosen for the team member', () => {
  team.value = [{ ...EMPTY_PICK, type1: 'Nor', attacks: ['Fir'] }];
  battleMember.value = 0;
  battleRight.value = { ...EMPTY_PICK, type1: 'Gra' };
  render(<BattlePage />);
  expect(listed('Your best attacks, used')).toEqual(['Fire']);
});

it('cannot pick a team member that has no type', () => {
  team.value = TEAM;
  render(<BattlePage />);
  expect(option('No type yet').hasAttribute('disabled')).toBe(true);
});

it('points to the Team tab when there is no team', () => {
  render(<BattlePage />);
  expect(screen.getByRole('link', { name: 'Team tab' }).getAttribute('href')).toBe('/team');
  expect(screen.queryByRole('region', { name: 'Your team against this opponent' })).toBeNull();
});

it('ranks the team as soon as the opponent has a type', () => {
  team.value = TEAM;
  battleRight.value = { ...EMPTY_PICK, type1: 'Gra' };
  render(<BattlePage />);
  const rows = within(screen.getByRole('list', { name: 'Team ranking' }))
    .getAllByRole('listitem')
    .map((row) => row.textContent);
  expect(rows).toHaveLength(2);
  expect(rows[0]).toMatch(/^1.*Blaze.*4×.*Deals 3×.*Fire.*Takes 0.75×.*Grass/);
  expect(rows[1]).toMatch(/^2.*Water\/Ground.*0.125×/);
});

it('shows the opponent first', () => {
  render(<BattlePage />);
  const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
  expect(headings).toEqual(['Opponent', 'Your Pokémon']);
});

const isDisabled = (name: string): boolean =>
  screen.getByRole('button', { name }).hasAttribute('disabled');
const tryAttack = (name: string): void => {
  const attacks = within(yourSide()).getByRole('group', { name: 'Try attacks' });
  fireEvent.click(within(attacks).getByRole('button', { name }));
};
const rankingRows = (): readonly (string | null)[] =>
  within(screen.getByRole('list', { name: 'Team ranking' }))
    .getAllByRole('listitem')
    .map((row) => row.textContent);

describe('trying attacks on a team member', () => {
  const SAVED = [
    { ...EMPTY_PICK, type1: 'Fir', name: 'Blaze' },
    { ...EMPTY_PICK, type1: 'Nor', name: 'Plain', attacks: ['Wat'] },
  ] as const;

  beforeEach(() => {
    team.value = SAVED;
    battleRight.value = { ...EMPTY_PICK, type1: 'Gra' };
    render(<BattlePage />);
    fireEvent.click(option('Plain'));
  });

  it('starts from the saved attacks and leaves the team alone', () => {
    expect(within(yourSide()).getByRole('list', { name: 'Attacks used' }).textContent).toBe(
      'WaterNormal',
    );
    tryAttack('Fire');
    expect(listed('Your best attacks, used')).toEqual(['Fire']);
    expect(team.value).toBe(SAVED);
    expect(team.value).toEqual([SAVED[0], { ...SAVED[1], attacks: ['Wat'] }]);
  });

  it('counts in the ranking, which says so', () => {
    expect(rankingRows()[1]).not.toContain('trying other attacks');
    tryAttack('Fire');
    expect(rankingRows()[1]).toMatch(/Plain.*trying other attacks.*Deals 2×.*Fire/);
    expect(rankingRows()[0]).not.toContain('trying other attacks');
  });

  it('can take away a saved attack too', () => {
    tryAttack('Water');
    expect(within(yourSide()).getByRole('list', { name: 'Attacks used' }).textContent).toBe('Normal');
  });

  it('is kept for each member while switching, until reset', () => {
    tryAttack('Fire');
    fireEvent.click(option('Blaze'));
    expect(isDisabled('Reset attacks')).toBe(true);
    fireEvent.click(option('Plain'));
    expect(listed('Your best attacks, used')).toEqual(['Fire']);
    fireEvent.click(screen.getByRole('button', { name: 'Reset attacks' }));
    expect(listed('Your best attacks, used')).toEqual(['Normal']);
    expect(isDisabled('Reset attacks')).toBe(true);
  });

  it('is no longer a trial once the saved attacks are back', () => {
    tryAttack('Fire');
    tryAttack('Fire');
    expect(isDisabled('Reset attacks')).toBe(true);
  });

  it('is no longer a trial once the same attacks count again', () => {
    cleanup();
    team.value = [{ ...EMPTY_PICK, type1: 'Fir', type2: 'Gho', attacks: ['Fir', 'Gho', 'Gro', 'Psy'] }];
    render(<BattlePage />);
    fireEvent.click(option('Fire/Ghost'));
    tryAttack('Ice');
    expect(isDisabled('Save to team')).toBe(false);
    tryAttack('Ice');
    // Ghost made room for Ice, and fills its slot again.
    expect(isDisabled('Save to team')).toBe(true);
  });

  it('can be saved to the team, changing only that member', () => {
    expect(isDisabled('Save to team')).toBe(true);
    fireEvent.click(option('Blaze'));
    tryAttack('Ice');
    fireEvent.click(option('Plain'));
    tryAttack('Fire');
    fireEvent.click(screen.getByRole('button', { name: 'Save to team' }));
    expect(team.value).toEqual([SAVED[0], { ...SAVED[1], attacks: ['Wat', 'Fir'] }]);
    expect(screen.getByText('Saved to your team.')).toBeTruthy();
    expect(isDisabled('Save to team')).toBe(true);
    // The other member's trial goes on.
    expect(rankingRows()[0]).toMatch(/Blaze.*trying other attacks/);
    expect(rankingRows()[1]).not.toContain('trying other attacks');
    tryAttack('Fire');
    expect(screen.queryByText('Saved to your team.')).toBeNull();
  });

  it('is forgotten after leaving the page', () => {
    tryAttack('Fire');
    cleanup();
    render(<BattlePage />);
    expect(listed('Your best attacks, used')).toEqual(['Normal']);
  });
});

it('keeps the same button in place while choosing, so keyboard focus stays on it', () => {
  team.value = TEAM;
  render(<BattlePage />);
  const custom = option('Custom');
  custom.focus();
  fireEvent.click(custom);
  expect(document.activeElement).toBe(custom);
  fireEvent.click(option('Blaze'));
  expect(option('Custom')).toBe(custom);
});

it('holds the place of your Pokémon until one is chosen', () => {
  team.value = TEAM;
  render(<BattlePage />);
  expect(screen.getByText('Choose a Pokémon below')).toBeTruthy();
  fireEvent.click(option('Blaze'));
  expect(screen.queryByText('Choose a Pokémon below')).toBeNull();
});

it('picks a team member from the ranking, in step with the pills', () => {
  // The first member has no type, so ranking positions and team positions differ.
  team.value = [EMPTY_PICK, ...TEAM.slice(0, 2)];
  battleRight.value = { ...EMPTY_PICK, type1: 'Gra' };
  render(<BattlePage />);
  const ranked = (name: string): HTMLElement =>
    screen.getByRole('button', { name: `Battle with ${name}` });
  expect(ranked('Blaze').getAttribute('aria-pressed')).toBe('false');

  fireEvent.click(ranked('Blaze'));
  expect(battleMember.value).toBe(2);
  expect(ranked('Blaze').getAttribute('aria-pressed')).toBe('true');
  expect(option('Blaze').getAttribute('aria-pressed')).toBe('true');
  expect(within(region('With these attacks')).getByText('4×')).toBeTruthy();

  fireEvent.click(option('Water/Ground'));
  expect(ranked('Blaze').getAttribute('aria-pressed')).toBe('false');
  expect(ranked('Water/Ground').getAttribute('aria-pressed')).toBe('true');
});

it('puts the battle details above the ranking once a Pokémon is chosen', () => {
  team.value = TEAM;
  battleRight.value = { ...EMPTY_PICK, type1: 'Gra' };
  render(<BattlePage />);
  const sections = (): readonly (string | null)[] =>
    screen.getAllByRole('region').map((section) => within(section).getByRole('heading').textContent);
  expect(sections()).toEqual(['Your team against this opponent']);
  fireEvent.click(option('Blaze'));
  expect(sections()[0]).toBe('With these attacks');
  expect(sections().at(-1)).toBe('Your team against this opponent');
  expect(scrollIntoView).not.toHaveBeenCalled();
});

it('brings the details into view when picking from the ranking, keeping focus on the row', () => {
  team.value = TEAM;
  battleRight.value = { ...EMPTY_PICK, type1: 'Gra' };
  render(<BattlePage />);
  const row = screen.getByRole('button', { name: 'Battle with Blaze' });
  row.focus();
  fireEvent.click(row);
  expect(scrollIntoView).toHaveBeenCalledTimes(1);
  expect(document.activeElement).toBe(row);
});
