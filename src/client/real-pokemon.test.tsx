// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { findGame, GAMES, mainGameOf, withDlc } from '../shared/games';
import { toType } from '../shared/types';
import { GameSelect } from './components/GameSelect';
import { BattlePage } from './pages/BattlePage';
import { ChartPage } from './pages/ChartPage';
import { PokemonPage } from './pages/PokemonPage';
import { TeamPage } from './pages/TeamPage';
import { findByName, findByType } from './test-support';
import { attackDetails, loadAttacks } from './pokedex/attacks';
import { gameAttacks } from './state/pick-attacks';
import { inFamilies, pokedexFor } from './pokedex/pokedex';
import {
  game,
  battleRight,
  cutoffs,
  EMPTY_PICK,
  chosenGame,
  pokemonMember,
  pokemonPick,
  includeDlc,
  resetPicks,
  team,
} from './state/picks';

beforeEach(async () => {
  resetPicks();
  await Promise.all(GAMES.map(loadAttacks));
  // The longer lists have more to go wrong.
  includeDlc.value = true;
});
afterEach(cleanup);

const GARCHOMP = { type1: 'Dra', type2: 'Gro', attacks: [], species: 445 } as const;

const button = (name: string | RegExp): HTMLElement => screen.getByRole('button', { name });

function search(text: string, within_: HTMLElement = document.body): HTMLElement {
  const box = within(within_).getByRole('combobox', { name: 'Search by name' });
  fireEvent.input(box, { target: { value: text } });
  return box;
}

function buttonsIn(group: string): readonly (string | null)[] {
  return within(screen.getByRole('group', { name: group }))
    .getAllByRole('button')
    .map((element) => element.textContent);
}

describe('searching by name', () => {
  it('sets the types and name', () => {
    render(<PokemonPage />);
    search('garch');
    fireEvent.click(screen.getByRole('option', { name: /^Garchomp/ }));
    expect(pokemonPick.value).toEqual(GARCHOMP);
    expect(screen.getByRole<HTMLInputElement>('combobox', { name: 'Search by name' }).value).toBe('Garchomp');
  });

  it('works from the keyboard', () => {
    render(<BattlePage />);
    const opponent = screen.getByRole('group', { name: 'Opponent' });
    const box = search('char', opponent);
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    const second = screen.getAllByRole('option')[1];
    expect(second?.getAttribute('aria-selected')).toBe('true');
    expect(box.getAttribute('aria-activedescendant')).toBe(second?.id);
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(battleRight.value.species).toBe(5);
    search('pika', opponent);
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(battleRight.value.species).toBe(5);
  });

  it('says when nothing matches, and finds only the game in use', () => {
    chosenGame.value = mainGameOf(3);
    render(<PokemonPage />);
    search('garchomp');
    expect(screen.getByText('No Pokémon in Gen 3 has that in its name.')).toBeTruthy();
  });
});

describe('matching Pokémon', () => {
  it('lists families with the chosen types, and chooses one', () => {
    render(<PokemonPage />);
    findByType('Ground', 'Dragon');
    const panel = screen.getByRole('region', { name: 'Pokémon with these types' });
    const row = within(panel)
      .getAllByRole('listitem')
      .find((item) => item.textContent.includes('Garchomp'));
    expect(row?.textContent).toMatch(/Gible.*Gabite.*Garchomp/);
    fireEvent.click(button('Choose Garchomp'));
    expect(pokemonPick.value).toEqual(GARCHOMP);
  });

  it('shows those with the type, each with the rest of its line tucked away', () => {
    render(<PokemonPage />);
    findByType('Grass');
    const panel = within(screen.getByRole('region', { name: 'Pokémon with these types' }));
    const names = (): readonly string[] =>
      panel.getAllByRole('button', { name: /^Choose / }).map((one) => (one.getAttribute('aria-label') ?? '').slice(7));
    const grass = pokedexFor(game.value).filter(({ types }) => types.includes('Gra')).map(({ name }) => name);
    expect(names().toSorted()).toEqual(grass.toSorted());
    expect(names()).toContain('Leafeon');
    fireEvent.click(panel.getByRole('button', { name: "The rest of Leafeon's line" }));
    expect(names()).toContain('Eevee');
    expect(names()).toContain('Umbreon');
    fireEvent.click(panel.getByRole('button', { name: 'Choose Umbreon' }));
    expect(pokemonPick.value.type1).toBe('Dar');
  });

  it('leaves the team alone when a member is shown', () => {
    team.value = [{ type1: 'Gro', type2: 'Dra', attacks: [] }];
    pokemonMember.value = 0;
    render(<PokemonPage />);
    findByType('Ground', 'Dragon');
    fireEvent.click(button('Choose Garchomp'));
    expect(team.value[0]?.species).toBeUndefined();
    expect([pokemonMember.value, pokemonPick.value]).toEqual(['custom', GARCHOMP]);
  });
});

describe('suggested teammates', () => {
  const covered = (): number =>
    Number(/Covers (\d+) of/.exec(screen.getByText(/^Covers \d+ of/).textContent)?.[1]);

  it('adds one with its attacks, covering as many more as it said', () => {
    team.value = [{ type1: 'Fir', type2: null, attacks: [] }];
    cutoffs.value = { upper: 1.5, lower: 0.5 };
    render(<TeamPage />);
    const before = covered();
    const [first] = within(screen.getByRole('list', { name: 'Suggested teammates' })).getAllByRole('button');
    const more = Number(/covers (\d+) more/.exec(first?.getAttribute('aria-label') ?? '')?.[1]);
    const common = (): number => Number(/^(\d+) of 55 common/.exec(screen.getByText(/^\d+ of 55 common/).textContent)?.[1]);
    const commonBefore = common();
    const moreCommon = Number(/, (\d+) common/.exec(first?.getAttribute('aria-label') ?? '')?.[1]);
    expect(more).toBeGreaterThan(0);
    if (first) fireEvent.click(first);
    expect(team.value).toHaveLength(2);
    expect(team.value[1]?.name).toBeTruthy();
    expect(team.value[1]?.species).toBeTruthy();
    expect(covered()).toBe(before + more);
    expect(common()).toBe(commonBefore + moreCommon);
    expect(moreCommon).toBeGreaterThan(0);
    expect(screen.getByText(/^Added .+\.$/)).toBeTruthy();
  });

  it('can put common coverage first', () => {
    team.value = [{ type1: 'Fir', type2: null, attacks: [] }];
    render(<TeamPage />);
    const counts = (): readonly { readonly total: number; readonly common: number }[] =>
      within(screen.getByRole('list', { name: 'Suggested teammates' }))
        .getAllByRole('listitem')
        .flatMap((item) => {
          const found = [...item.querySelectorAll('button[aria-label^="Add "]')].map((element) =>
            /covers (\d+) more, (\d+) common/.exec(element.getAttribute('aria-label') ?? ''),
          );
          if (found.length === 0) return [];
          return [
            {
              total: Math.max(...found.map((match) => Number(match?.[1]))),
              common: Math.max(...found.map((match) => Number(match?.[2]))),
            },
          ];
        });
    const descending = (list: readonly number[]): readonly number[] => [...list].sort((a, b) => b - a);
    const totals = counts().map(({ total }) => total);
    const bestCommonBefore = Math.max(...counts().map(({ common }) => common));
    expect(totals).toEqual(descending(totals));
    fireEvent.click(button('Common'));
    expect(button('Common').getAttribute('aria-pressed')).toBe('true');
    const commons = counts().map(({ common }) => common);
    expect(commons).toEqual(descending(commons));
    expect(commons[0]).toBeGreaterThanOrEqual(bestCommonBefore);
    expect(screen.getAllByText(/^\+\d+ unique$/).length).toBeGreaterThan(0);

    // What it says is what you get.
    const commonCovered = (): number =>
      Number(/^(\d+) of 55 common/.exec(screen.getByText(/^\d+ of 55 common/).textContent)?.[1]);
    const before = commonCovered();
    const [first] = within(screen.getByRole('list', { name: 'Suggested teammates' })).getAllByRole('button');
    const more = Number(/, (\d+) common/.exec(first?.getAttribute('aria-label') ?? '')?.[1]);
    if (first) fireEvent.click(first);
    expect(commonCovered()).toBe(before + more);
  });

  it("tells a Pokémon's own types from the attacks of others it needs", () => {
    render(<TeamPage />);
    const panel = within(screen.getByRole('list', { name: 'Suggested teammates' }));
    const pills = panel.getAllByTestId('name-pill');
    // Every evolution has one, and isn't named again in its box.
    const adds = panel.getAllByRole('button', { name: /^Add / });
    expect(pills).toHaveLength(adds.length);
    for (const add of adds) {
      const name = /^Add (.+), covers/.exec(add.getAttribute('aria-label') ?? '')?.[1] ?? '';
      expect(add.textContent.split(name)).toHaveLength(2);
    }
    expect(panel.getAllByRole('list', { name: /^Attacks of other types for / }).length).toBeGreaterThan(0);
    for (const pill of pills) {
      const [, name, types = ''] = /^(.+) \(([^()]+)\)$/.exec(pill.textContent) ?? [];
      const entry = pokedexFor(withDlc(mainGameOf(9))).find((candidate) => candidate.name === name);
      const own = entry?.types.map((type) => toType(type).label) ?? [];
      expect(types.split('/')).toEqual(own);
      const extras = panel.queryByRole('list', { name: `Attacks of other types for ${name}` });
      const extraNames = [...(extras?.querySelectorAll('li') ?? [])].map((item) => item.textContent);
      expect(extraNames.filter((type) => own.includes(type))).toEqual([]);
    }
  });

  it('can leave out attacks that take a TM, but not those of other types learned by leveling up', () => {
    team.value = [{ type1: 'Poi', type2: 'Fir', attacks: [], species: 758, name: 'Salazzle' }];
    render(<TeamPage />);
    const extras = screen.getByRole<HTMLInputElement>('checkbox', { name: 'Extra attacks' });
    expect(extras.checked).toBe(true);
    fireEvent.click(extras);
    const panel = within(screen.getByRole('list', { name: 'Suggested teammates' }));
    expect(panel.queryAllByRole('list', { name: /^Attacks of other types for/ }).length).toBeGreaterThan(0);
    // The count is without them too.
    const before = covered();
    const [first] = panel.getAllByRole('button');
    const more = Number(/covers (\d+) more/.exec(first?.getAttribute('aria-label') ?? '')?.[1]);
    if (first) fireEvent.click(first);
    expect(covered()).toBe(before + more);
    const added = team.value[1];
    const attacks = gameAttacks.value;
    if (added?.species === undefined || !attacks) throw new Error('Nothing added');
    const leveled = (attackDetails(attacks, added.species)?.sections ?? [])
      .flatMap((section) => section.attacks)
      .filter(({ level }) => level !== null)
      .map(({ attack }) => attack.name);
    expect(leveled).toEqual(expect.arrayContaining((added.moveset ?? []).map(({ name }) => name)));
  });

  it('shows which commons the best of each line would newly cover', () => {
    team.value = [{ type1: 'Fir', type2: null, attacks: [] }];
    render(<TeamPage />);
    const uncovered = (): readonly (string | null)[] =>
      within(screen.getByRole('list', { name: 'Uncovered commons' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent);
    const before = uncovered();
    const panel = within(screen.getByRole('list', { name: 'Suggested teammates' }));
    const more = panel.getAllByRole('button', { name: /^Show \d+ more commons covered by / });
    expect(more.length).toBeGreaterThan(0);
    for (const element of more) fireEvent.click(element);

    let checked = 0;
    for (const list of panel.getAllByRole('list', { name: /^Commons covered by / })) {
      const name = list.getAttribute('aria-label')?.replace('Commons covered by ', '') ?? '';
      const add = panel
        .getAllByRole('button')
        .find((element) => element.getAttribute('aria-label')?.startsWith(`Add ${name},`));
      const promised = Number(/, (\d+) common/.exec(add?.getAttribute('aria-label') ?? '')?.[1]);
      const shown: readonly (string | null)[] = within(list)
        .getAllByRole('listitem')
        .map((item) => item.textContent);
      expect(shown).toHaveLength(promised);
      // The most widespread first, like the uncovered ones.
      expect(shown).toEqual(before.filter((pairing) => shown.includes(pairing)));
      checked += 1;
    }
    expect(checked).toBeGreaterThan(3);

    // Adding one covers exactly those.
    const [first] = panel.getAllByRole('list', { name: /^Commons covered by / });
    const gained: readonly (string | null)[] = within(first ?? document.body)
      .getAllByRole('listitem')
      .map((item) => item.textContent);
    const [add] = panel.getAllByRole('button', { name: new RegExp(`^Add ${first?.getAttribute('aria-label')?.replace('Commons covered by ', '')},`) });
    if (add) fireEvent.click(add);
    expect(uncovered()).toEqual(before.filter((pairing) => !gained.includes(pairing)));
  });

  describe('what a suggestion takes from the team', () => {
    const TEAM = [
      { type1: 'Dar', type2: 'Ste', attacks: [], species: 625, name: 'Bisharp' },
      { type1: 'Poi', type2: 'Fir', attacks: [], species: 758, name: 'Salazzle' },
      { type1: 'Gra', type2: 'Fai', attacks: [] },
    ] as const;
    const members = (): readonly HTMLElement[] =>
      within(screen.getByRole('list', { name: 'Team members' })).getAllByTitle(/^Squares that only/);
    const uniques = (): readonly number[] =>
      members().map((element) => parseInt(element.textContent, 10));
    const previews = (): readonly (string | null)[] =>
      members().map(({ textContent }) => (textContent.includes('→') ? textContent : null));
    const list = (): HTMLElement => screen.getByRole('list', { name: 'Suggested teammates' });
    const TAKEN = /^Unique matchups (.+) overlaps$/;
    const takenLists = (): readonly HTMLElement[] => within(list()).getAllByRole('list', { name: TAKEN });
    const lines = (): readonly HTMLElement[] =>
      takenLists().flatMap((element) => element.parentElement?.closest('li') ?? []);
    const bestOf = (line: HTMLElement): HTMLElement => {
      const label = within(line).getByRole('list', { name: TAKEN }).getAttribute('aria-label') ?? '';
      return within(line).getByRole('button', { name: new RegExp(`^Add ${TAKEN.exec(label)?.[1] ?? '?'},`) });
    };

    // It renders the page for each line, which is slow when everything runs at once.
    it('says how much, and from whom', { timeout: 20_000 }, () => {
      team.value = TEAM;
      const { unmount } = render(<TeamPage />);
      const count = lines().length;
      expect(count).toBeGreaterThan(3);
      unmount();
      for (let i = 0; i < count; i += 1) {
        team.value = TEAM;
        const view = render(<TeamPage />);
        const before = uniques();
        const line = lines()[i];
        if (!line) throw new Error('No line');
        const chips = within(within(line).getByRole('list', { name: TAKEN }))
          .getAllByRole('listitem')
          .map(({ title }) => title);
        const total = chips.reduce((sum, chip) => sum + Number(/: (\d+) fewer/.exec(chip)?.[1]), 0);
        expect(within(line).getByText('Overlaps')).toBeTruthy();
        expect(within(line).getByText(`${total} from`)).toBeTruthy();
        fireEvent.click(bestOf(line));
        const after = uniques();
        const names = ['Bisharp', 'Salazzle', 'Pokémon 3'];
        expect(chips).toEqual(
          names.flatMap((name, member) => {
            const loss = (before[member] ?? 0) - (after[member] ?? 0);
            return loss > 0 ? [`${name}: ${loss} fewer unique`] : [];
          }),
        );
        view.unmount();
      }
    });

    it('keeps the raw totals, whoever else covers them', () => {
      team.value = TEAM;
      const first = render(<TeamPage />);
      const line = lines()[0];
      if (!line) throw new Error('No line');
      const [, all] = /Covers (\d+) total matchups/.exec(line.textContent) ?? [];
      const [, more] = /covers (\d+) more/.exec(bestOf(line).getAttribute('aria-label') ?? '') ?? [];
      expect(Number(all)).toBeGreaterThan(Number(more));
      fireEvent.click(bestOf(line));
      const added = team.value.slice(-1);
      first.unmount();
      // Alone, it covers just that.
      team.value = added;
      render(<TeamPage />);
      expect(uniques()).toEqual([Number(all)]);
    });

    it('leads with the count that is being filled, saying which is which', () => {
      team.value = TEAM;
      render(<TeamPage />);
      const note = (): readonly string[] => {
        const add = within(list()).getAllByRole('button', { name: /^Add / })[0];
        const [, more, common] = /covers (\d+) more, (\d+) common/.exec(add?.getAttribute('aria-label') ?? '') ?? [];
        const text = add?.textContent ?? '';
        const parts = [`+${more ?? '?'} unique`, `+${common ?? '?'} common`];
        return parts.toSorted((a, b) => text.indexOf(a) - text.indexOf(b)).filter((part) => text.includes(part)).map((part) => part.replace(/.* /, ''));
      };
      expect(note()).toEqual(['unique', 'common']);
      fireEvent.click(button('Common'));
      expect(note()).toEqual(['common', 'unique']);
    });

    it('previews it on the team while pointed at, and then has it so', () => {
      team.value = TEAM;
      render(<TeamPage />);
      const before = uniques();
      expect(previews()).toEqual([null, null, null]);
      const line = lines()[0];
      if (!line) throw new Error('No line');
      const add = bestOf(line);
      fireEvent.pointerEnter(add, { pointerType: 'mouse' });
      const shown = previews();
      expect(shown.some((text) => text !== null)).toBe(true);
      fireEvent.pointerLeave(add);
      expect(previews()).toEqual([null, null, null]);

      fireEvent.pointerEnter(add, { pointerType: 'mouse' });
      fireEvent.click(add);
      // Nothing is left to preview, though the pointer is still there.
      expect(previews()).toEqual([null, null, null, null]);
      const after = uniques();
      expect(shown).toEqual(
        before.map((count, i) => (count === after[i] ? null : `${count} → ${after[i] ?? '?'}unique`)),
      );
    });

    it('marks the squares it would fill while pointed at, and then has them covered', () => {
      team.value = TEAM;
      render(<TeamPage />);
      const labels = (pattern: RegExp): readonly string[] =>
        within(screen.getByRole('grid'))
          .getAllByRole('button')
          .map((square) => square.getAttribute('aria-label') ?? '')
          .filter((label) => pattern.test(label))
          .map((label) => label.replace(/:.*/, ''));
      const marked = (): readonly string[] => labels(/: not covered, but would be by /);
      const line = lines()[0];
      if (!line) throw new Error('No line');
      const adds = within(line).getAllByRole('button', { name: /^Add / });
      expect(marked()).toEqual([]);
      for (const add of adds) {
        const [, more] = /covers (\d+) more/.exec(add.getAttribute('aria-label') ?? '') ?? [];
        fireEvent.pointerEnter(add, { pointerType: 'mouse' });
        // Pairs are in the grid twice.
        expect(new Set(marked().map((name) => name.split('/').toSorted().join())).size).toBe(Number(more));
        fireEvent.pointerLeave(add);
        expect(marked()).toEqual([]);
      }

      const gaps = labels(/: not covered$/);
      const best = bestOf(line);
      fireEvent.pointerEnter(best, { pointerType: 'mouse' });
      const filling = marked();
      expect(filling.length).toBeGreaterThan(0);
      const plusses = within(screen.getByRole('grid')).getAllByRole('button', { name: /would be by .* \((offensive|defensive|balanced)\)$/ });
      expect(plusses).toHaveLength(filling.length);
      fireEvent.click(best);
      expect(marked()).toEqual([]);
      expect(labels(/: not covered$/)).toEqual(gaps.filter((name) => !filling.includes(name)));
    });

    it('does nothing for a touch, which has no way to only point', () => {
      team.value = TEAM;
      render(<TeamPage />);
      for (const line of lines()) {
        fireEvent.pointerEnter(bestOf(line), { pointerType: 'touch' });
        expect(previews()).toEqual([null, null, null]);
      }
    });

    it('has nothing to say without a team', () => {
      render(<TeamPage />);
      expect(within(list()).queryByText('Overlaps')).toBeNull();
    });
  });

  describe('attacks tab', () => {
    const SALAZZLE = { type1: 'Poi', type2: 'Fir', attacks: [], species: 758, name: 'Salazzle' } as const;
    const list = (): HTMLElement => screen.getByRole('list', { name: 'Suggested attacks' });
    const openTab = (): void => {
      fireEvent.click(screen.getByRole('tab', { name: 'Suggested attacks' }));
    };
    const offers = (): readonly HTMLElement[] =>
      within(list()).getAllByRole('button', { name: /^Add .+ to .+, covers / });
    const countOf = (offer: HTMLElement | undefined): number =>
      Number(/covers (\d+) more/.exec(offer?.getAttribute('aria-label') ?? '')?.[1]);

    it('is beside the teammates, which it takes the place of', () => {
      team.value = [SALAZZLE];
      render(<TeamPage />);
      const isSelected = (name: string): string | null =>
        screen.getByRole('tab', { name }).getAttribute('aria-selected');
      expect(isSelected('Suggested teammates')).toBe('true');
      expect(screen.getByRole('list', { name: 'Suggested teammates' })).toBeTruthy();
      openTab();
      expect(isSelected('Suggested attacks')).toBe('true');
      expect(isSelected('Suggested teammates')).toBe('false');
      expect(screen.queryByRole('list', { name: 'Suggested teammates' })).toBeNull();
      expect(screen.getByRole('checkbox', { name: 'Extra attacks' })).toBeTruthy();
      expect(screen.queryByRole('checkbox', { name: 'Only caught' })).toBeNull();
      fireEvent.keyDown(screen.getByRole('tab', { name: 'Suggested attacks' }), { key: 'ArrowLeft' });
      expect(isSelected('Suggested teammates')).toBe('true');
      expect(document.activeElement?.textContent).toBe('Suggested teammates');
    });

    it('offers single attacks and the best set, each giving the team what it promises', () => {
      team.value = [SALAZZLE, { type1: 'Wat', type2: null, attacks: ['Ice'] }];
      const before = team.value;
      cutoffs.value = { upper: 1.5, lower: 0.5 };
      render(<TeamPage />);
      openTab();
      const count = offers().length;
      expect(count).toBeGreaterThan(2);
      const start = covered();
      for (let index = 0; index < count; index += 1) {
        const offer = offers()[index];
        const more = countOf(offer);
        expect(more).toBeGreaterThan(0);
        if (offer) fireEvent.click(offer);
        expect(covered()).toBe(start + more);
        // What was chosen before stays.
        expect(team.value[1]?.attacks).toContain('Ice');
        void act(() => {
          team.value = before;
        });
      }
      expect(within(list()).getAllByText('Best together').length).toBeGreaterThan(0);
    });

    it('lists whoever can add most first, and the best of each first', () => {
      team.value = [{ type1: 'Nor', type2: null, attacks: [] }, { type1: 'Fir', type2: null, attacks: [] }];
      render(<TeamPage />);
      openTab();
      const lines = [...list().querySelectorAll<HTMLElement>(':scope > li')].map((line) =>
        within(line).getAllByRole('button').map(countOf),
      );
      const descending = (counts: readonly (number | undefined)[]): readonly number[] =>
        counts.map(Number).toSorted((a, b) => b - a);
      expect(lines).toHaveLength(2);
      for (const counts of lines) expect(counts).toEqual(descending(counts));
      const firsts = lines.map(([first]) => first);
      expect(firsts).toEqual(descending(firsts));
    });

    it('says what it added, and has nothing for four chosen extras', () => {
      team.value = [{ type1: 'Fir', type2: null, attacks: ['Ele'] }];
      render(<TeamPage />);
      openTab();
      const [first] = offers();
      if (first) fireEvent.click(first);
      expect(screen.getByText(/^Added .+ to Pokémon 1\.$/)).toBeTruthy();
      void act(() => {
        team.value = [{ type1: 'Fir', type2: null, attacks: ['Ele', 'Ice', 'Gro', 'Fig'] }];
      });
      expect(screen.queryByRole('list', { name: 'Suggested attacks' })).toBeNull();
      expect(screen.getByText('No attack for your team adds any coverage at this cutoff.')).toBeTruthy();
    });

    it('works with a full team, and follows the chosen square and Common', () => {
      team.value = [
        { type1: 'Nor', type2: null, attacks: [] },
        ...Array.from({ length: 5 }, () => EMPTY_PICK),
      ];
      // Above even, and below the 1.33× of a super effective extra attack.
      cutoffs.value = { upper: 1.25, lower: 0.5 };
      render(<TeamPage />);
      openTab();
      expect(offers().every((offer) => !offer.hasAttribute('disabled'))).toBe(true);
      const all = offers().length;
      const [square] = within(screen.getByRole('grid')).getAllByRole('button', { name: /^Water: not covered/ });
      if (square) fireEvent.click(square);
      expect(offers().length).toBeLessThan(all);
      for (const offer of offers()) {
        expect(offer.getAttribute('aria-label')).toMatch(/Electric|Grass/);
      }
      fireEvent.click(screen.getByRole('button', { name: 'Clear chosen square' }));
      fireEvent.click(button('Common'));
      for (const offer of offers()) {
        expect(offer.getAttribute('aria-label')).toMatch(/, [1-9]\d* common$/);
      }
    });

    it('asks for a team member it can use', () => {
      team.value = [{ type1: 'Fir', type2: null, attacks: [], species: 155, name: 'Cyndaquil' }];
      chosenGame.value = findGame('sword-shield') ?? chosenGame.value;
      render(<TeamPage />);
      openTab();
      expect(screen.getByText('Add a Pokémon to your team to see attacks for it.')).toBeTruthy();
    });
  });

  describe('with a square chosen in the grid', () => {
    const list = (): HTMLElement => screen.getByRole('list', { name: 'Suggested teammates' });
    const chooseSquare = (name: RegExp): void => {
      const [square] = within(screen.getByRole('grid')).getAllByRole('button', { name });
      if (square) fireEvent.click(square);
    };
    const bestTotals = (): readonly number[] =>
      [...list().querySelectorAll(':scope > li')].map((line) =>
        Math.max(
          ...[...line.querySelectorAll('button[aria-label^="Add "]')]
            .map((element) => element.getAttribute('aria-label') ?? '')
            .filter((label) => !label.includes("doesn't cover"))
            .map((label) => Number(/covers (\d+) more/.exec(label)?.[1])),
        ),
      );
    const clearButton = (): HTMLElement | null =>
      screen.queryByRole('button', { name: 'Clear chosen square' });

    it('has only lines that cover it, still sorted by total, until cleared', () => {
      team.value = [{ type1: 'Fir', type2: null, attacks: [] }];
      render(<TeamPage />);
      const before = list().textContent;
      expect(clearButton()).toBeNull();
      chooseSquare(/^Water\/Ground: not covered/);
      expect(list().textContent).not.toBe(before);
      const totals = bestTotals();
      expect(totals.length).toBeGreaterThan(1);
      expect(totals).toEqual([...totals].sort((a, b) => b - a));
      const clear = clearButton();
      if (clear) fireEvent.click(clear);
      expect(list().textContent).toBe(before);
      expect(screen.queryAllByRole('button', { name: /^Water\/Ground:/, pressed: true })).toEqual([]);
    });

    it('adds one that covers it, with the count it promised, and then shows everyone again', () => {
      team.value = [{ type1: 'Fir', type2: null, attacks: [] }];
      render(<TeamPage />);
      const before = covered();
      chooseSquare(/^Water\/Ground: not covered/);
      const [first] = within(list())
        .getAllByRole('button', { name: /^Add/ })
        .filter((element) => !element.getAttribute('aria-label')?.includes("doesn't cover"));
      const more = Number(/covers (\d+) more/.exec(first?.getAttribute('aria-label') ?? '')?.[1]);
      if (first) fireEvent.click(first);
      expect(covered()).toBe(before + more);
      expect(screen.getAllByRole('button', { name: /^Water\/Ground: covered by / })).toHaveLength(2);
      // It is no longer a gap to fill.
      expect(clearButton()).toBeNull();
      expect(screen.queryAllByRole('button', { name: /^Water\/Ground:/, pressed: true })).toEqual([]);
      expect(screen.getByText(/^Added .+\.$/)).toBeTruthy();
      expect(bestTotals().length).toBeGreaterThan(0);
    });

    it.each(['Total', 'Common'])('lists whole lines, each with someone who adds to it (%s)', (goal) => {
      const families = inFamilies(pokedexFor(withDlc(mainGameOf(9)))).map((entries) =>
        entries.map(({ name }) => name),
      );
      const lines = (): readonly (readonly { readonly name: string; readonly adds: number }[])[] => {
        const showAll = screen.queryByRole('button', { name: /^Show all/ });
        if (showAll) fireEvent.click(showAll);
        const suggestions = screen.queryByRole('list', { name: 'Suggested teammates' });
        return [...(suggestions?.querySelectorAll(':scope > li') ?? [])].map((line) =>
          [...line.querySelectorAll('button[aria-label^="Add "]')].map((element) => {
            const label = element.getAttribute('aria-label') ?? '';
            const [, name = '', total, common] =
              /^Add (.+), covers (\d+) more, (\d+) common/.exec(label) ?? [];
            return { name, adds: Number(goal === 'Total' ? total : common) };
          }),
        );
      };
      team.value = [{ type1: 'Fir', type2: null, attacks: [] }];
      cutoffs.value = { upper: 5, lower: 0.5 };
      render(<TeamPage />);
      fireEvent.click(button(goal));
      let nobodyAdded = 0;
      for (const square of [undefined, /^Water\/Ground:/, /^Grass:/, /^Fire\/Ground:/, /^(Grass\/Fire|Fire\/Grass):/]) {
        if (square) chooseSquare(square);
        for (const line of lines()) {
          expect(Math.max(...line.map(({ adds }) => adds))).toBeGreaterThan(0);
          expect(families).toContainEqual(line.map(({ name }) => name));
          nobodyAdded += line.filter(({ adds }) => adds === 0).length;
        }
      }
      expect(nobodyAdded).toBeGreaterThan(0);
    });

    it('says so when those that cover it add nothing', () => {
      chosenGame.value = mainGameOf(3);
      team.value = [{ type1: 'Gra', type2: null, attacks: [] }];
      render(<TeamPage />);
      chooseSquare(/^Ice\/Ground: not covered/);
      expect(within(list()).getAllByRole('button').length).toBeGreaterThan(0);
      fireEvent.click(button('Common'));
      expect(screen.getByText('No Pokémon that covers Ice/Ground adds any common coverage.')).toBeTruthy();
    });

    it('says so when nobody covers it', () => {
      team.value = [{ type1: 'Fir', type2: null, attacks: [] }];
      cutoffs.value = { upper: 100, lower: 0.5 };
      render(<TeamPage />);
      chooseSquare(/^Water\/Ground:/);
      expect(screen.getByText('No Pokémon covers Water/Ground at this cutoff.')).toBeTruthy();
    });

    it('can be chosen by its pill among the uncovered commons too', () => {
      team.value = [{ type1: 'Fir', type2: null, attacks: [] }];
      render(<TeamPage />);
      const pill = (): HTMLElement => button('Choose Water/Ground');
      const isPressed = (element: HTMLElement | undefined): string | null | undefined =>
        element?.getAttribute('aria-pressed');
      const inGrid = (): HTMLElement | undefined =>
        within(screen.getByRole('grid')).getAllByRole('button', { name: /^Water\/Ground:/ })[0];
      const everyone = list().textContent;

      fireEvent.click(pill());
      expect(isPressed(pill())).toBe('true');
      expect(isPressed(inGrid())).toBe('true');
      expect(clearButton()).toBeTruthy();
      const narrowed = list().textContent;
      expect(narrowed).not.toBe(everyone);

      // Choosing it again lets go, and the grid's own square gives the same list.
      fireEvent.click(pill());
      expect(isPressed(inGrid())).toBe('false');
      expect(list().textContent).toBe(everyone);
      chooseSquare(/^Water\/Ground:/);
      expect(isPressed(pill())).toBe('true');
      expect(list().textContent).toBe(narrowed);
    });

    it('stays when the last member is removed', () => {
      team.value = [{ type1: 'Fir', type2: null, attacks: [] }];
      render(<TeamPage />);
      chooseSquare(/^Water\/Ground:/);
      fireEvent.click(button('Remove Pokémon 1'));
      expect(clearButton()).toBeTruthy();
    });
  });

  it('marks suggestions that are hard to get', () => {
    chosenGame.value = mainGameOf(1);
    render(<TeamPage />);
    const list = screen.getByRole('list', { name: 'Suggested teammates' });
    fireEvent.click(button(/^Show all/));
    const gengar = within(list).getByRole('button', { name: /^Add Gengar,.*, evolves by trading$/ });
    expect(within(gengar).getByTitle('Evolves by trading')).toBeTruthy();
    const haunter = within(list).getByRole('button', { name: /^Add Haunter,/ });
    expect(haunter.getAttribute('aria-label')).not.toContain('trading');
    expect(within(haunter).queryByTitle(/trading|Only in|Legendary/)).toBeNull();
  });

  it('can start a team, and makes way for replacements when it is full', () => {
    render(<TeamPage />);
    expect(screen.getByRole('list', { name: 'Suggested teammates' })).toBeTruthy();
    cleanup();
    team.value = Array.from({ length: 6 }, () => EMPTY_PICK);
    render(<TeamPage />);
    expect(screen.queryByRole('list', { name: 'Suggested teammates' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Suggested teammates' })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Suggested replacements' })).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Suggested replacements' })).toBeTruthy();
  });
});

describe('game', () => {
  it('leaves DLC out unless asked, for games that have any', () => {
    resetPicks();
    render(<GameSelect />);
    const dlc = (): HTMLInputElement | null =>
      screen.queryByRole<HTMLInputElement>('checkbox', { name: 'Include DLC' });
    const choose = (id: string): void => {
      fireEvent.change(screen.getByRole('combobox', { name: 'Game' }), { target: { value: id } });
    };
    choose('sword-shield');
    expect(dlc()?.checked).toBe(false);
    team.value = [{ type1: 'Gro', type2: null, attacks: [], species: 105, name: 'Marowak' }];
    render(<TeamPage />);
    expect(screen.getByText("Marowak isn't in Sword/Shield without DLC")).toBeTruthy();
    const checkbox = dlc();
    if (checkbox) fireEvent.click(checkbox);
    expect(screen.queryByText(/Marowak isn't/)).toBeNull();
    choose('brilliant-diamond');
    expect(dlc()).toBeNull();
    // Remembered for the next game that has some.
    choose('legends-za');
    expect(dlc()?.checked).toBe(true);
  });

  it('has its own team, with nothing left open or highlighted from another', () => {
    resetPicks();
    render(<GameSelect />);
    render(<TeamPage />);
    const choose = (id: string): void => {
      fireEvent.change(screen.getByRole('combobox', { name: 'Game' }), { target: { value: id } });
    };
    const members = (): number =>
      within(screen.getByRole('list', { name: 'Team members' })).queryAllByRole('heading').length;
    const add = (): void => {
      fireEvent.click(button('Add Pokémon'));
      findByName(chosenGame.value.id === 'sword-shield' ? 'Lucario' : 'Garchomp');
      fireEvent.click(button('Add to team'));
    };
    add();
    fireEvent.click(button('Edit Garchomp'));
    expect(button('Done with Garchomp')).toBeTruthy();
    choose('sword-shield');
    expect(members()).toBe(0);
    add();
    add();
    expect(members()).toBe(2);
    fireEvent.click(button('Add Pokémon'));
    choose('scarlet-violet');
    expect(members()).toBe(1);
    expect(button('Edit Garchomp')).toBeTruthy();
  });

  it('evolves a member while editing it, with its attacks', () => {
    const moveset = [{ type: 'Gro', name: 'Bulldoze' }] as const;
    team.value = [{ type1: 'Dra', type2: 'Gro', attacks: ['Gro'], moveset, species: 443, name: 'Gible' }];
    render(<TeamPage />);
    expect(screen.queryByRole('group', { name: 'Evolve into' })).toBeNull();
    fireEvent.click(button('Edit Gible'));
    expect(buttonsIn('Evolve into')).toEqual(['Gabite']);
    fireEvent.click(button('Gabite'), { detail: 1 });
    // The second half of a double click.
    fireEvent.click(button('Garchomp'), { detail: 2 });
    expect(team.value).toEqual([{ type1: 'Dra', type2: 'Gro', attacks: ['Gro'], moveset, species: 444, name: 'Gabite' }]);
    expect(button('Done with Gabite')).toBeTruthy();
    expect(document.activeElement).toBe(button('Garchomp'));
    fireEvent.click(button('Garchomp'), { detail: 1 });
    expect(team.value[0]?.species).toBe(445);
    expect(screen.queryByRole('group', { name: 'Evolve into' })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Name (optional)' }));
  });

  it('suggests nobody from other games of the generation', () => {
    const names = (): string => {
      cleanup();
      render(<TeamPage />);
      const showAll = screen.queryByRole('button', { name: /^Show all/ });
      if (showAll) fireEvent.click(showAll);
      return screen.getByRole('list', { name: 'Suggested teammates' }).textContent;
    };
    expect(names()).not.toContain('Mega ');
    const shield = findGame('sword-shield');
    if (shield) chosenGame.value = shield;
    team.value = [{ type1: 'Fir', type2: null, attacks: [], species: 155, name: 'Cyndaquil' }];
    names();
    expect(screen.getByText("Cyndaquil isn't in Sword/Shield")).toBeTruthy();
  });

  it('lists as uncovered only what is common in the game', () => {
    team.value = [{ type1: 'Fir', type2: null, attacks: [] }];
    const uncovered = (): readonly (string | null)[] => {
      cleanup();
      render(<TeamPage />);
      return within(screen.getByRole('list', { name: 'Uncovered commons' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent);
    };
    const withExtras = uncovered();
    includeDlc.value = false;
    const without = uncovered();
    expect(without.length).toBeLessThan(withExtras.length);
    // At cutoff 3, Fire covers 4 of the 28.
    expect(without).toHaveLength(24);
  });

  it('changes the types, chart and grid everywhere', () => {
    render(<GameSelect />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Game' }), { target: { value: 'gen-1' } });
    expect(chosenGame.value).toBe(mainGameOf(1));
    render(<ChartPage />);
    expect(screen.getAllByRole('columnheader')).toHaveLength(15);
    cleanup();
    pokemonPick.value = { type1: 'Fir', type2: null, attacks: [] };
    render(<PokemonPage />);
    expect(within(screen.getByRole('grid')).getAllByRole('columnheader')).toHaveLength(15);
    fireEvent.click(button('Find by type'));
    expect(buttonsIn('Types')).not.toContain('Steel');
  });

  it('keeps members it does not have, but leaves them out of results', () => {
    team.value = [{ ...GARCHOMP, name: 'Garchomp' }, { type1: 'Fir', type2: null, attacks: [] }];
    chosenGame.value = mainGameOf(3);
    render(<TeamPage />);
    expect(screen.getByText("Garchomp isn't in Gen 3")).toBeTruthy();
    expect(screen.queryByRole('button', { name: /covered by.*Garchomp/ })).toBeNull();
    expect(team.value).toHaveLength(2);
  });
});
