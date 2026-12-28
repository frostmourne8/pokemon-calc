import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

/** Fails unless the three run left to right without overlapping, all on screen. */
async function expectSideBySide(page: Page, columns: readonly Locator[]): Promise<void> {
  let end = 0;
  for (const column of columns) {
    await expect(column).toBeInViewport();
    const box = await column.boundingBox();
    expect(box?.x).toBeGreaterThanOrEqual(end);
    end = (box?.x ?? 0) + (box?.width ?? 0);
  }
  expect(end).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
}

/** The page itself has nowhere to scroll: only its columns do. It may keep room for a scrollbar. */
async function expectPageFits(page: Page): Promise<void> {
  const spare = await page.evaluate(() => {
    const { scrollHeight, clientHeight, scrollWidth, clientWidth } = document.documentElement;
    return Math.max(scrollHeight - clientHeight, scrollWidth - clientWidth);
  });
  expect(spare).toBeLessThanOrEqual(0);
}

for (const width of [1440, 1920]) {
  test.describe(`${width} wide`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('scrolls suggestions beside the team and its grid', async ({ page }) => {
      await page.goto('/team');
      await page.getByRole('list', { name: 'Suggested teammates' }).getByRole('button').first().click();
      const member = page.getByRole('list', { name: 'Team members' }).getByRole('heading');
      const grid = page.getByRole('region', { name: 'Coverage' }).getByRole('grid');
      const suggestions = page.getByRole('region', { name: 'Suggestions' });
      await expectSideBySide(page, [page.getByRole('list', { name: 'Team members' }), grid, suggestions]);
      await expect(grid).toBeInViewport({ ratio: 1 });
      await expectPageFits(page);

      const more = suggestions.getByRole('button', { name: /^Show all/ });
      await expect(more).not.toBeInViewport();
      await suggestions.hover();
      await page.mouse.wheel(0, 5000);
      await expect(more).toBeInViewport();
      await expect(member).toBeInViewport({ ratio: 1 });
      await expect(grid).toBeInViewport({ ratio: 1 });
    });

    test('shows a Pokémon, its grid and its matchups side by side', async ({ page }) => {
      await page.goto('/');
      for (const [view, picker, gridName, results] of [
        ['My Pokémon', 'Your Pokémon', 'Coverage', 'Matchups'],
        ['Opponent', 'Opponent', 'Your options', 'What to use'],
      ] as const) {
        await page.getByRole('button', { name: view, exact: true }).click();
        const group = page.getByRole('group', { name: picker, exact: true });
        await group.getByRole('group', { name: 'Types' }).getByRole('button', { name: 'Fire' }).click();
        const grid = page.getByRole('region', { name: gridName }).getByRole('grid');
        await expectSideBySide(page, [group, grid, page.getByRole('region', { name: results })]);
        await expect(grid).toBeInViewport({ ratio: 1 });
        await expectPageFits(page);
      }
    });

    test('shows both sides of a battle beside the result', async ({ page }) => {
      await page.goto('/battle');
      const sides = ['Opponent', 'Your Pokémon'].map((name) =>
        page.getByRole('group', { name, exact: true }),
      );
      for (const side of sides) {
        await side.getByRole('group', { name: 'Types' }).getByRole('button', { name: 'Fire' }).click();
      }
      await expectSideBySide(page, [...sides, page.getByRole('region', { name: 'With these attacks' })]);
      await expectPageFits(page);
    });
  });
}
