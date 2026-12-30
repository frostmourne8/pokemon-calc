import { parseJson } from './json';
import type { TeamMember } from './picks';
import { MAX_TEAM } from './picks';
import { isRecord, isTeamMember } from './storage';

/** Files with one team, from when that was exported apart from the rest. */
const FORMAT = 'pokemon-calc-team';
const VERSION = 1;

/** The team in an exported file, or null when it isn't one. */
export function parseTeamFile(text: string): readonly TeamMember[] | null {
  const file = parseJson(text);
  if (!isRecord(file) || file.format !== FORMAT || file.version !== VERSION) return null;
  const members: unknown = file.team;
  if (!Array.isArray(members) || members.length === 0 || members.length > MAX_TEAM) return null;
  if (!members.every(isTeamMember)) return null;
  return members.map(({ type1, type2, attacks, species, name }) => ({
    type1,
    type2,
    attacks,
    ...(species === undefined ? {} : { species }),
    ...(name === undefined ? {} : { name }),
  }));
}
