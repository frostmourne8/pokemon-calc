import type { Page, TestInfo } from '@playwright/test';

/** Waits for finite animations and transitions (screen fades, bar fills) so shots show the settled look. */
async function settleAnimations(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const finite = document
      .getAnimations()
      .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity);
    await Promise.all(finite.map((a) => a.finished.catch(() => undefined)));
  });
}

/**
 * Saves full-page screenshots to `e2e/screenshots/<project>/<name>.png` (light theme) and
 * `<name>.dark.png` (dark theme), git-ignored, so people and agents can look at what each screen
 * renders at every size in both themes. With `fullPage` off, they
 * show only what is in view. The page is left in the light scheme Playwright starts in.
 */
export async function captureScreen(page: Page, testInfo: TestInfo, name: string, fullPage = true): Promise<void> {
  const base = `e2e/screenshots/${testInfo.project.name}/${name}`;
  await settleAnimations(page);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.screenshot({ path: `${base}.png`, fullPage });
  await page.emulateMedia({ colorScheme: 'dark' });
  await settleAnimations(page);
  await page.screenshot({ path: `${base}.dark.png`, fullPage });
  await page.emulateMedia({ colorScheme: 'light' });
}
