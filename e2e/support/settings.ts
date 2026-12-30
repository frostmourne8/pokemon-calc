import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';

/** Opens the settings, does something there, and closes them again. */
export async function inSettings(page: Page, action: () => Promise<unknown>): Promise<void> {
  const button = page.getByRole('button', { name: 'Settings', exact: true });
  await button.click();
  await action();
  await page.keyboard.press('Escape');
  await expect(button).toHaveAttribute('aria-expanded', 'false');
}

export async function chooseGame(page: Page, id: string): Promise<void> {
  await inSettings(page, () => page.getByRole('combobox', { name: 'Game', exact: true }).selectOption(id));
}
