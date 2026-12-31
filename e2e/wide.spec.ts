import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { captureScreen } from './support/screenshots';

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

    test('shows everything a search finds while adding to the team', async ({ page }, testInfo) => {
      await page.goto('/team');
      await page.getByRole('button', { name: 'Add Pokémon' }).click();
      await page.getByRole('combobox', { name: 'Search by name' }).fill('ar');
      const list = page.getByRole('listbox');
      const results = list.getByRole('option');
      await expect(results).toHaveCount(8);
      await expect(list).toBeInViewport({ ratio: 1 });
      await captureScreen(page, testInfo, `team-add-search-${width}`);

      // The second is the lowest window with columns.
      for (const height of [900, 640]) {
        await page.setViewportSize({ width, height });
        await results.first().hover();
        await page.mouse.wheel(0, 2000);
        await results.last().hover();
        await expect(results.last()).toBeInViewport({ ratio: 1 });
      }
      await expectPageFits(page);
    });

    test('shows who a Pokémon is beside its grid, with its attacks below that', async ({ page }) => {
      await page.goto('/');
      await page.getByRole('combobox', { name: 'Search by name' }).fill('Garchomp');
      await page.getByRole('option', { name: /Garchomp/ }).first().click();
      const grid = page.getByRole('region', { name: 'Coverage' }).getByRole('grid');
      await expect(page.getByRole('table', { name: 'By leveling up' })).toBeAttached();
      const used = page.getByRole('region', { name: 'Attacks used' });
      await expectSideBySide(page, [page.getByRole('region', { name: 'Defences' }), grid, used]);
      const above = await grid.boundingBox();
      const attacks = await page.getByRole('region', { name: 'Attacks it learns' }).boundingBox();
      expect(attacks?.y).toBeGreaterThan((above?.y ?? 0) + (above?.height ?? 0));
      expect(attacks?.x).toBeLessThan((above?.x ?? 0) + 1);
    });

    test('shows the opponent, what it has used and who to send out side by side, as tall as each other', async ({ page }) => {
      await page.goto('/battle');
      const bottomOf = (panel: Locator): Promise<number> => panel.evaluate((one) => Math.round(one.getBoundingClientRect().bottom));
      const who = page.getByRole('group', { name: 'Opponent' }).locator('..');
      expect(await bottomOf(who)).toBe(await bottomOf(page.getByText(/^Choose the Pokémon you are up against/).locator('..')));
      await page.getByRole('combobox', { name: 'Search by name' }).fill('Gyarados');
      await page.getByRole('option', { name: 'Gyarados' }).first().click();
      const regions = ['Defences', 'Attacks it has used', 'Who to send out'].map((name) => page.getByRole('region', { name }));
      const list = page.locator('summary', { hasText: 'By leveling up' });
      await expect(list).toBeVisible();
      await expectSideBySide(page, regions);
      /** Where the panels around them end. */
      const ends = (): Promise<readonly number[]> =>
        Promise.all(regions.map((one) => bottomOf(one.locator('..'))));
      const [end = 0, ...others] = await ends();
      expect(others).toEqual([end, end]);
      await list.click();
      const [left, middle, right] = await ends();
      expect([left, right]).toEqual([end, end]);
      expect(middle).toBeGreaterThan(end);
    });
  });
}
