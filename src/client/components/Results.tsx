import type { ComponentChildren, JSX } from 'preact';
import { useId } from 'preact/hooks';
import type { Type } from '../../shared/types';
import { HelpRow } from './Help';
import { TypeList } from './TypeList';
import styles from './Results.module.css';

interface SectionProps {
  readonly title: string;
  /** A `Help`, beside the title. */
  readonly help?: ComponentChildren;
  readonly children: ComponentChildren;
}

export function Section({ title, help, children }: SectionProps): JSX.Element {
  const headingId = useId();
  return (
    <section class={styles.section} aria-labelledby={headingId}>
      {help === undefined ? (
        <h2 id={headingId}>{title}</h2>
      ) : (
        <HelpRow>
          <h2 id={headingId}>{title}</h2>
          {help}
        </HelpRow>
      )}
      {children}
    </section>
  );
}

interface ResultRowProps {
  readonly label: ComponentChildren;
  readonly listLabel: string;
  readonly types: readonly Type[];
}

export function ResultRow({ label, listLabel, types }: ResultRowProps): JSX.Element {
  return (
    <div class={styles.row}>
      <div class={styles.label}>{label}</div>
      <TypeList label={listLabel} types={types} />
    </div>
  );
}

export function Prompt({ children }: { readonly children: string }): JSX.Element {
  return <p class={styles.prompt}>{children}</p>;
}
