import type { TeamMember } from './picks';
import { MAX_TEAM } from './picks';
import { isRecord, isTeamMember } from './storage';

const FORMAT = 'pokemon-calc-team';
/** Raise this when the file's shape changes. */
const VERSION = 1;

/** The team as JSON, for saving to a file. */
export function teamFileText(team: readonly TeamMember[]): string {
  return `${JSON.stringify({ format: FORMAT, version: VERSION, team }, null, 2)}\n`;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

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
