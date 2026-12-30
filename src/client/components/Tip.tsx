import { signal, useComputed } from '@preact/signals';
import type { ComponentChildren, JSX, TargetedEvent, TargetedFocusEvent, TargetedPointerEvent } from 'preact';
import { useEffect, useId, useLayoutEffect, useRef } from 'preact/hooks';
import styles from './Tip.module.css';

/** Room between the tip and what it is about, and the edges of the window. */
const GAP = 4;
const EDGE = 8;

interface Shown {
  readonly id: string;
  readonly anchor: HTMLElement;
  /** Goes with it when the page scrolls, for as long as it is pointed at or has the focus. A tap has no such end. */
  readonly follows: boolean;
}

/** At most one shows at a time. */
const shown = signal<Shown | null>(null);

function hide(): void {
  shown.value = null;
}

function hideIf(id: string): void {
  if (shown.value?.id === id) hide();
}

interface TipHandlers {
  readonly onPointerEnter: (event: TargetedPointerEvent<HTMLElement>) => void;
  readonly onPointerLeave: (event: TargetedPointerEvent<HTMLElement>) => void;
  readonly onPointerUp: (event: TargetedPointerEvent<HTMLElement>) => void;
  readonly onFocusIn: (event: TargetedFocusEvent<HTMLElement>) => void;
  readonly onFocusOut: () => void;
}

interface TipState {
  /** What to show a `Tip` at; null while there is nothing to show. */
  readonly open: Shown | null;
  /** For the element that it is about. */
  readonly handlers: TipHandlers;
}

/**
 * Something to know about an element, for whoever points at it, tabs to it or taps it. Screen readers
 * don't get to see it, so give them the same as an `aria-description`.
 */
export function useTip(): TipState {
  const id = useId();
  const open = useComputed(() => (shown.value?.id === id ? shown.value : null)).value;
  function show({ currentTarget }: TargetedEvent<HTMLElement>, follows: boolean): void {
    shown.value = { id, anchor: currentTarget, follows };
  }
  function hideOwn(): void {
    hideIf(id);
  }
  // Something that comes in its place could get the same id.
  useEffect(
    () => () => {
      hideIf(id);
    },
    [id],
  );
  return {
    open,
    handlers: {
      onPointerEnter: (event) => {
        if (event.pointerType !== 'touch') show(event, true);
      },
      onPointerLeave: (event) => {
        if (event.pointerType !== 'touch') hideOwn();
      },
      // Not when the finger scrolled instead.
      onPointerUp: (event) => {
        if (event.pointerType === 'touch') show(event, false);
      },
      onFocusIn: (event) => {
        if (event.target instanceof Element && event.target.matches(':focus-visible')) show(event, true);
      },
      onFocusOut: hideOwn,
    },
  };
}

interface TipProps {
  /** From `useTip`. */
  readonly at: Shown;
  readonly children: ComponentChildren;
}

/** Floats under its element, or over it where there is no room, and lets presses through. */
export function Tip({ at, children }: TipProps): JSX.Element {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const tip = ref.current;
    const { anchor, follows } = at;
    if (!tip) return undefined;
    const place = (): void => {
      const about = anchor.getBoundingClientRect();
      const { width, height } = tip.getBoundingClientRect();
      const { clientWidth, clientHeight } = document.documentElement;
      const below = about.bottom + GAP;
      const top = below + height + EDGE > clientHeight ? about.top - GAP - height : below;
      const left = Math.max(EDGE, Math.min(about.left, clientWidth - width - EDGE));
      tip.style.translate = `${Math.round(left)}px ${Math.round(top)}px`;
    };
    // In front of everything, whatever it is inside.
    if ('showPopover' in tip) tip.showPopover();
    place();
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key !== 'Escape') return;
      // Whatever else is open stays open.
      event.stopPropagation();
      hide();
    }
    function onScroll(): void {
      if (follows) place();
      else hide();
    }
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('scroll', onScroll, true);
    document.addEventListener('pointerdown', hide, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('scroll', onScroll, true);
      document.removeEventListener('pointerdown', hide, true);
    };
  }, [at]);
  return (
    <span ref={ref} class={styles.tip} role="tooltip" popover="manual">
      {children}
    </span>
  );
}
