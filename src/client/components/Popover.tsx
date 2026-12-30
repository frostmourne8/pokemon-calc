import type { ComponentChildren, JSX } from 'preact';
import { useId, useRef, useState } from 'preact/hooks';
import { useCloseOutside } from '../close-outside';

interface PopoverProps {
  readonly label: string;
  readonly icon: ComponentChildren;
  readonly class: string | undefined;
  readonly buttonClass: string | undefined;
  readonly panelClass: string | undefined;
  readonly children: ComponentChildren;
}

/** A button that opens a panel, until Escape or a press anywhere else. */
export function Popover(props: PopoverProps): JSX.Element {
  const { label, icon, buttonClass, panelClass, children } = props;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  useCloseOutside(ref, open, () => {
    setOpen(false);
  });
  return (
    <div
      ref={ref}
      class={props.class}
      onKeyDown={(event) => {
        if (!open || event.key !== 'Escape') return;
        // One that this is inside stays open.
        event.stopPropagation();
        setOpen(false);
        buttonRef.current?.focus();
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        class={buttonClass}
        aria-label={label}
        title={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen(!open);
        }}
      >
        {icon}
      </button>
      {/* Stays there while hidden, so that what is in it keeps its state. */}
      <div id={panelId} class={panelClass} role="group" aria-label={label} hidden={!open}>
        {children}
      </div>
    </div>
  );
}
