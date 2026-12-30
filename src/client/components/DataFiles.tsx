import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import type { Backup } from '../state/backup';
import { backupText, contentsKey, readBackup } from '../state/backup';
import { Help } from './Help';
import styles from './Settings.module.css';

type Outcome =
  | {
      readonly kind: 'imported';
      readonly text: string;
      /** What was there before, as a file. */
      readonly previous: string;
      /** The `contentsKey` right after. */
      readonly key: string;
    }
  | { readonly kind: 'rejected'; readonly fileName: string };

function exportFileName(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `pokecalc-${date.getFullYear()}-${month}-${day}.json`;
}

function download(text: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // Leave the browser time to start the download.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

function describe({ teams, caught }: Backup): string {
  const parts = [
    ...(teams > 0 ? [`${teams} ${teams === 1 ? 'team' : 'teams'}`] : []),
    ...(caught > 0 ? [`${caught} caught Pokémon`] : []),
  ];
  return parts.length > 0 ? parts.join(' and ') : 'your settings';
}

async function read(file: File): Promise<Backup | null> {
  try {
    return readBackup(await file.text());
  } catch {
    // The file was moved, deleted or can't be opened.
    return null;
  }
}

/** Saves everything to a file and loads it back. */
export function DataFiles(): JSX.Element {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLButtonElement>(null);

  async function importFile(file: File): Promise<void> {
    const backup = await read(file);
    if (backup === null) {
      setOutcome({ kind: 'rejected', fileName: file.name });
      return;
    }
    const previous = backupText();
    backup.restore();
    const text = `Imported ${describe(backup)} from ${file.name}.`;
    setOutcome({ kind: 'imported', text, previous, key: contentsKey() });
  }

  return (
    <div class={styles.data}>
      <div class={styles.buttons}>
        <button
          type="button"
          onClick={() => {
            download(backupText(), exportFileName(new Date()));
          }}
        >
          Export
        </button>
        <button ref={importRef} type="button" onClick={() => inputRef.current?.click()}>
          Import
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label="File to import"
          onChange={(event) => {
            const input = event.currentTarget;
            const file = input.files?.[0];
            if (file) void importFile(file);
            // Lets the same file be chosen again.
            input.value = '';
          }}
        />
        <Help about="export and import" up>
          <p>Export every team, caught list and setting to a file. Importing one replaces them.</p>
        </Help>
      </div>
      {outcome?.kind === 'rejected' && (
        <p role="alert">{`${outcome.fileName} isn't a file exported from this app. Nothing has changed.`}</p>
      )}
      {outcome?.kind === 'imported' && (
        <>
          <p role="status">{outcome.text}</p>
          <button
            type="button"
            // After an edit, undoing would throw that edit away.
            disabled={contentsKey() !== outcome.key}
            onClick={() => {
              readBackup(outcome.previous)?.restore();
              setOutcome(null);
              // This button goes away.
              importRef.current?.focus();
            }}
          >
            Undo import
          </button>
        </>
      )}
    </div>
  );
}
