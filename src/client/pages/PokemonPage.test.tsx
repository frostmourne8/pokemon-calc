// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_GAME, findGame } from '../../shared/games';
import type { TeamMember } from '../state/picks';
import { chosenGame, cutoffs, includeDlc, pokemonMember, pokemonPick, resetPicks, chosenMaxLevel, team } from '../state/picks';
import { findByType, listed } from '../test-support';
import { PokemonPage } from './PokemonPage';

/** The controls are in the settings, outside the page. */
function setCutoffs(upper: number, lower: number): void {
  void act(() => {
    cutoffs.value = { upper, lower };
  });
}

beforeEach(resetPicks);
afterEach(cleanup);

it('asks for a Pokémon before showing results', () => {
  render(<PokemonPage />);
  expect(screen.getByText('Choose a Pokémon to see its matchups and attacks')).toBeTruthy();
  expect(screen.queryByRole('region', { name: 'Defences' })).toBeNull();
});

/** How many type combinations are good; the grid has those of two types twice. */
const good = (): number =>
  new Set(
    screen
      .queryAllByRole('button', { name: /: (very )?good \(/ })
      .map((square) => (square.getAttribute('aria-label') ?? '').split(':')[0]?.split('/').toSorted().join('/')),
  ).size;
const inGroup = (group: string, name: string | RegExp): HTMLElement =>
  within(screen.getByRole('group', { name: group })).getByRole('button', { name });

describe('finding by type', () => {
  it('lists every Pokémon with the type, those with only that first', () => {
    render(<PokemonPage />);
    findByType('Dragon');
    const names = screen
      .getAllByRole('button', { name: /^Choose / })
      .map((one) => (one.getAttribute('aria-label') ?? '').slice(7));
    expect(names).toContain('Garchomp');
    expect(names.indexOf('Dratini')).toBeLessThan(names.indexOf('Garchomp'));
    fireEvent.click(inGroup('Types', 'Ground'));
    expect(screen.queryByRole('button', { name: 'Choose Dratini' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Choose Garchomp' }));
    expect(pokemonPick.value.species).toBe(445);
    expect(screen.queryByRole('group', { name: 'Types' })).toBeNull();
  });

  it('only takes types that some Pokémon in the game has together', () => {
    render(<PokemonPage />);
    findByType('Normal');
    expect(inGroup('Types', 'Flying').hasAttribute('disabled')).toBe(false);
    expect(inGroup('Types', 'Ice').hasAttribute('disabled')).toBe(true);
    fireEvent.click(inGroup('Types', 'Normal'));
    expect(inGroup('Types', 'Ice').hasAttribute('disabled')).toBe(false);
    expect(screen.queryByRole('region', { name: 'Pokémon with these types' })).toBeNull();
  });

  it('leaves what is shown alone until one is chosen', () => {
    pokemonPick.value = { type1: 'Wat', type2: null, attacks: [] };
    render(<PokemonPage />);
    findByType('Fire');
    expect(listed('Good against')).toContain('Fire');
    fireEvent.click(screen.getByRole('button', { name: 'Find by type' }));
    expect(screen.queryByRole('group', { name: 'Types' })).toBeNull();
    expect(pokemonPick.value).toEqual({ type1: 'Wat', type2: null, attacks: [] });
  });
});

describe('a Pokémon made up from types, from an older save', () => {
  it('says how many good matchups each attack type would add, and counts them once it is chosen', () => {
    pokemonPick.value = { type1: 'Fir', type2: null, attacks: [] };
    cutoffs.value = { upper: 1, lower: 0.5 };
    render(<PokemonPage />);
    const before = good();
    const electric = inGroup('Attacks', /^Electric/);
    const added = Number(/adds (\d+)/.exec(electric.getAttribute('aria-label') ?? '')?.[1]);
    expect(added).toBeGreaterThan(0);
    fireEvent.click(electric);
    expect(good()).toBe(before + added);
    expect(pokemonPick.value.attacks).toEqual(['Ele']);
  });
});

it('grades only the combinations met by the max level', () => {
  pokemonPick.value = { type1: 'Fir', type2: null, attacks: [] };
  const squares = (): number => within(screen.getByRole('grid')).getAllByRole('button').length;
  render(<PokemonPage />);
  const before = squares();
  cleanup();
  chosenMaxLevel.value = 5;
  render(<PokemonPage />);
  expect(squares()).toBeLessThan(before);
  expect(screen.getByText(/you'd meet by level 5/)).toBeTruthy();
});

it('shows defences, leaving out empty groups', () => {
  pokemonPick.value = { type1: 'Wat', type2: 'Gro', attacks: [] };
  render(<PokemonPage />);
  expect(listed('4× damage')).toEqual(['Grass']);
  expect(listed('No damage')).toEqual(['Electric']);
  expect(screen.queryByRole('list', { name: '0.25× damage' })).toBeNull();
});

describe('common matchups', () => {
  /** The common squares graded so, each once. */
  const commonSquares = (grade: RegExp): readonly string[] => {
    const squares = within(screen.getByRole('grid')).getAllByRole('button', { name: grade });
    const common = squares.filter((square) => square.getAttribute('aria-description') === 'Common');
    return [...new Set(common.map((square) => (square.getAttribute('aria-label') ?? '').split(':')[0] ?? ''))].toSorted();
  };
  const inList = (name: string): readonly string[] =>
    listed(name).map((text) => (text ?? '').replace(' ', '/')).toSorted();

  it('are all of the good and bad ones in the grid, pairs too', () => {
    pokemonPick.value = { type1: 'Gra', type2: null, attacks: [] };
    render(<PokemonPage />);
    expect(inList('Good against')).toEqual(commonSquares(/: (very )?good \(/));
    expect(inList('Bad against')).toEqual(commonSquares(/: (very )?bad$/));
    expect(inList('Good against').some((name) => name.includes('/'))).toBe(true);
    expect(inList('Bad against').some((name) => name.includes('/'))).toBe(true);
  });

  it('are only those met by the max level', () => {
    pokemonPick.value = { type1: 'Gra', type2: null, attacks: [] };
    render(<PokemonPage />);
    const before = inList('Good against').length;
    void act(() => {
      chosenMaxLevel.value = 12;
    });
    expect(inList('Good against').length).toBeLessThan(before);
    expect(inList('Good against')).toEqual(commonSquares(/: (very )?good \(/));
  });

  it('choose their square in the grid', () => {
    pokemonPick.value = { type1: 'Fir', type2: null, attacks: [] };
    render(<PokemonPage />);
    const pill = within(screen.getByRole('list', { name: 'Good against' })).getByRole('button', { name: 'Choose Grass' });
    fireEvent.click(pill);
    expect(pill.getAttribute('aria-pressed')).toBe('true');
    const grid = within(screen.getByRole('grid'));
    expect(grid.getByRole('button', { name: 'Grass: good (balanced)' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(grid.getByRole('button', { name: 'Grass: good (balanced)' }));
    expect(pill.getAttribute('aria-pressed')).toBe('false');
  });
});

it('says None when a list is empty', () => {
  pokemonPick.value = { type1: 'Nor', type2: null, attacks: [] };
  render(<PokemonPage />);
  const matchups = screen.getByRole('region', { name: 'Common matchups' });
  expect(within(matchups).getAllByText('None')).toHaveLength(2);
});

it('grades the grid with the same cutoffs as the lists, as they change', () => {
  pokemonPick.value = { type1: 'Fir', type2: null, attacks: [] };
  render(<PokemonPage />);
  const grid = within(screen.getByRole('region', { name: 'Coverage' }));
  expect(listed('Good against')).toContain('Grass');
  expect(grid.getByRole('button', { name: 'Grass: good (balanced)' })).toBeTruthy();
  setCutoffs(4.5, 0.5);
  expect(screen.queryByRole('list', { name: 'Good against' })?.textContent ?? '').not.toContain('Grass');
  expect(grid.getByRole('button', { name: 'Grass: neutral' })).toBeTruthy();
  setCutoffs(4.5, 0);
  expect(grid.getByRole('button', { name: 'Water: neutral' })).toBeTruthy();
});

const BLAZE: TeamMember = { type1: 'Fir', type2: null, attacks: [], name: 'Blaze' };
const SPLASH: TeamMember = { type1: 'Wat', type2: null, attacks: [], name: 'Splash' };

describe('the team', () => {
  const WATER = { type1: 'Wat', type2: null, attacks: [] } as const;
  const chosen = (name: string): string | null => inGroup('Your team', name).getAttribute('aria-pressed');

  it('shows a chosen member', () => {
    pokemonPick.value = { type1: 'Gra', type2: null, attacks: [] };
    team.value = [BLAZE, SPLASH];
    render(<PokemonPage />);
    expect(listed('Good against')).toContain('Water');
    fireEvent.click(inGroup('Your team', 'Blaze'));
    expect(chosen('Blaze')).toBe('true');
    expect(listed('Good against')).toContain('Grass');
    expect(listed('Good against')).not.toContain('Water');
    expect(pokemonPick.value.type1).toBe('Gra');
  });

  it('tries attacks on a member without changing the team until they are saved', () => {
    team.value = [BLAZE];
    render(<PokemonPage />);
    fireEvent.click(inGroup('Your team', 'Blaze'));
    fireEvent.click(inGroup('Attacks', /^Electric/));
    expect(team.value).toEqual([BLAZE]);
    fireEvent.click(screen.getByRole('button', { name: 'Update' }));
    expect(team.value).toEqual([{ ...BLAZE, attacks: ['Ele'] }]);
    expect(screen.getByText('Updated on your team.')).toBeTruthy();
  });

  it('gets a new member while there is room', () => {
    team.value = [BLAZE];
    pokemonPick.value = { type1: 'Dra', type2: 'Gro', attacks: ['Fir'], species: 445 };
    render(<PokemonPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Add to team' }));
    expect(team.value).toEqual([BLAZE, { ...pokemonPick.value, name: 'Garchomp' }]);
    expect(chosen('Garchomp')).toBe('true');
    expect(screen.getByText('Added to your team.')).toBeTruthy();
    // It is a member now, so there is nothing left to add.
    expect(screen.queryByRole('button', { name: 'Add to team' })).toBeNull();
  });

  it('is updated, not added to, for a Pokémon that is on it already', () => {
    team.value = [BLAZE, { type1: 'Dra', type2: 'Gro', attacks: ['Fir'], species: 445, name: 'Chompy' }];
    pokemonPick.value = { type1: 'Dra', type2: 'Gro', attacks: [], species: 445 };
    render(<PokemonPage />);
    expect(chosen('Chompy')).toBe('true');
    expect(screen.queryByRole('button', { name: 'Add to team' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Replace a member' })).toBeNull();
    const update = screen.getByRole<HTMLButtonElement>('button', { name: 'Update' });
    expect(update.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Take out Fire' }));
    expect(update.disabled).toBe(false);
    fireEvent.click(update);
    expect(team.value[1]).toMatchObject({ name: 'Chompy', attacks: [] });
    expect(update.disabled).toBe(true);
  });

  it('only swaps members when it is full', () => {
    team.value = Array.from({ length: 6 }, (_, index) => ({ ...BLAZE, name: `Blaze ${index}` }));
    pokemonPick.value = WATER;
    render(<PokemonPage />);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Add to team' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Replace a member' }));
    fireEvent.click(screen.getByRole('button', { name: 'Replace Blaze 2' }));
    expect(team.value).toHaveLength(6);
    expect(team.value[2]).toEqual(WATER);
    expect(chosen('Water')).toBe('true');
    expect(screen.getByText('Took the place of Blaze 2.')).toBeTruthy();
  });
});

describe('replacing a member', () => {
  const NEXT = { type1: 'Dra', type2: 'Gro', attacks: ['Ice'] } as const;
  const start = (): void => {
    team.value = [BLAZE, SPLASH];
    pokemonPick.value = NEXT;
    render(<PokemonPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Replace a member' }));
  };
  const list = (): HTMLElement => screen.getByRole('region', { name: 'Replace a member' });
  const lost = (): number => screen.queryAllByRole('button', { name: /but not after the swap$/ }).length;

  it('shows the team in the grid, with what each swap would change', () => {
    start();
    expect(screen.getByRole('region', { name: 'Team coverage' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Coverage' })).toBeNull();
    expect(within(list()).getAllByRole('listitem')).toHaveLength(2);
    expect(within(list()).getByRole('button', { name: /^Blaze [+\u2212]?\d+ total, [+\u2212]?\d+ common$/ })).toBeTruthy();
    expect(lost()).toBe(0);
  });

  it('previews a swap that is pointed at or pressed, without changing the team', () => {
    start();
    const blaze = within(list()).getByRole('button', { name: /^Blaze/ });
    fireEvent.click(blaze);
    expect(blaze.getAttribute('aria-pressed')).toBe('true');
    expect(lost()).toBeGreaterThan(0);
    expect(team.value).toEqual([BLAZE, SPLASH]);
    fireEvent.click(blaze);
    expect(lost()).toBe(0);
    const row = within(list()).getAllByRole('listitem')[0] ?? blaze;
    fireEvent.mouseEnter(row);
    expect(lost()).toBeGreaterThan(0);
    fireEvent.mouseLeave(row);
    expect(lost()).toBe(0);
  });

  it('can be called off, and ends when a member is looked at', () => {
    start();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('region', { name: 'Replace a member' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Coverage' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Replace a member' }));
    fireEvent.click(inGroup('Your team', 'Splash'));
    expect(screen.queryByRole('region', { name: 'Team coverage' })).toBeNull();
  });

  it('counts attacks as they change', () => {
    cutoffs.value = { upper: 1.5, lower: 0.5 };
    start();
    const before = list().textContent;
    fireEvent.click(screen.getByRole('button', { name: 'Take out Ice' }));
    expect(list().textContent).not.toBe(before);
  });
});

it('is only about your own Pokémon', () => {
  render(<PokemonPage />);
  expect(screen.queryByRole('group', { name: 'View' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Opponent' })).toBeNull();
});

describe('a real Pokémon', () => {
  const CHARIZARD = 6;
  const choose = (game: string): void => {
    chosenGame.value = findGame(game) ?? DEFAULT_GAME;
    includeDlc.value = true;
    pokemonPick.value = { type1: 'Fir', type2: 'Fly', attacks: [], species: CHARIZARD };
  };
  const row = async (table: string, attack: string): Promise<readonly (string | null)[]> => {
    const rows = within(await screen.findByRole('table', { name: table, hidden: true }));
    const found = rows.getAllByRole('row', { hidden: true }).find((one) => one.textContent.includes(attack));
    return [...(found?.children ?? [])].map(({ textContent }) => textContent);
  };

  it('lists the attacks it learns, with what they do', async () => {
    choose('scarlet-violet');
    render(<PokemonPage />);
    expect(await row('By leveling up', 'Flare Blitz')).toEqual(['Lv. 62', 'Flare Blitz', '', 'Fire', '120 Atk', '15']);
    expect(await row('By leveling up', 'Growl')).toEqual(['Lv. 1', 'Growl', '', 'Normal', 'Status', '40']);
    expect(await row('From TMs', 'Flamethrower')).toEqual(['TM125', 'Flamethrower', '', 'Fire', '90 Sp. Atk', '15']);
    expect(screen.getAllByText('PP').length).toBeGreaterThan(0);
  });

  it('describes attacks when they are pointed at, chosen or not', async () => {
    choose('scarlet-violet');
    chosenMaxLevel.value = 30;
    render(<PokemonPage />);
    const table = within(await screen.findByRole('table', { name: 'By leveling up' }));
    const ember = table.getByRole('button', { name: /^Ember/ });
    expect(ember.getAttribute('aria-description')).toBe('10% chance to burn the target.');
    fireEvent.pointerEnter(ember.closest('tr') ?? ember, { pointerType: 'mouse' });
    expect(screen.getByRole('tooltip', { hidden: true }).textContent).toBe('10% chance to burn the target.');
    // Those that can't be chosen too.
    const late = table.getByRole<HTMLButtonElement>('button', { name: /^Flare Blitz/ });
    expect(late.disabled).toBe(true);
    fireEvent.pointerEnter(late.closest('tr') ?? late, { pointerType: 'mouse' });
    expect(screen.getByRole('tooltip', { hidden: true }).textContent).toMatch(/recoil/);
    const [slot] = screen.getByRole('list', { name: 'Attacks used' }).children;
    if (slot) fireEvent.pointerEnter(slot, { pointerType: 'mouse' });
    expect(screen.getByRole('tooltip', { hidden: true }).textContent).toBe(slot?.getAttribute('aria-description'));
  });

  it('shows cooldowns where there is no PP', async () => {
    choose('legends-za');
    render(<PokemonPage />);
    expect(await row('By leveling up', 'Ember')).toEqual(['Lv. 4', 'Ember', '', 'Fire', '40 Sp. Atk', '6 s']);
    expect(screen.queryByText('PP')).toBeNull();
  });

  it('opens what it learns by itself and tucks the rest away', async () => {
    choose('scarlet-violet');
    render(<PokemonPage />);
    const table = await screen.findByRole('table', { name: 'By leveling up' });
    expect(table.closest('details')?.open).toBe(true);
    const machines = screen.getByRole('table', { name: 'From TMs', hidden: true });
    expect(machines.closest('details')?.open).toBe(false);
  });

  it('shows base stats, as they are in the game', async () => {
    choose('gen-1');
    render(<PokemonPage />);
    const stats = within(await screen.findByRole('region', { name: 'Base stats' }));
    expect(stats.getByText('Special').parentElement?.textContent).toBe('Special85');
    expect(stats.getByText('Total').parentElement?.textContent).toBe('Total425');
  });

  it('is there for a team member too, and only for real ones', async () => {
    choose('scarlet-violet');
    team.value = [{ ...pokemonPick.value, name: 'Blaze' }, SPLASH];
    pokemonPick.value = { type1: 'Fir', type2: null, attacks: [] };
    render(<PokemonPage />);
    expect(screen.queryByRole('region', { name: 'Base stats' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Blaze' }));
    expect(await screen.findByRole('table', { name: 'By leveling up' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Splash' }));
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('adds an attack that is clicked, and says beforehand what it would add', async () => {
    choose('scarlet-violet');
    render(<PokemonPage />);
    const table = await screen.findByRole('table', { name: 'From TMs', hidden: true });
    const attack = (name: RegExp): HTMLElement => within(table).getByRole('button', { name, hidden: true });
    const before = good();
    const added = Number(/adds (\d+)/.exec(attack(/^Earthquake/).getAttribute('aria-label') ?? '')?.[1]);
    expect(added).toBeGreaterThan(0);

    fireEvent.click(attack(/^Earthquake/));
    expect(good()).toBe(before + added);
    expect(attack(/^Earthquake/).getAttribute('aria-pressed')).toBe('true');
    // Others of that type would add nothing now.
    expect(attack(/^Bulldoze/).getAttribute('aria-label')).toBe('Bulldoze');
    const used = within(screen.getByRole('region', { name: 'Attacks used' }));
    expect(used.getByText('Earthquake')).toBeTruthy();
    expect(used.getAllByRole('listitem')).toHaveLength(4);

    // Another of the type takes its place, and clicking that one again takes it out.
    fireEvent.click(attack(/^Bulldoze/));
    expect(used.queryByText('Earthquake')).toBeNull();
    expect(used.getByText('Bulldoze')).toBeTruthy();
    fireEvent.click(attack(/^Bulldoze/));
    expect(used.getByText('Free')).toBeTruthy();
  });

  it('starts with real attacks, any of which can be taken out', async () => {
    choose('scarlet-violet');
    render(<PokemonPage />);
    await screen.findByRole('table', { name: 'By leveling up' });
    const used = within(screen.getByRole('region', { name: 'Attacks used' }));
    const taken = (): readonly HTMLElement[] => used.queryAllByRole('button', { name: /^Take out/ });
    expect(taken()).toHaveLength(4);
    expect(used.getByText('Overheat')).toBeTruthy();
    expect(used.getByText('130 Sp. Atk')).toBeTruthy();
    // Just looking changes nothing.
    expect(pokemonPick.value.moveset).toBeUndefined();
    for (let left = 4; left > 0; left -= 1) for (const button of taken().slice(0, 1)) fireEvent.click(button);
    expect(used.getAllByText('Free')).toHaveLength(4);
    expect(good()).toBe(0);
  });

  it('fills the slots of a member that has no attacks saved, which are what it has on the team', async () => {
    choose('scarlet-violet');
    chosenMaxLevel.value = 9;
    const sprigatito: TeamMember = { type1: 'Gra', type2: null, attacks: [], species: 906, name: 'Sprigatito' };
    team.value = [sprigatito];
    pokemonMember.value = 0;
    render(<PokemonPage />);
    await screen.findByRole('table', { name: 'By leveling up' });
    const used = within(screen.getByRole('region', { name: 'Attacks used' }));
    const button = (name: string): HTMLButtonElement => screen.getByRole<HTMLButtonElement>('button', { name });
    for (const name of ['Leafage', 'Scratch', 'Bite', 'Tail Whip']) expect(used.getByText(name)).toBeTruthy();
    expect(team.value).toEqual([sprigatito]);
    expect(button('Reset attacks').disabled).toBe(true);
    expect(button('Update').disabled).toBe(true);
    // One taken out stays out.
    fireEvent.click(button('Take out Bite'));
    fireEvent.click(button('Update'));
    expect(team.value[0]?.attacks).toEqual(['Gra', 'Nor']);
    expect(team.value[0]?.moveset).toHaveLength(3);
    expect(screen.getByText('Updated on your team.')).toBeTruthy();
    expect(used.getByText('Free')).toBeTruthy();
    expect(button('Update').disabled).toBe(true);
  });

  it('asks for room when all four are of different types', async () => {
    choose('scarlet-violet');
    render(<PokemonPage />);
    const table = await screen.findByRole('table', { name: 'From TMs', hidden: true });
    const attack = (name: RegExp): HTMLButtonElement =>
      within(table).getByRole<HTMLButtonElement>('button', { name, hidden: true });
    // The attacks it starts with make way, until all four are ones that were chosen.
    for (const name of [/^Earthquake/, /^Dragon Claw/, /^Swords Dance/, /^Overheat/]) {
      expect(attack(name).disabled).toBe(false);
      if (attack(name).getAttribute('aria-pressed') !== 'true') fireEvent.click(attack(name));
    }
    fireEvent.click(attack(/^Shadow Claw/));
    expect(attack(/^Thunder Punch/).disabled).toBe(true);
    expect(attack(/^Bulldoze/).disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Take out Dragon Claw' }));
    expect(attack(/^Thunder Punch/).disabled).toBe(false);
  });

  it('puts its real attacks in the team, and tries others on it there', async () => {
    choose('scarlet-violet');
    render(<PokemonPage />);
    await screen.findByRole('table', { name: 'By leveling up' });
    fireEvent.click(screen.getByRole('button', { name: 'Add to team' }));
    const moves = (): readonly (string | null)[] => (team.value[0]?.moveset ?? []).map(({ name }) => name);
    const before = moves();
    expect(before).toHaveLength(4);
    const save = (): HTMLButtonElement => screen.getByRole<HTMLButtonElement>('button', { name: 'Update' });
    expect(save().disabled).toBe(true);
    const table = screen.getByRole('table', { name: 'From TMs', hidden: true });
    fireEvent.click(within(table).getByRole('button', { name: /^Flamethrower/, hidden: true }));
    expect(moves()).toEqual(before);
    fireEvent.click(save());
    expect(moves()).toContain('Flamethrower');
    expect(moves()).toHaveLength(4);
  });

  it('takes the place of a member with the attacks chosen for it', async () => {
    choose('scarlet-violet');
    team.value = [BLAZE, SPLASH];
    render(<PokemonPage />);
    const table = await screen.findByRole('table', { name: 'From TMs', hidden: true });
    fireEvent.click(within(table).getByRole('button', { name: /^Bulldoze/, hidden: true }));
    const moveset = pokemonPick.value.moveset;
    expect(moveset?.map(({ name }) => name)).toContain('Bulldoze');
    fireEvent.click(screen.getByRole('button', { name: 'Replace a member' }));
    fireEvent.click(screen.getByRole('button', { name: 'Replace Blaze' }));
    expect(team.value[0]).toMatchObject({ species: CHARIZARD, moveset });
    expect(team.value[1]).toEqual(SPLASH);
    expect(within(screen.getByRole('region', { name: 'Attacks used' })).getByText('Bulldoze')).toBeTruthy();
    expect(screen.getByText('Took the place of Blaze.')).toBeTruthy();
  });

  it('can have status moves too, which change nothing in the grid', async () => {
    choose('scarlet-violet');
    render(<PokemonPage />);
    const table = await screen.findByRole('table', { name: 'From TMs', hidden: true });
    const dance = within(table).getByRole('button', { name: 'Swords Dance', hidden: true });
    fireEvent.click(screen.getAllByRole('button', { name: /^Take out/ }).at(-1) ?? dance);
    const before = good();
    fireEvent.click(dance);
    expect(dance.getAttribute('aria-pressed')).toBe('true');
    const used = within(screen.getByRole('region', { name: 'Attacks used' }));
    expect(used.getByText('Swords Dance')).toBeTruthy();
    expect(used.getByText('Status')).toBeTruthy();
    expect(good()).toBe(before);
    fireEvent.click(screen.getByRole('button', { name: 'Add to team' }));
    expect(team.value[0]?.moveset?.map(({ name }) => name)).toContain('Swords Dance');
    expect(team.value[0]?.attacks).toHaveLength(3);
  });

  it('greys out attacks it learns after the max level, though one it has can be taken out', async () => {
    choose('scarlet-violet');
    render(<PokemonPage />);
    const table = await screen.findByRole('table', { name: 'By leveling up' });
    const attack = (name: RegExp): HTMLButtonElement => within(table).getByRole<HTMLButtonElement>('button', { name });
    fireEvent.click(attack(/^Flare Blitz/));
    expect(attack(/^Inferno/).disabled).toBe(false);
    await act(() => {
      chosenMaxLevel.value = 30;
    });
    expect(attack(/^Inferno/).disabled).toBe(true);
    expect(attack(/^Inferno/).getAttribute('aria-label')).toBe('Inferno, after the max level');
    expect(attack(/^Ember/).disabled).toBe(false);
    expect(attack(/^Flare Blitz/).disabled).toBe(false);
    fireEvent.click(attack(/^Flare Blitz/));
    expect(attack(/^Flare Blitz/).disabled).toBe(true);
    // Nobody knows when it gets a TM.
    const machines = within(screen.getByRole('table', { name: 'From TMs', hidden: true }));
    expect(machines.getByRole<HTMLButtonElement>('button', { name: /^Fire Blast/, hidden: true }).disabled).toBe(false);
  });

  it('promises nothing for those that do no damage by type', async () => {
    choose('gen-1');
    render(<PokemonPage />);
    const table = within(await screen.findByRole('table', { name: 'From TMs and HMs', hidden: true }));
    const offered = table.getAllByRole('button', { hidden: true }).map(({ textContent }) => textContent);
    expect(offered).toContain('Earthquake');
    expect(offered).toContain('Fire Blast');
    for (const name of ['Seismic Toss', 'Toxic']) {
      expect(offered).toContain(name);
      expect(table.getByRole('button', { name, hidden: true })).toBeTruthy();
    }
  });
});

describe('evolutions', () => {
  const line = (): readonly HTMLElement[] =>
    within(screen.getByRole('group', { name: 'Evolutions' })).getAllByRole('button');
  const label = (button: HTMLElement): string => button.getAttribute('aria-label') ?? '';
  const names = (): readonly (string | undefined)[] => line().map((one) => /^Show ([^,]+)/.exec(label(one))?.[1]);
  const current = (): readonly string[] =>
    line().filter((one) => one.getAttribute('aria-pressed') === 'true').map(label);
  const press = (name: RegExp): void => {
    fireEvent.click(screen.getByRole('button', { name }));
  };

  beforeEach(() => {
    chosenGame.value = findGame('scarlet-violet') ?? DEFAULT_GAME;
  });

  it('shows the whole line, and goes to the one that is pressed', () => {
    pokemonPick.value = { species: 444, type1: 'Dra', type2: 'Gro', attacks: [] };
    render(<PokemonPage />);
    expect(names()).toEqual(['Gible', 'Gabite', 'Garchomp']);
    expect(current()).toEqual([expect.stringContaining('Gabite')]);
    press(/^Show Garchomp/);
    expect(pokemonPick.value.species).toBe(445);
    expect(screen.getByText('Mach Pokémon')).toBeTruthy();
    expect(names()).toEqual(['Gible', 'Gabite', 'Garchomp']);
    expect(current()).toEqual([expect.stringContaining('Garchomp')]);
    press(/^Show Gible/);
    expect(pokemonPick.value.species).toBe(443);
  });

  it('leaves the team alone when it starts from a member', () => {
    const member: TeamMember = { species: 444, name: 'Chomps', type1: 'Dra', type2: 'Gro', attacks: [] };
    team.value = [member];
    pokemonMember.value = 0;
    render(<PokemonPage />);
    // It is shown already.
    press(/^Show Gabite/);
    expect(pokemonMember.value).toBe(0);
    press(/^Show Garchomp/);
    expect(pokemonMember.value).toBe('custom');
    expect(pokemonPick.value.species).toBe(445);
    expect(team.value).toEqual([member]);
  });

  it('has none for a Pokémon without any', () => {
    pokemonPick.value = { species: 132, type1: 'Nor', type2: null, attacks: [] };
    render(<PokemonPage />);
    expect(screen.getByText('Transform Pokémon')).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Evolutions' })).toBeNull();
  });
});
