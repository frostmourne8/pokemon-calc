import type { JSX } from 'preact';
import { useId, useState } from 'preact/hooks';
import { formatTimes } from '../../shared/format';
import type { Cutoffs } from '../../shared/matchups';
import { cutoffs, resetCutoffs, resetUpperCutoff, setCutoff } from '../state/picks';
import styles from './CutoffControls.module.css';

/** Text being typed; `valid` is false while it can't be used. */
interface Draft {
  readonly text: string;
  readonly valid: boolean;
}

/** Keeps text such as "2." as typed, unless the cutoff has since changed elsewhere. */
function shownText(draft: Draft | undefined, value: number): string {
  if (draft && (!draft.valid || Number(draft.text) === value)) return draft.text;
  return String(value);
}

type Drafts = Readonly<Partial<Record<keyof Cutoffs, Draft>>>;

interface CutoffFieldProps {
  readonly label: string;
  readonly value: number;
  readonly draft: Draft | undefined;
  /** The message shown while the draft can't be used. */
  readonly errorId: string;
  readonly onDraft: (text: string) => void;
}

function CutoffField({ label, value, draft, errorId, onDraft }: CutoffFieldProps): JSX.Element {
  const inputId = useId();
  const invalid = draft?.valid === false;
  return (
    <div class={styles.field}>
      <label for={inputId}>{label}</label>
      <input
        id={inputId}
        type="text"
        inputMode="decimal"
        autocomplete="off"
        value={shownText(draft, value)}
        aria-invalid={invalid}
        aria-describedby={invalid ? errorId : undefined}
        onInput={(event) => {
          onDraft(event.currentTarget.value);
        }}
      />
    </div>
  );
}

interface CutoffControlsProps {
  /** Leave out the "bad" cutoff where only good matchups count. */
  readonly showLower?: boolean;
}

export function CutoffControls({ showLower = true }: CutoffControlsProps): JSX.Element {
  const [drafts, setDrafts] = useState<Drafts>({});
  const { upper, lower } = cutoffs.value;
  const errorIds = { upper: useId(), lower: useId() };

  function draft(which: keyof Cutoffs, text: string): void {
    const valid = setCutoff(which, text);
    setDrafts((current) => ({ ...current, [which]: { text, valid } }));
  }

  return (
    <div class={styles.controls} role="group" aria-label="Cutoffs">
      <p class={styles.help}>
        Each matchup compares the damage you deal with the damage you take. At 2× you hit twice as
        hard as you get hit.
      </p>
      <div class={styles.fields}>
        <CutoffField
          label="Good above"
          value={upper}
          draft={drafts.upper}
          errorId={errorIds.upper}
          onDraft={(text) => {
            draft('upper', text);
          }}
        />
        {showLower && (
          <CutoffField
            label="Bad below"
            value={lower}
            draft={drafts.lower}
            errorId={errorIds.lower}
            onDraft={(text) => {
              draft('lower', text);
            }}
          />
        )}
        <button
          type="button"
          onClick={() => {
            if (showLower) resetCutoffs();
            else resetUpperCutoff();
            setDrafts({});
          }}
        >
          {showLower ? 'Reset cutoffs' : 'Reset cutoff'}
        </button>
      </div>
      <div class={styles.errors}>
        {drafts.upper?.valid === false && (
          <p id={errorIds.upper} role="alert">
            {`Good above needs 0 or more; using ${formatTimes(upper)}.`}
          </p>
        )}
        {drafts.lower?.valid === false && (
          <p id={errorIds.lower} role="alert">
            {`Bad below needs 0 or more; using ${formatTimes(lower)}.`}
          </p>
        )}
      </div>
    </div>
  );
}
