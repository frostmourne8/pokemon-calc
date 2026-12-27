import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import type { TeamMember } from '../state/picks';
import { replaceTeam, team } from '../state/picks';
import { parseTeamFile, teamFileText } from '../state/team-file';
import styles from './TeamFile.module.css';

type Outcome =
  | {
      readonly kind: 'imported';
      readonly fileName: string;
      readonly imported: readonly TeamMember[];
      readonly previous: readonly TeamMember[];
    }
  | { readonly kind: 'rejected'; readonly fileName: string };

function exportFileName(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `pokemon-team-${date.getFullYear()}-${month}-${day}.json`;
}

function exportTeam(): void {
  const url = URL.createObjectURL(
    new Blob([teamFileText(team.value)], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = exportFileName(new Date());
  link.click();
  // Leave the browser time to start the download.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

async function readTeam(file: File): Promise<readonly TeamMember[] | null> {
  try {
    return parseTeamFile(await file.text());
  } catch {
    // The file was moved, deleted or can't be opened.
    return null;
  }
}

interface TeamFileProps {
  /** Called after the whole team has been swapped for another. */
  readonly onReplaced: () => void;
}

/** Saves the team to a file and loads one back. */
export function TeamFile({ onReplaced }: TeamFileProps): JSX.Element {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function swapTeam(next: readonly TeamMember[]): void {
    replaceTeam(next);
    onReplaced();
  }

  async function importTeam(file: File): Promise<void> {
    const imported = await readTeam(file);
    if (imported === null) {
      setOutcome({ kind: 'rejected', fileName: file.name });
      return;
    }
    setOutcome({ kind: 'imported', fileName: file.name, imported, previous: team.value });
    swapTeam(imported);
  }

  return (
    <div class={styles.file}>
      <div class={styles.buttons}>
        <button type="button" disabled={team.value.length === 0} onClick={exportTeam}>
          Export team
        </button>
        <button type="button" onClick={() => inputRef.current?.click()}>
          Import team
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label="Team file to import"
          onChange={(event) => {
            const input = event.currentTarget;
            const file = input.files?.[0];
            if (file) void importTeam(file);
            // Lets the same file be chosen again.
            input.value = '';
          }}
        />
      </div>
      {outcome?.kind === 'rejected' && (
        <p role="alert">
          {`${outcome.fileName} isn't a team exported from this app. Your team hasn't changed.`}
        </p>
      )}
      {outcome?.kind === 'imported' && (
        <div class={styles.buttons}>
          <p role="status">
            {`Imported ${outcome.imported.length} Pokémon from ${outcome.fileName}.`}
          </p>
          <button
            type="button"
            // Once the team is edited, undoing would throw those edits away.
            disabled={team.value !== outcome.imported}
            onClick={() => {
              swapTeam(outcome.previous);
              setOutcome(null);
            }}
          >
            Undo import
          </button>
        </div>
      )}
    </div>
  );
}
