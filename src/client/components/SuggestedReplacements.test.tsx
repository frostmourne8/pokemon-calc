// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_GAME, findGame } from '../../shared/games';
import { loadAttacks } from '../pokedex/attacks';
import { pokedexFor } from '../pokedex/pokedex';
import { TeamPage } from '../pages/TeamPage';
import type { TeamMember } from '../state/picks';
import { caught } from '../state/caught';
import { chosenGame, chosenMaxLevel, coverageSquare, EMPTY_PICK, pickPokemon, resetPicks, suggestCaught, team } from '../state/picks';

const GAME = findGame('scarlet-violet') ?? DEFAULT_GAME;
const NAMES = ['Corviknight', 'Salazzle', 'Azumarill', 'Garchomp', 'Pawniard', 'Ampharos'];

function member(name: string): TeamMember {
  const entry = pokedexFor(GAME).find((known) => known.name === name);
  if (!entry) throw new Error(`No ${name}`);
  return { ...pickPokemon(entry), name };
}

beforeEach(async () => {
  // Not in jsdom.
  Element.prototype.scrollIntoView = vi.fn();
  await loadAttacks(GAME);
  resetPicks();
  chosenGame.value = GAME;
  team.value = NAMES.map(member);
  render(<TeamPage />);
});
afterEach(() => {
  cleanup();
  resetPicks();
  caught.value = {};
});

const boxes = (): readonly HTMLElement[] =>
  within(screen.getByRole('list', { name: 'Suggested replacements' })).getAllByRole('button', { name: /^Swap in / });
const boxesOrNone = (): readonly HTMLElement[] => screen.queryAllByRole('button', { name: /^Swap in / });
const labelOf = (element: Element | null | undefined): string => element?.getAttribute('aria-label') ?? '';
const newcomer = (element: HTMLElement | undefined): string => /^Swap in ([^,]+)/.exec(labelOf(element))?.[1] ?? '';
const total = (element: HTMLElement | undefined): number => Number(/ \+(\d+) total/.exec(labelOf(element))?.[1]);
const best = (): HTMLElement => {
  const [first] = boxes().toSorted((a, b) => (total(b) || 0) - (total(a) || 0));
  if (!first) throw new Error('Nobody');
  return first;
};
const members = (): readonly HTMLElement[] =>
  within(screen.getByRole('list', { name: 'Team members' }))
    .getAllByRole('listitem')
    .filter((item) => item.querySelector('h2'));
/** What replacing each would do, or its unique count. */
const counts = (): readonly string[] =>
  members().map((item) => /[+\u2212]\d+ total|\d+ unique/.exec(item.textContent)?.[0] ?? '');
const leavers = (): readonly HTMLElement[] => screen.queryAllByRole('button', { name: /^Replace .+ with / });
const prompt = (): HTMLElement | null => screen.queryByText(/^Who makes way for/);
const point = (element: HTMLElement): void => {
  fireEvent.pointerEnter(element, { pointerType: 'mouse' });
};
const covered = (): number => Number(/^Covers (\d+)/.exec(screen.getByText(/^Covers \d+ of/).textContent)?.[1]);
const names = (): readonly (string | undefined)[] => team.value.map(({ name }) => name);
/** What the swap in the grid adds up to. */
const change = (): number => {
  const keys = (name: RegExp): number =>
    new Set(
      within(screen.getByRole('grid'))
        .queryAllByRole('button', { name })
        .map((square) => labelOf(square).replace(/:.*/, '').split('/').toSorted().join()),
    ).size;
  return keys(/but would be by/) - keys(/but not after the swap/);
};

it('lists newcomers, the best first, with who each could replace', () => {
  const [line] = within(screen.getByRole('list', { name: 'Suggested replacements' })).getAllByRole('listitem');
  expect(line?.contains(best())).toBe(true);
  expect(line?.textContent).toMatch(/Covers.*total matchups.*Replaces.*\+\d+.*Gains.*\d+ matchups?.*Loses/);
});

it('names no more than the three best to replace', () => {
  // Without a type nothing is lost, so all of these are worth replacing.
  void act(() => {
    team.value = [member('Corviknight'), ...Array.from({ length: 5 }, () => EMPTY_PICK)];
  });
  point(best());
  expect(counts().filter((count) => /^\+[1-9]/.test(count)).length).toBeGreaterThan(3);
  const [row] = screen.getAllByRole('list', { name: /^Who .+ could replace$/ });
  expect(row?.children).toHaveLength(3);
});

it('shows in the team what replacing each would do, and the best swap in the grid, while one is pointed at', () => {
  expect(counts().every((count) => count.endsWith('unique'))).toBe(true);
  point(best());
  expect(counts().every((count) => count.endsWith('total'))).toBe(true);
  expect(counts()).toContain(`+${total(best())} total`);
  expect(change()).toBe(total(best()));
  // It takes a press to go on.
  expect(leavers()).toEqual([]);
  expect(prompt()).toBeNull();
  fireEvent.pointerLeave(best());
  expect(counts().every((count) => count.endsWith('unique'))).toBe(true);
  expect(change()).toBe(0);
});

it('shows the swap for whoever is pointed at among those it could replace', () => {
  const rows = screen.getAllByRole('list', { name: /^Who .+ could replace$/ });
  const inRow = (row: HTMLElement | undefined): readonly HTMLElement[] => (row ? within(row).getAllByRole('listitem') : []);
  const gain = (item: HTMLElement): number => Number(/\+(\d+)$/.exec(item.textContent)?.[1]);
  const mine = inRow(rows.find((row) => row.getAttribute('aria-label') === `Who ${newcomer(best())} could replace`));
  expect(new Set(mine.map(gain)).size).toBeGreaterThan(1);
  for (const item of mine) {
    point(item);
    expect(change()).toBe(gain(item));
    expect(counts().every((count) => count.endsWith('total'))).toBe(true);
    fireEvent.pointerLeave(item);
    expect(change()).toBe(0);
  }
  // The same once it is chosen, but not for another newcomer.
  fireEvent.click(best());
  for (const item of mine) {
    point(item);
    expect(change()).toBe(gain(item));
    fireEvent.pointerLeave(item);
    expect(change()).toBe(total(best()));
  }
  const other = rows.flatMap((row) => inRow(row)).find((item) => !mine.includes(item) && gain(item) !== total(best()));
  if (!other) throw new Error('No other');
  point(other);
  expect(change()).toBe(total(best()));
});

describe('with only caught on', () => {
  const have = (...names: readonly string[]): void => {
    void act(() => {
      caught.value = { [GAME.id]: names.map((name) => member(name).species ?? 0) };
      suggestCaught.value = true;
    });
  };
  /** The best of each line. */
  const suggested = (): readonly string[] =>
    screen.queryAllByRole('list', { name: /^Who .+ could replace$/ }).map((row) => /^Who (.+) could/.exec(labelOf(row))?.[1] ?? '');

  it('suggests what those you caught evolve into', () => {
    have('Cacnea');
    expect(suggested()).toEqual(['Cacturne']);
    expect(labelOf(best())).toContain("not caught, but evolves from one you've caught");
  });

  it('looks more than one evolution ahead', () => {
    have('Sprigatito');
    expect(suggested()).toEqual(['Meowscarada']);
  });

  it('suggests nothing that it evolved from, or that only shares its line', () => {
    have('Vaporeon');
    expect(suggested().filter((name) => name !== 'Vaporeon')).toEqual([]);
    for (const box of boxesOrNone().filter((one) => newcomer(one) !== 'Vaporeon')) {
      expect(labelOf(box)).toMatch(/, not caught(,|$)/);
      expect(labelOf(box)).not.toContain('but evolves');
    }
  });

  it('leaves out evolutions above the max level', () => {
    have('Cacnea');
    void act(() => {
      chosenMaxLevel.value = 31;
    });
    expect(suggested()).not.toContain('Cacturne');
  });
});

describe('pressing one of those it could replace', () => {
  const row = (): readonly HTMLElement[] => {
    const list = screen.getByRole('list', { name: `Who ${newcomer(best())} could replace` });
    return within(list).getAllByRole('button', { name: /^Swap .+ for / });
  };
  const second = (): HTMLElement => row()[1] ?? document.body;
  const button = (name: string): HTMLElement => screen.getByRole('button', { name });

  it('asks first, and shows that swap until it is answered', () => {
    const gain = total(second());
    const name = newcomer(best());
    const out = /^Swap (.+) for /.exec(labelOf(second()))?.[1] ?? '';
    const before = covered();
    fireEvent.click(second());
    expect(names()).toEqual(NAMES);
    expect(change()).toBe(gain);
    expect(document.activeElement).toBe(button(`Keep ${out}`));
    // Another can be looked at meanwhile.
    point(best());
    expect(change()).toBe(total(best()));
    fireEvent.pointerLeave(best());
    expect(change()).toBe(gain);
    // The second half of a double click isn't an answer.
    fireEvent.click(button(`Yes, replace ${out} with ${name}`), { detail: 2 });
    expect(names()).toEqual(NAMES);
    fireEvent.click(button(`Yes, replace ${out} with ${name}`), { detail: 1 });
    expect(names()).toEqual(NAMES.map((one) => (one === out ? name : one)));
    expect(covered()).toBe(before + gain);
    expect(screen.getAllByText(`Replaced ${out} with ${name}.`)).toHaveLength(1);
    expect(change()).toBe(0);
  });

  it('says what that swap gains and loses, not the best one', () => {
    const net = (): number => {
      const text = screen.getByRole('group', { name: /^Replace .+ with .+\?$/ }).closest('li')?.textContent ?? '';
      const count = (label: string): number => Number(new RegExp(`${label} (\\d+)`).exec(text)?.[1] ?? 0);
      return count('Gains') - count('Loses');
    };
    const gain = total(second());
    expect(gain).not.toBe(total(best()));
    fireEvent.click(second());
    expect(net()).toBe(gain);
  });

  it.each([
    ['Cancel', () => fireEvent.click(screen.getByRole('button', { name: /^Keep / }))],
    ['Escape', () => fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })],
  ])('changes nothing after %s, and goes back to it', (_, cancel) => {
    const label = labelOf(second());
    fireEvent.click(second());
    cancel();
    expect(screen.queryByRole('button', { name: /^Yes, replace/ })).toBeNull();
    expect(labelOf(document.activeElement)).toBe(label);
    fireEvent.blur(document.activeElement ?? document.body);
    expect(change()).toBe(0);
    expect(names()).toEqual(NAMES);
  });

  it('takes the place of the question in the team, and the other way round', () => {
    fireEvent.click(best());
    expect(prompt()).toBeTruthy();
    fireEvent.click(second());
    expect(prompt()).toBeNull();
    fireEvent.click(best());
    expect(screen.queryByRole('button', { name: /^Yes, replace/ })).toBeNull();
    expect(prompt()).toBeTruthy();
  });

  it('is off when the list changes', () => {
    fireEvent.click(second());
    fireEvent.click(screen.getByRole('button', { name: 'Common' }));
    expect(screen.queryByRole('button', { name: /^Yes, replace/ })).toBeNull();
    expect(change()).toBe(0);
  });
});

it('stays with the one that is pressed, and asks who makes way', () => {
  const box = best();
  point(box);
  fireEvent.click(box);
  fireEvent.pointerLeave(box);
  expect(prompt()?.textContent).toBe(`Who makes way for ${newcomer(box)}?`);
  expect(box.getAttribute('aria-pressed')).toBe('true');
  expect(change()).toBe(total(box));
  // Only those that are worth it can be chosen, of whom the best has the focus.
  expect(leavers()).toHaveLength(counts().filter((count) => count.startsWith('+') && !count.startsWith('+0')).length);
  expect(leavers()).toContain(document.activeElement);
  expect(total(document.activeElement as HTMLElement)).toBe(total(box));
  // Pointing at others changes nothing now.
  const other = boxes().find((one) => newcomer(one) !== newcomer(box));
  if (other) point(other);
  expect(change()).toBe(total(box));
});

it('shows the swap for a member that is pointed at', () => {
  fireEvent.click(best());
  for (const leaver of leavers()) {
    point(leaver.parentElement ?? leaver);
    expect(change()).toBe(total(leaver));
    fireEvent.pointerLeave(leaver.parentElement ?? leaver);
  }
  expect(leavers().length).toBeGreaterThan(1);
});

it('puts the newcomer in the place of the member that is chosen, for what it said', () => {
  const before = covered();
  const box = best();
  const name = newcomer(box);
  fireEvent.click(box);
  // Not the best one, whose attacks for it can differ.
  const leaver = leavers().find((one) => total(one) !== total(box)) ?? leavers()[0];
  const gain = total(leaver);
  const out = /^Replace (.+) with /.exec(labelOf(leaver))?.[1] ?? '';
  if (leaver) fireEvent.click(leaver);
  expect(names()).toEqual(NAMES.map((one) => (one === out ? name : one)));
  expect(covered()).toBe(before + gain);
  expect(screen.getByText(`Replaced ${out} with ${name}.`)).toBeTruthy();
  expect(prompt()).toBeNull();
  expect(document.activeElement?.textContent).toContain(name);
  expect(counts().every((count) => count.endsWith('unique'))).toBe(true);
});

it.each([
  ['Escape', () => fireEvent.keyDown(document.body, { key: 'Escape' })],
  ['Cancel', () => fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))],
  ['pressing it again', () => fireEvent.click(best())],
  ['a change to the team', () => act(() => {
    team.value = [...team.value.slice(1), member('Gengar')];
  })],
  ['another tab', () => fireEvent.click(screen.getByRole('tab', { name: 'Suggested attacks' }))],
])('lets go with %s', (_, letGo) => {
  fireEvent.click(best());
  expect(prompt()).toBeTruthy();
  void letGo();
  expect(prompt()).toBeNull();
  expect(leavers()).toEqual([]);
  expect(change()).toBe(0);
});

it('keeps to the one that was chosen when the list is narrowed', () => {
  const name = newcomer(best());
  fireEvent.click(best());
  void act(() => {
    coverageSquare.value = 'Wat';
  });
  expect(prompt()?.textContent).toContain(name);
  expect(screen.getByText('Covering')).toBeTruthy();
});

it('goes back to teammates once someone is removed', () => {
  void act(() => {
    team.value = team.value.slice(1);
  });
  expect(screen.getByRole('tab', { name: 'Suggested teammates' })).toBeTruthy();
  expect(screen.queryByRole('list', { name: 'Suggested replacements' })).toBeNull();
});
