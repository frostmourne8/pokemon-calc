import type { ComponentChildren, JSX } from 'preact';
import styles from './Help.module.css';
import { Popover } from './Popover';

interface HelpProps {
  /** What it explains, as in "About coverage". */
  readonly about: string;
  /** Opens over what is above it, where there is no room below. */
  readonly up?: boolean;
  /** Paragraphs. */
  readonly children: ComponentChildren;
}

/**
 * A "?" that explains how to read or use something, for whoever wants to know. What is happening, such as a
 * result or why a list is empty, belongs on the page instead. It goes in a `HelpRow`, or anything else with
 * a position, which its panel is as wide as at most.
 */
export function Help({ about, up = false, children }: HelpProps): JSX.Element {
  return (
    <Popover
      label={`About ${about}`}
      icon="?"
      class={undefined}
      buttonClass={styles.button}
      panelClass={up ? `${styles.panel} ${styles.up}` : styles.panel}
    >
      {children}
    </Popover>
  );
}

/** A heading with its help beside it. */
export function HelpRow({ children }: { readonly children: ComponentChildren }): JSX.Element {
  return <div class={styles.row}>{children}</div>;
}
