import type { ComponentChildren, JSX } from 'preact';
import type { Type } from '../../shared/types';
import { typeNames } from '../suggestion-text';
import { TYPE_COLORS, typeStyle } from '../type-colors';
import { Sprite } from './Sprite';
import styles from './TeamPill.module.css';

/** The size it was drawn at, where it is sharpest. */
const ART_SIZE = 96;
/** Words with more letters than this are set smaller, so that they don't break. */
const LONG_WORD = 9;
/** Names with more letters than this, such as "Paldean Tauros (Combat Breed)", take smaller ones still. */
const LONG_NAME = 20;

function sizeOf(name: string): string | undefined {
  if (name.length > LONG_NAME) return styles.longest;
  return name.split(' ').some((word) => word.length > LONG_WORD) ? styles.long : undefined;
}

interface Highlight {
  readonly on: boolean;
  readonly onToggle: () => void;
  /** With a mouse on the pill, and when it leaves. */
  readonly onPreview: (active: boolean) => void;
}

/** Makes a choice of the whole pill, in place of its highlight and links. */
interface Choice {
  readonly label: string;
  /** Null when it can't be chosen. */
  readonly onChoose: (() => void) | null;
  /** When it is pointed at or reached by keyboard, and when it no longer is. */
  readonly onPreview: (active: boolean) => void;
}

interface TeamPillProps {
  readonly name: string;
  /** None when it has no valid type. */
  readonly types: readonly Type[];
  /** A made-up Pokémon has no picture. */
  readonly species: number | undefined;
  /** Makes a button of the pill. */
  readonly highlight?: Highlight | undefined;
  readonly choice?: Choice | undefined;
  /** Goes along with a link to the Pokémon tab at the end, which is only there with this. */
  readonly onOpen?: (() => void) | undefined;
  readonly heading?: boolean;
  /** Beside the name. */
  readonly children?: ComponentChildren;
}

/** A Pokémon's name on the colours of its types, after its picture on a plain cap. */
export function TeamPill(props: TeamPillProps): JSX.Element {
  const { name, types, species, highlight, choice, onOpen, heading = false, children } = props;
  const { onPreview } = choice ?? highlight ?? {};
  const [type1, type2] = types;
  const last = type2 ?? type1;
  const label = typeNames(types, '/');
  const Name = heading ? 'h2' : 'span';
  const art = species !== undefined && <Sprite id={species} size={ART_SIZE} />;
  return (
    <div
      class={styles.box}
      onPointerEnter={(event) => {
        // A tap would leave it on.
        if (event.pointerType === 'mouse') onPreview?.(true);
      }}
      onPointerLeave={() => onPreview?.(false)}
    >
      <div class={styles.pill} title={label}>
        {art && <span class={styles.cap}>{art}</span>}
        <div class={`${styles.body} ${art ? styles.afterCap : ''}`} style={type1 && typeStyle(type1.name)}>
          <div class={styles.main}>
            <Name class={`${styles.name} ${sizeOf(name) ?? ''}`} {...(heading && { tabIndex: -1 })}>
              <span class={styles.clamp}>{name}</span>
              {label !== '' && <span class={styles.types}>{` (${label})`}</span>}
            </Name>
            {children}
          </div>
          <span
            data-tail
            class={styles.tail}
            style={type2 && { background: TYPE_COLORS[type2.name].background }}
          />
        </div>
      </div>
      {/* Over the whole pill, so that the heading stays just that. */}
      {choice?.onChoose && (
        <button
          key="choice"
          type="button"
          class={styles.highlight}
          data-choice
          aria-label={choice.label}
          onClick={choice.onChoose}
          onFocus={() => {
            choice.onPreview(true);
          }}
          onBlur={() => {
            choice.onPreview(false);
          }}
        />
      )}
      {!choice && highlight && (
        <button
          type="button"
          class={styles.highlight}
          aria-label={`Highlight ${name}`}
          aria-pressed={highlight.on}
          title={label}
          onClick={highlight.onToggle}
        />
      )}
      {!choice && onOpen && (
        <>
          {art && <a class={styles.capLink} href="/" tabIndex={-1} aria-hidden="true" onClick={onOpen} />}
          <a
            class={styles.open}
            href="/"
            aria-label={`See ${name} on the Pokémon tab`}
            title={`See ${name} on the Pokémon tab`}
            style={last && { color: TYPE_COLORS[last.name].text }}
            onClick={onOpen}
          >
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <path d="M4 1.5L8.5 6L4 10.5" />
            </svg>
          </a>
        </>
      )}
    </div>
  );
}
