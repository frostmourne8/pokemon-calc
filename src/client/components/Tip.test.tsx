// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import type { JSX } from 'preact';
import { afterEach, expect, it } from 'vitest';
import { Tip, useTip } from './Tip';

afterEach(cleanup);

function Example({ text }: { readonly text: string }): JSX.Element {
  const { open, handlers } = useTip();
  return (
    <div data-testid={text} {...handlers}>
      <button type="button">{`Use ${text}`}</button>
      {open && <Tip at={open}>{`About ${text}`}</Tip>}
    </div>
  );
}

/** jsdom can't open popovers, so they stay hidden. */
const tips = (): readonly (string | null)[] =>
  screen.queryAllByRole('tooltip', { hidden: true }).map((tip) => tip.textContent);

it('shows while the mouse is over it', () => {
  render(<Example text="Bite" />);
  expect(tips()).toEqual([]);
  fireEvent.pointerEnter(screen.getByTestId('Bite'), { pointerType: 'mouse' });
  expect(tips()).toEqual(['About Bite']);
  fireEvent.pointerLeave(screen.getByTestId('Bite'), { pointerType: 'mouse' });
  expect(tips()).toEqual([]);
});

it('shows on a tap, until the next one', () => {
  render(
    <>
      <Example text="Bite" />
      <Example text="Surf" />
    </>,
  );
  const tap = (name: string): void => {
    const target = screen.getByRole('button', { name });
    fireEvent.pointerEnter(screen.getByTestId(name.slice(4)), { pointerType: 'touch' });
    fireEvent.pointerDown(target, { pointerType: 'touch' });
    fireEvent.pointerUp(target, { pointerType: 'touch' });
    fireEvent.pointerLeave(screen.getByTestId(name.slice(4)), { pointerType: 'touch' });
  };
  tap('Use Bite');
  expect(tips()).toEqual(['About Bite']);
  tap('Use Surf');
  expect(tips()).toEqual(['About Surf']);
  fireEvent.pointerDown(document.body, { pointerType: 'touch' });
  expect(tips()).toEqual([]);
});

it('goes away with Escape, which closes nothing else', () => {
  let escapes = 0;
  render(
    <div onKeyDown={() => (escapes += 1)}>
      <Example text="Bite" />
    </div>,
  );
  const example = screen.getByTestId('Bite');
  fireEvent.pointerEnter(example, { pointerType: 'mouse' });
  fireEvent.keyDown(screen.getByRole('button'), { key: 'Escape' });
  expect(tips()).toEqual([]);
  expect(escapes).toBe(0);
});

it('stays with what is under the mouse on scrolling, but not after a tap', () => {
  render(<Example text="Bite" />);
  const example = screen.getByTestId('Bite');
  fireEvent.pointerEnter(example, { pointerType: 'mouse' });
  fireEvent.scroll(document);
  expect(tips()).toEqual(['About Bite']);
  fireEvent.pointerLeave(example, { pointerType: 'mouse' });
  fireEvent.pointerUp(example, { pointerType: 'touch' });
  expect(tips()).toEqual(['About Bite']);
  fireEvent.scroll(document);
  expect(tips()).toEqual([]);
});

it('goes with what it is about, and shows on nothing that comes in its place', () => {
  const { unmount } = render(<Example text="Bite" />);
  fireEvent.pointerEnter(screen.getByTestId('Bite'), { pointerType: 'mouse' });
  expect(tips()).toEqual(['About Bite']);
  unmount();
  render(<Example text="Surf" />);
  expect(tips()).toEqual([]);
});
