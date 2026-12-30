import { expect, it } from 'vitest';
import { findGame, withDlc } from '../../shared/games';
import type { LineCard, LineGroup } from './line-groups';
import { byLevel, usualLevel } from './line-groups';
import type { DexEntry } from './pokedex';
import { inFamilies, pokedexFor } from './pokedex';

const scarlet = findGame('scarlet-violet');
if (!scarlet) throw new Error('No Scarlet/Violet');
const all = pokedexFor(withDlc(scarlet));
const levels = byLevel(inFamilies(all));

function find(name: string, among: readonly LineGroup[]): { readonly group: string; readonly card: LineCard } {
  for (const { name: group, cards } of among) {
    const card = cards.find(({ members }) => members.some((entry) => entry.name === name));
    if (card) return { group, card };
  }
  throw new Error(`No ${name}`);
}
const groupOf = (name: string, among: readonly LineGroup[]): string => find(name, among).group;
const names = (list: LineCard['members']): readonly string[] => list.map(({ name }) => name);
const idsIn = (groups: readonly LineGroup[]): readonly number[] =>
  groups.flatMap(({ cards }) => cards.flatMap(({ members }) => members.map(({ id }) => id))).toSorted();

it('keeps every Pokémon exactly once', () => {
  expect(levels.flatMap(({ entries: inGroup }) => inGroup.map(({ id }) => id)).toSorted()).toEqual(
    all.map(({ id }) => id).toSorted(),
  );
  expect(idsIn(byLevel(inFamilies(all), true))).toEqual(all.map(({ id }) => id).toSorted());
});

it('leaves out groups without any lines', () => {
  expect(byLevel([])).toEqual([]);
});

it('groups each Pokémon by its own level, ten levels at a time', () => {
  expect(levels.map(({ name }) => name)).toEqual([
    'Level 1–9', 'Level 10–19', 'Level 20–29', 'Level 30–39', 'Level 40–49', 'Level 50–59',
    'Level 60 and up', 'No known level',
  ]);
  expect(groupOf('Tinkatink', levels)).toBe('Level 10–19');
  expect(groupOf('Tinkatuff', levels)).toBe('Level 20–29');
  expect(groupOf('Tinkaton', levels)).toBe('Level 30–39');
  expect(groupOf('Koraidon', levels)).toBe('Level 60 and up');
  expect(groupOf('Deoxys', levels)).toBe('No known level');
});

it('keeps those of a line in one group on one card, and knows the rest of the line', () => {
  const parts = (name: string): readonly (readonly string[])[] => {
    const { earlier, members, later } = find(name, levels).card;
    return [earlier, members, later].map(names);
  };
  expect(parts('Tinkatink')).toEqual([[], ['Tinkatink'], ['Tinkatuff', 'Tinkaton']]);
  expect(parts('Tinkatuff')).toEqual([['Tinkatink'], ['Tinkatuff'], ['Tinkaton']]);
  expect(parts('Tinkaton')).toEqual([['Tinkatink', 'Tinkatuff'], ['Tinkaton'], []]);
});

const named = (name: string): DexEntry => {
  const entry = all.find((other) => other.name === name);
  if (!entry) throw new Error(`No ${name}`);
  return entry;
};

it('tucks away those that take an item or the like, but still counts them in the group', () => {
  const { group, card } = find('Eevee', levels);
  expect(names(card.members)).toEqual(['Eevee']);
  expect(names(card.later)).toHaveLength(8);
  expect(group).toBe('Level 1–9');
  expect(names(levels.find(({ name }) => name === find('Charcadet', levels).group)?.entries ?? [])).toContain('Armarouge');
  expect(names(find('Charcadet', levels).card.members)).toEqual(['Charcadet']);
  // Unless asked for.
  expect(names(find('Charcadet', byLevel(inFamilies(all), true)).card.members)).toEqual([
    'Charcadet', 'Armarouge', 'Ceruledge',
  ]);
});

it('puts what evolves from a baby where it is found, and the rest with what they evolve from', () => {
  const [eevee, vaporeon, jolteon] = ['Eevee', 'Vaporeon', 'Jolteon'].map(named);
  if (!eevee || !vaporeon || !jolteon) throw new Error('No Eevee');
  const membersOf = (line: readonly DexEntry[]): readonly (readonly string[])[] =>
    byLevel([line]).flatMap(({ cards }) => cards.map(({ members }) => names(members)));
  const start = { ...eevee, level: 5, plainLevel: 5 };
  const fromBaby = { ...vaporeon, level: 5, takesMore: false };
  expect(membersOf([start, { ...fromBaby, plainLevel: 8 }])).toEqual([['Eevee', 'Vaporeon']]);
  expect(membersOf([start, { ...fromBaby, plainLevel: 12 }])).toEqual([['Eevee'], ['Vaporeon']]);
  expect(membersOf([start, { ...fromBaby, plainLevel: null }])).toEqual([['Eevee']]);
  // Even one that raids have later.
  expect(membersOf([start, { ...vaporeon, level: 12, plainLevel: 35 }, { ...jolteon, stage: 2, level: 12, plainLevel: null }]))
    .toEqual([['Eevee']]);
  // Nothing before it in the game.
  expect(membersOf([{ ...vaporeon, level: 12, plainLevel: null }])).toEqual([['Vaporeon']]);
});

it('has the whole line on every card', () => {
  const lines = new Map(inFamilies(all).flatMap((line) => line.map(({ id }) => [id, line.length] as const)));
  for (const { earlier, members, later } of levels.flatMap(({ cards }) => cards)) {
    expect(new Set([...earlier, ...members, ...later]).size).toBe(lines.get(members[0]?.id ?? 0));
  }
});

it('sorts each level group by level', () => {
  for (const { cards } of levels) {
    const lowest = cards.map(({ members }) => Math.min(...members.map((entry) => usualLevel(entry) ?? 0)));
    expect(lowest).toEqual(lowest.toSorted((a, b) => a - b));
  }
});
