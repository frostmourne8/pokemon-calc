import type { JSX } from 'preact';
import { CutoffControls } from './CutoffControls';
import { DataFiles } from './DataFiles';
import { GameSelect } from './GameSelect';
import { MaxLevel } from './MaxLevel';
import { Popover } from './Popover';
import styles from './Settings.module.css';

const TEETH = [0, 45, 90, 135, 180, 225, 270, 315];

function Gear(): JSX.Element {
  return (
    <svg class={styles.gear} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="5.25" />
      {TEETH.map((angle) => (
        <line key={angle} x1="12" y1="5" x2="12" y2="2" transform={`rotate(${angle} 12 12)`} />
      ))}
    </svg>
  );
}

/** What applies to every tab, and is seldom changed, in a panel over the page. */
export function Settings(): JSX.Element {
  return (
    <Popover
      label="Settings"
      icon={<Gear />}
      class={styles.settings}
      buttonClass={styles.opener}
      panelClass={styles.panel}
    >
      <GameSelect />
      <MaxLevel />
      <CutoffControls />
      <DataFiles />
    </Popover>
  );
}
