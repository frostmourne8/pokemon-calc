import { expect, it } from 'vitest';
import type { TeamMember } from './picks';
import { EMPTY_PICK } from './picks';
import { parseTeamFile, teamFileText } from './team-file';

const FIRE: TeamMember = { type1: 'Fir', type2: 'Fly', attacks: ['Ele'], name: 'Blaze' };
const file = (changes: object): string =>
  JSON.stringify({ format: 'pokemon-calc-team', version: 1, team: [FIRE], ...changes });

it('reads back exactly what it wrote', () => {
  const team = [FIRE, EMPTY_PICK, { ...EMPTY_PICK, type1: 'Wat' as const }];
  expect(parseTeamFile(teamFileText(team))).toEqual(team);
});

it('keeps only the parts of a member it knows', () => {
  expect(parseTeamFile(file({ team: [{ ...FIRE, extra: 1 }] }))).toEqual([FIRE]);
});

it.each([
  ['text that is not JSON', 'hello'],
  ['an empty file', ''],
  ['null', 'null'],
  ['some other JSON', '{"team":[]}'],
  ['another version', file({ version: 2 })],
  ['no members', file({ team: [] })],
  ['seven members', file({ team: Array.from({ length: 7 }, () => FIRE) })],
  ['an unknown type', file({ team: [{ ...FIRE, type1: 'Fire' }] })],
  ['a name over 30 characters', file({ team: [{ ...FIRE, name: 'x'.repeat(31) }] })],
])('rejects %s', (_, text) => {
  expect(parseTeamFile(text)).toBeNull();
});

it('keeps which Pokémon a member is', () => {
  const garchomp = { type1: 'Dra', type2: 'Gro', attacks: [], species: 445, name: 'Garchomp' } as const;
  expect(parseTeamFile(teamFileText([garchomp]))).toEqual([garchomp]);
});
