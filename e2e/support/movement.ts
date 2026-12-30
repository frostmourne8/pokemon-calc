import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';

/** Lists of results, which change with what is being worked out. */
const RESULT_LISTS =
  'section:has([aria-label="Pokémon with these types"]), section[aria-label="Suggestions"], [aria-label="Uncovered commons"], [aria-label="Good against"], [aria-label="Bad against"], [data-testid="mini-grid"]';

/** What people aim at or read by position. Grid squares are covered by the box around the grid. */
const WATCHED = 'button:not([data-square]), a, input[type="text"], h1, [data-testid="type-callout"], div:has(> table)';

interface Watched extends Window {
  watchedPlaces?: Map<Element, { readonly x: number; readonly y: number; readonly textY: number }>;
}

/**
 * Runs an action and fails if anything watched that was there before has moved on the page. Things
 * may appear or go away. `ignore` leaves out elements inside a matching one.
 */
export async function expectNothingMoves(
  page: Page,
  what: string,
  action: () => Promise<unknown>,
  ignore = '[data-never]',
): Promise<void> {
  const measure = (args: {
    selector: string;
    ignored: string;
    results: string;
    compare: boolean;
  }): readonly string[] => {
    const watched: Watched = window;
    const places = new Map<Element, { x: number; y: number; textY: number }>();
    /** How far the page and any scrolling columns around it have been scrolled. */
    const scrolled = (element: Element): { x: number; y: number } => {
      let [x, y] = [window.scrollX, window.scrollY];
      for (let box = element.parentElement; box && box !== document.documentElement; box = box.parentElement) {
        x += box.scrollLeft;
        y += box.scrollTop;
      }
      return { x, y };
    };
    for (const element of document.querySelectorAll(args.selector)) {
      if (element.closest(args.ignored) || element.closest(args.results)) continue;
      const box = element.getBoundingClientRect();
      if (box.width === 0) continue;
      // The text can move inside a button that stays put.
      const range = document.createRange();
      range.selectNodeContents(element);
      const inside = range.getBoundingClientRect();
      const text = element.matches('button') && inside.width > 0 ? inside : box;
      const offset = scrolled(element);
      places.set(element, {
        x: box.x + offset.x,
        y: box.y + offset.y,
        textY: text.y + offset.y,
      });
    }
    const before = watched.watchedPlaces;
    watched.watchedPlaces = places;
    if (!args.compare || !before) return [];
    return [...places].flatMap(([element, now]) => {
      const then = before.get(element);
      if (!then) return [];
      const moves = [now.x - then.x, now.y - then.y, now.textY - then.textY].map(Math.round);
      if (moves.every((move) => Math.abs(move) < 1)) return [];
      const name = element.getAttribute('aria-label') ?? element.textContent.slice(0, 30);
      return [`${element.tagName} "${name}" by ${moves.join(', ')}`];
    });
  };
  await page.evaluate(measure, { selector: WATCHED, ignored: ignore, results: RESULT_LISTS, compare: false });
  await action();
  const moved = await page.evaluate(measure, { selector: WATCHED, ignored: ignore, results: RESULT_LISTS, compare: true });
  expect.soft(moved.slice(0, 4), `moved by ${what}`).toEqual([]);
}
