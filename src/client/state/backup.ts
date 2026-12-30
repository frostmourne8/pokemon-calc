import { batch } from '@preact/signals';
import { caught, countCaught, isCaughtByGame, parseCaughtFile } from './caught';
import { parseJson } from './json';
import { allTeams, importCount, replaceTeam } from './picks';
import { currentSave, isRecord, isSave, loadSave } from './storage';
import { parseTeamFile } from './team-file';

const FORMAT = 'pokemon-calc';
/** Raise this when the file's shape changes. */
const VERSION = 1;

/** What a file holds, ready to take the place of what is here. */
export interface Backup {
  /** How many teams have anyone on them. */
  readonly teams: number;
  /** How many Pokémon are caught, over all games. */
  readonly caught: number;
  readonly restore: () => void;
}

/** Everything the app remembers, for every game, as JSON. */
export function backupText(): string {
  return `${JSON.stringify({ format: FORMAT, version: VERSION, picks: currentSave(), caught: caught.value })}\n`;
}

/** The same for the same teams and caught lists, whatever the settings and the chosen game are. */
export function contentsKey(): string {
  const sorted = (lists: object): readonly unknown[] =>
    Object.entries(lists).sort(([a], [b]) => (a < b ? -1 : 1));
  return JSON.stringify([sorted(allTeams()), sorted(caught.value)]);
}

function toBackup(teams: number, caughtCount: number, restore: () => void): Backup {
  return {
    teams,
    caught: caughtCount,
    restore: () => {
      batch(() => {
        restore();
        importCount.value += 1;
      });
    },
  };
}

/** What is in an exported file, or null when it isn't one. */
export function readBackup(text: string): Backup | null {
  // From when these were exported apart: each replaces only its own part.
  const team = parseTeamFile(text);
  if (team) {
    return toBackup(1, 0, () => {
      replaceTeam(team);
    });
  }
  const lists = parseCaughtFile(text);
  if (lists) {
    return toBackup(0, countCaught(lists), () => {
      caught.value = lists;
    });
  }

  const file = parseJson(text);
  if (!isRecord(file) || file.format !== FORMAT || file.version !== VERSION) return null;
  const { picks, caught: allCaught } = file;
  if (!isSave(picks) || !isCaughtByGame(allCaught)) return null;
  const others = isRecord(picks.otherTeams) ? Object.values(picks.otherTeams) : [];
  const teams = [picks.team, ...others].filter((members) => Array.isArray(members) && members.length > 0);
  return toBackup(teams.length, countCaught(allCaught), () => {
    loadSave(picks);
    caught.value = allCaught;
  });
}
