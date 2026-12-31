// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { findGame, GAMES } from '../../shared/games';
import { loadAttacks } from '../pokedex/attacks';
import { commonPairings, findPokemon, linesWith, pairingsFor } from '../pokedex/pokedex';
import type { Pick } from '../state/picks';
import { chosenGame, cutoffs, EMPTY_PICK, game, includeDlc, pickPokemon, resetPicks, chosenMaxLevel, team } from '../state/picks';
import { findByName, findByType, listed, removeMember } from '../test-support';
import { TeamPage } from './TeamPage';

const FIRE: Pick = { ...EMPTY_PICK, type1: 'Fir' };
const WATER_GROUND: Pick = { ...EMPTY_PICK, type1: 'Wat', type2: 'Gro' };

beforeEach(async () => {
  resetPicks();
  await Promise.all(GAMES.map(loadAttacks));
  // The longer lists have more to go wrong.
  includeDlc.value = true;
});
afterEach(cleanup);

const button = (name: string): HTMLElement => screen.getByRole('button', { name });

it.each([
  ['nobody is on the team', []],
  ['nobody on it has a type', [EMPTY_PICK]],
])('shows a grid with nothing covered, and every common, when %s', (_, members) => {
  team.value = members;
  render(<TeamPage />);
  expect(screen.getByText(/^Covers 0 of 151 type combinations\.$/)).toBeTruthy();
  const squares = within(screen.getByRole('grid')).getAllByRole('button');
  expect(squares.every((square) => square.getAttribute('aria-label')?.endsWith(': not covered'))).toBe(true);
  expect(listed('Uncovered commons')).toHaveLength(commonPairings(game.value).size);
});

it('narrows the suggestions for a first Pokémon to those that cover a square', () => {
  render(<TeamPage />);
  const [square] = within(screen.getByRole('grid')).getAllByRole('button', { name: /^Water\/Ground:/ });
  if (square) fireEvent.click(square);
  expect(button('Clear chosen square')).toBeTruthy();
  const best = screen.getAllByRole('button', { name: /^Add .+, covers/ }).filter(({ className }) => className.includes('best'));
  expect(best.length).toBeGreaterThan(0);
  expect(best.some((element) => element.getAttribute('aria-label')?.includes("doesn't cover"))).toBe(false);
  const [first] = best;
  if (first) fireEvent.click(first);
  expect(team.value).toHaveLength(1);
  expect(screen.queryByRole('button', { name: 'Clear chosen square' })).toBeNull();
});

describe('with a max level', () => {
  const squares = (): readonly HTMLElement[] => within(screen.getByRole('grid')).getAllByRole('button');
  const uniques = (): string | null => screen.getByTitle(/^Squares that only/).textContent;

  it('counts only what can be met by then, leaving the rest blank', () => {
    includeDlc.value = false;
    team.value = [FIRE];
    render(<TeamPage />);
    expect(screen.getByText(/^Covers \d+ of 113 type combinations\.$/)).toBeTruthy();
    const [allSquares, allCommons, allUniques] = [squares().length, listed('Uncovered commons').length, uniques()];
    void act(() => {
      chosenMaxLevel.value = 15;
    });
    const met = pairingsFor(chosenGame.value, 15).length;
    expect(met).toBeLessThan(113);
    expect(screen.getByText(new RegExp(`^Covers \\d+ of ${met} type combinations you'd meet by level 15\\.$`))).toBeTruthy();
    expect(squares().length).toBeLessThan(allSquares);
    expect(listed('Uncovered commons').length).toBeLessThan(allCommons);
    expect(uniques()).not.toBe(allUniques);
    // The number of lines behind a square too.
    const [water] = screen.getAllByRole('button', { name: /^Water:/ });
    if (water) fireEvent.click(water);
    const lines = linesWith(['Wat'], chosenGame.value, 15);
    expect(lines).toBeLessThan(linesWith(['Wat'], chosenGame.value));
    expect(screen.getAllByRole('status').some(({ textContent }) => textContent.includes(`Common: ${lines} evolution lines`))).toBe(true);
  });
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

describe('adding a Pokémon', () => {
  const members = (): HTMLElement | null => screen.queryByRole('list', { name: 'Team members' });
  const find = (name: string): void => {
    fireEvent.input(screen.getByRole('combobox', { name: 'Search by name' }), { target: { value: name } });
    fireEvent.click(screen.getByRole('option', { name: new RegExp(`^${name}`) }));
  };

  it('takes the place of the team until it is added, or not', () => {
    team.value = [FIRE];
    render(<TeamPage />);
    fireEvent.click(button('Add Pokémon'));
    expect(members()).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'Search by name' }));
    expect(screen.queryByRole('button', { name: 'Add to team' })).toBeNull();
    fireEvent.click(button('Back to team'));
    expect(members()).toBeTruthy();
    expect(team.value).toEqual([FIRE]);
    expect(document.activeElement).toBe(button('Add Pokémon'));
  });

  it('finds a real one, picks its attacks and adds it with those', () => {
    team.value = [FIRE];
    render(<TeamPage />);
    fireEvent.click(button('Add Pokémon'));
    find('Garchomp');
    expect(screen.queryByRole('group', { name: 'Types' })).toBeNull();
    const before = listed('Attacks used');
    fireEvent.click(within(screen.getByRole('list', { name: 'Attacks used' })).getAllByRole('button')[3] ?? document.body);
    fireEvent.click(within(screen.getByRole('table', { name: 'From TMs' })).getByRole('button', { name: /^Fire Fang/ }));
    expect(listed('Attacks used')).not.toEqual(before);
    // Nothing is on the team yet, but the grid shows what it would fill.
    expect(team.value).toEqual([FIRE]);
    expect(screen.getAllByRole('button', { name: /: not covered, but would be by Garchomp/ }).length).toBeGreaterThan(0);
    fireEvent.click(button('Add to team'));
    expect(team.value[1]).toMatchObject({ species: 445, name: 'Garchomp' });
    expect(team.value[1]?.moveset?.at(-1)).toEqual({ type: 'Fir', name: 'Fire Fang' });
    expect(members()).toBeTruthy();
    expect(screen.queryByRole('button', { name: /but would be by/ })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: /^Garchomp ?\(/ }));
  });

  it('finds one by its types', () => {
    render(<TeamPage />);
    fireEvent.click(button('Add Pokémon'));
    findByType('Dragon', 'Ground');
    fireEvent.click(button('Choose Garchomp'));
    expect(screen.queryByRole('group', { name: 'Types' })).toBeNull();
    fireEvent.click(button('Add to team'));
    expect(team.value[0]?.species).toBe(445);
  });

  it('says what each attack would add to the team, as many as it then does', () => {
    cutoffs.value = { ...cutoffs.value, upper: 1.5 };
    team.value = [FIRE, WATER_GROUND];
    render(<TeamPage />);
    fireEvent.click(button('Add Pokémon'));
    findByName('Garchomp');
    const filling = (): number =>
      new Set(
        screen
          .queryAllByRole('button', { name: /but would be by/ })
          .map((one) => (one.getAttribute('aria-label') ?? '').replace(/:.*/, '').split('/').toSorted().join()),
      ).size;
    // Makes room for one.
    fireEvent.click(within(screen.getByRole('list', { name: 'Attacks used' })).getAllByRole('button')[0] ?? document.body);
    const attack = within(screen.getByRole('region', { name: 'Add a Pokémon' })).getAllByRole('button', { name: /adds \d+ good/ })[0];
    const more = Number(/adds (\d+) good/.exec(attack?.getAttribute('aria-label') ?? '')?.[1]);
    const before = filling();
    if (attack) fireEvent.click(attack);
    expect(filling() - before).toBe(more);
  });

  it('gives way to a suggestion that is chosen instead', () => {
    render(<TeamPage />);
    fireEvent.click(button('Add Pokémon'));
    const [first] = screen.getAllByRole('button', { name: /^Add .+, covers/ });
    if (first) fireEvent.click(first);
    expect(team.value).toHaveLength(1);
    expect(members()).toBeTruthy();
    // It doesn't start again when the team is as small as it was.
    removeMember(team.value[0]?.name ?? '');
    expect(members()).toBeTruthy();
  });
});

describe('editing a member', () => {
  it('is about its attacks and name, not which Pokémon it is', () => {
    const garchomp = findPokemon(445, game.value);
    if (!garchomp) throw new Error('No Garchomp');
    team.value = [{ ...pickPokemon(garchomp), name: 'Chompy' }, FIRE];
    render(<TeamPage />);
    fireEvent.click(button('Edit Chompy'));
    const editor = within(screen.getByRole('group', { name: 'Chompy' }));
    expect(screen.queryByRole('combobox', { name: 'Search by name' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Types' })).toBeNull();
    const [slot] = within(editor.getByRole('list', { name: 'Attacks used' })).getAllByRole('button');
    if (slot) fireEvent.click(slot);
    expect(team.value[0]?.moveset).toHaveLength(3);
    expect(team.value[0]?.moveset?.map(({ name }) => name)).not.toContain('Fire Fang');
    fireEvent.click(within(editor.getByRole('table', { name: 'From TMs' })).getByRole('button', { name: /^Fire Fang/ }));
    expect(team.value[0]?.moveset?.map(({ name }) => name)).toContain('Fire Fang');
    expect(team.value[0]).toMatchObject({ species: 445, name: 'Chompy' });
    fireEvent.click(button('Done with Chompy'));
    expect(screen.queryByRole('group', { name: 'Chompy' })).toBeNull();
    expect(screen.getByText('Fire Fang')).toBeTruthy();
    // A made-up one has attack types.
    fireEvent.click(button('Edit Pokémon 2'));
    expect(screen.queryByRole('group', { name: 'Types' })).toBeNull();
    fireEvent.click(within(screen.getByRole('group', { name: 'Attacks' })).getByRole('button', { name: /^Ice/ }));
    expect(team.value[1]).toEqual({ ...FIRE, attacks: ['Ice'] });
  });

  it('keeps the lists of attacks closed until they are opened', () => {
    const rockruff = findPokemon(744, game.value);
    if (!rockruff) throw new Error('No Rockruff');
    team.value = [pickPokemon(rockruff)];
    render(<TeamPage />);
    fireEvent.click(button('Edit Pokémon 1'));
    const sections = [...document.querySelectorAll('details')];
    expect(sections.length).toBeGreaterThan(1);
    expect(sections.some(({ open }) => open)).toBe(false);
    // Opening one closes the others.
    expect(new Set(sections.map((one) => one.getAttribute('name'))).size).toBe(1);
  });
});

it('asks before removing a member', () => {
  team.value = [FIRE, WATER_GROUND];
  render(<TeamPage />);
  fireEvent.click(button('Remove Pokémon 1'));
  expect(team.value).toHaveLength(2);
  // Where the button was, so that pressing it twice removes nothing.
  expect(document.activeElement).toBe(button('Keep Pokémon 1'));
  fireEvent.click(button('Keep Pokémon 1'));
  expect(document.activeElement).toBe(button('Remove Pokémon 1'));
  // Only one at a time.
  fireEvent.click(button('Remove Pokémon 1'));
  fireEvent.click(button('Remove Pokémon 2'));
  expect(screen.queryByRole('button', { name: 'Keep Pokémon 1' })).toBeNull();
  fireEvent.keyDown(button('Keep Pokémon 2'), { key: 'Escape' });
  expect(team.value).toHaveLength(2);
  removeMember('Pokémon 1');
  expect(team.value).toEqual([WATER_GROUND]);
  expect(button('Remove Pokémon 1')).toBeTruthy();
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
  removeMember('Pokémon 1');
  expect(team.value).toEqual([WATER_GROUND]);
  expect(screen.getByRole('group', { name: 'Pokémon 1' })).toBeTruthy();
});

it('lists the attacks of a member that is not being edited', () => {
  team.value = [FIRE];
  render(<TeamPage />);
  expect(listed('Attacks used')).toEqual(['Fire']);
});

it('names the real attacks of a real member', async () => {
  chosenGame.value = findGame('scarlet-violet') ?? chosenGame.value;
  const moveset = [{ type: 'Gro', name: 'Earthquake' }, { type: 'Fir', name: null }] as const;
  team.value = [{ type1: 'Dra', type2: 'Gro', attacks: ['Gro', 'Fir'], moveset, species: 445 }];
  render(<TeamPage />);
  expect(await screen.findByText('Earthquake')).toBeTruthy();
  // One that was only a type gets an attack it can have.
  expect(listed('Attacks used')).toHaveLength(2);
  expect(listed('Attacks used')).not.toContain('Fire');
  expect(team.value[0]?.moveset).toEqual(moveset);
});

it('describes the attacks of a real member when they are pointed at', async () => {
  chosenGame.value = findGame('scarlet-violet') ?? chosenGame.value;
  const moveset = [
    { type: 'Gro', name: 'Earthquake' },
    { type: 'Nor', name: 'Swords Dance', uncounted: true },
  ] as const;
  team.value = [{ type1: 'Dra', type2: 'Gro', attacks: ['Gro'], moveset, species: 445 }];
  render(<TeamPage />);
  const pointAt = (name: string): string | null => {
    fireEvent.pointerEnter(screen.getByText(name).closest('li') ?? document.body, { pointerType: 'mouse' });
    return screen.getByRole('tooltip', { hidden: true }).textContent;
  };
  await screen.findByText('Earthquake');
  expect(pointAt('Earthquake')).toMatch(/^Ground, 100 Atk.*Dig/);
  expect(pointAt('Swords Dance')).toMatch(/^Normal, Status.*Attack by 2.*Doesn't count for coverage/);
});

describe('at a max level', () => {
  const ROCKRUFF = { type1: 'Roc', type2: null, attacks: [], species: 744, name: 'Rockruff' } as const;

  it('covers only what the attacks of its members can', () => {
    chosenMaxLevel.value = 9;
    team.value = [ROCKRUFF];
    render(<TeamPage />);
    expect(listed('Attacks used')).toEqual(['Tackle', 'Leer', 'Sand Attack', 'Double Team']);
    expect(screen.queryAllByRole('button', { name: /covered by Rockruff/ })).toEqual([]);
    void act(() => {
      chosenMaxLevel.value = 12;
    });
    expect(listed('Attacks used')[0]).toBe('Rock Throw');
    expect(screen.queryAllByRole('button', { name: /covered by Rockruff/ }).length).toBeGreaterThan(0);
  });

  it('suggests no attack that comes later', () => {
    // Without a bonus for its own type, nothing that it can have reaches the usual cutoff.
    cutoffs.value = { ...cutoffs.value, upper: 2 };
    chosenMaxLevel.value = 9;
    team.value = [ROCKRUFF];
    render(<TeamPage />);
    fireEvent.click(screen.getByRole('tab', { name: 'Suggested attacks' }));
    const offers = (): readonly HTMLElement[] => screen.queryAllByRole('button', { name: /^Add .* to Rockruff/ });
    expect(offers().length).toBeGreaterThan(0);
    const later = /Rock (Throw|Tomb|Slide)|Stone Edge|Bite|Crunch/;
    expect(offers().filter((offer) => later.test(offer.getAttribute('aria-label') ?? ''))).toEqual([]);
  });

  it('suggests real attacks, those that have to be taught only as extra ones, and gives it just those', () => {
    cutoffs.value = { ...cutoffs.value, upper: 1.25 };
    chosenMaxLevel.value = 20;
    // So that Bite isn't there yet.
    const moveset = [{ type: 'Roc', name: 'Rock Throw' }] as const;
    team.value = [{ ...ROCKRUFF, attacks: ['Roc'], moveset }];
    render(<TeamPage />);
    fireEvent.click(screen.getByRole('tab', { name: 'Suggested attacks' }));
    const list = (): HTMLElement => screen.getByRole('list', { name: 'Attacks for Rockruff' });
    const offers = (): readonly HTMLElement[] => within(list()).getAllByRole('button');
    expect(list().textContent).toMatch(/TM\d+/);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Extra attacks' }));
    expect(list().textContent).not.toMatch(/TM\d+/);
    const bite = offers().find((offer) => offer.getAttribute('aria-label')?.startsWith('Add Bite to Rockruff'));
    expect(bite?.textContent).toContain('Lv. 20');
    if (bite) fireEvent.pointerEnter(bite, { pointerType: 'mouse' });
    expect(screen.getByRole('tooltip', { hidden: true }).textContent).toMatch(/Dark, 60 Atk.*flinch/);
    if (bite) fireEvent.click(bite);
    expect(team.value[0]?.moveset).toEqual([...moveset, { type: 'Dar', name: 'Bite' }]);
    expect(screen.getByText('Added Bite to Rockruff.')).toBeTruthy();
    expect(screen.queryByRole('tooltip', { hidden: true })).toBeNull();
  });
});

it('says what a suggested attack takes the place of, status moves too', async () => {
  chosenGame.value = findGame('scarlet-violet') ?? chosenGame.value;
  const status = ['Swords Dance', 'Protect', 'Rest'].map((name) => ({ type: 'Nor', name, uncounted: true }) as const);
  const moveset = [{ type: 'Dra', name: 'Dragon Claw' }, ...status] as const;
  team.value = [{ type1: 'Dra', type2: 'Gro', attacks: ['Dra'], moveset, species: 445 }];
  render(<TeamPage />);
  expect(await screen.findByText('Protect')).toBeTruthy();
  fireEvent.click(screen.getByRole('tab', { name: 'Suggested attacks' }));
  const [offer] = screen.getAllByRole('button', { name: /^Add .* instead of .*Rest/ });
  if (offer) fireEvent.click(offer);
  expect(team.value[0]?.attacks.length).toBeGreaterThan(1);
  expect(team.value[0]?.moveset).toHaveLength(4);
});

it('moves keyboard focus to the added member, even the sixth', () => {
  team.value = Array.from({ length: 5 }, () => FIRE);
  render(<TeamPage />);
  fireEvent.click(button('Add Pokémon'));
  findByName('Garchomp');
  fireEvent.click(button('Add to team'));
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: /^Garchomp ?\(/ }));
});

it('moves keyboard focus to a neighbour after removing, or to Add when none is left', () => {
  team.value = [FIRE, WATER_GROUND];
  render(<TeamPage />);
  removeMember('Pokémon 2');
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: /^Pokémon 1 ?\(/ }));
  removeMember('Pokémon 1');
  expect(document.activeElement).toBe(button('Add Pokémon'));
});

const isPressed = (name: string): boolean => button(name).getAttribute('aria-pressed') === 'true';

it('highlights what the selected members cover, one or several', () => {
  team.value = [FIRE, WATER_GROUND];
  render(<TeamPage />);
  fireEvent.click(button('Highlight Pokémon 2'));
  expect(isPressed('Highlight Pokémon 2')).toBe(true);
  expect(button('Electric: covered by Water/Ground, highlighted (defensive)')).toBeTruthy();
  expect(button('Grass: covered by Fire')).toBeTruthy();
  fireEvent.click(button('Highlight Pokémon 1'));
  expect(button('Grass: covered by Fire, highlighted')).toBeTruthy();
  fireEvent.click(button('Highlight Pokémon 2'));
  expect(button('Electric: covered by Water/Ground')).toBeTruthy();
});

it('marks the members that cover the chosen square', () => {
  // The one without a type keeps its place, but covers nothing.
  team.value = [EMPTY_PICK, FIRE, WATER_GROUND];
  render(<TeamPage />);
  const marked = (): readonly (string | undefined)[] =>
    [...screen.getByRole('list', { name: 'Team members' }).children]
      .filter(({ className }) => className.includes('covering'))
      .map((member) => member.querySelector('h2')?.textContent.replace(/ \(.*/, ''));
  expect(marked()).toEqual([]);
  fireEvent.click(button('Steel: covered by Fire, Water/Ground'));
  expect(marked()).toEqual(['Pokémon 2', 'Pokémon 3']);
  const [electric] = screen.getAllByRole('button', { name: 'Electric: covered by Water/Ground' });
  if (electric) fireEvent.click(electric);
  expect(marked()).toEqual(['Pokémon 3']);
  // Nobody covers these.
  fireEvent.click(button('Choose Water'));
  expect(marked()).toEqual([]);
  // It follows the cutoffs, as the grid does.
  if (electric) fireEvent.click(electric);
  void act(() => {
    cutoffs.value = { upper: 0.5, lower: 0 };
  });
  expect(marked()).toEqual(['Pokémon 2', 'Pokémon 3']);
  fireEvent.click(button('Clear chosen square'));
  expect(marked()).toEqual([]);
});

it('highlights from the types, also while editing', () => {
  team.value = [FIRE];
  render(<TeamPage />);
  fireEvent.click(button('Highlight Pokémon 1'));
  expect(isPressed('Highlight Pokémon 1')).toBe(true);
  fireEvent.click(button('Edit Pokémon 1'));
  fireEvent.click(button('Highlight Pokémon 1'));
  expect(isPressed('Highlight Pokémon 1')).toBe(false);
  // The name is on the colours of its types, which aren't written out as well.
  const members = within(screen.getByRole('list', { name: 'Team members' }));
  expect(members.getAllByRole('heading')[0]?.textContent).toBe('Pokémon 1 (Fire)');
  expect(screen.queryByTestId('type-callout')).toBeNull();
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

describe('pointing at a member', () => {
  const box = (name: string): HTMLElement => button(`Highlight ${name}`).parentElement ?? document.body;
  const point = (name: string, pointerType = 'mouse'): void => {
    fireEvent.pointerEnter(box(name), { pointerType });
  };
  const leave = (name: string): void => {
    fireEvent.pointerLeave(box(name), { pointerType: 'mouse' });
  };
  const highlightedSquares = (): readonly HTMLElement[] => screen.queryAllByRole('button', { name: /, highlighted/ });

  beforeEach(() => {
    team.value = [FIRE, WATER_GROUND];
    render(<TeamPage />);
  });

  it('highlights what it covers for as long as that lasts, without selecting it', () => {
    point('Pokémon 2');
    expect(button('Electric: covered by Water/Ground, highlighted (defensive)')).toBeTruthy();
    expect(isPressed('Highlight Pokémon 2')).toBe(false);
    leave('Pokémon 2');
    expect(highlightedSquares()).toEqual([]);
  });

  it('shows it alone, then those that are selected again', () => {
    fireEvent.click(button('Highlight Pokémon 1'));
    point('Pokémon 2');
    expect(button('Grass: covered by Fire')).toBeTruthy();
    expect(button('Electric: covered by Water/Ground, highlighted (defensive)')).toBeTruthy();
    leave('Pokémon 2');
    expect(button('Grass: covered by Fire, highlighted (balanced)')).toBeTruthy();
    expect(button('Electric: covered by Water/Ground')).toBeTruthy();
  });

  it('shows what a click selects right away', () => {
    fireEvent.click(button('Highlight Pokémon 1'));
    point('Pokémon 2');
    fireEvent.click(button('Highlight Pokémon 2'));
    expect(button('Grass: covered by Fire, highlighted')).toBeTruthy();
    fireEvent.click(button('Highlight Pokémon 1'));
    fireEvent.click(button('Highlight Pokémon 2'));
    expect(highlightedSquares()).toEqual([]);
  });

  it('takes a mouse, since a tap would leave it on', () => {
    point('Pokémon 2', 'touch');
    expect(highlightedSquares()).toEqual([]);
  });

  it('is over once it is removed', () => {
    point('Pokémon 2');
    removeMember('Pokémon 2');
    expect(highlightedSquares()).toEqual([]);
    point('Pokémon 1');
    removeMember('Pokémon 1');
    expect(highlightedSquares()).toEqual([]);
  });
});

it('keeps the same members highlighted when another is removed', () => {
  team.value = [FIRE, WATER_GROUND];
  render(<TeamPage />);
  fireEvent.click(button('Highlight Pokémon 2'));
  removeMember('Pokémon 1');
  expect(isPressed('Highlight Pokémon 1')).toBe(true);
  removeMember('Pokémon 1');
  fireEvent.click(button('Add Pokémon'));
  findByName('Garchomp');
  fireEvent.click(button('Add to team'));
  expect(isPressed('Highlight Garchomp')).toBe(false);
});

it('cannot highlight a member that has no type', () => {
  team.value = [EMPTY_PICK, FIRE];
  render(<TeamPage />);
  expect(screen.queryByRole('button', { name: 'Highlight Pokémon 1' })).toBeNull();
  expect(screen.queryByText(/ highlighted$/)).toBeNull();
  fireEvent.click(button('Highlight Pokémon 2'));
  expect(button('Steel: covered by Fire, highlighted (balanced)')).toBeTruthy();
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
  expect(screen.getByRole('heading', { name: /^Blaze ?\(/ })).toBeTruthy();
  expect(button('Grass: covered by Blaze')).toBeTruthy();
  fireEvent.click(button('Highlight Blaze'));
  expect(button('Steel: covered by Water/Ground, Blaze, highlighted (balanced)')).toBeTruthy();
});

it('goes back to the numbered name when the name is cleared or blank', () => {
  team.value = [{ ...FIRE, name: 'Blaze' }];
  render(<TeamPage />);
  fireEvent.click(button('Edit Blaze'));
  typeName('   ');
  expect(screen.getByRole('heading', { name: /^Pokémon 1 ?\(/ })).toBeTruthy();
  expect(button('Grass: covered by Fire')).toBeTruthy();
});

it('keeps the name when attacks change and when another member is removed', () => {
  team.value = [WATER_GROUND, { ...FIRE, name: 'Blaze' }];
  render(<TeamPage />);
  fireEvent.click(button('Edit Blaze'));
  fireEvent.click(within(screen.getByRole('group', { name: 'Attacks' })).getByRole('button', { name: /^Ice/ }));
  removeMember('Pokémon 1');
  expect(team.value).toEqual([{ ...FIRE, attacks: ['Ice'], name: 'Blaze' }]);
  expect(screen.getByRole('heading', { name: /^Blaze ?\(/ })).toBeTruthy();
});
