import type { Page } from '@playwright/test';

/** Makes up a Pokémon and adds it to the team, on the Team tab. */
export async function addCustom(page: Page, types: readonly string[], name?: string): Promise<void> {
  await page.getByRole('button', { name: 'Add Pokémon' }).click();
  await page.getByRole('button', { name: 'Make a custom Pokémon' }).click();
  for (const type of types) {
    await page.getByRole('group', { name: 'Types' }).getByRole('button', { name: type }).click();
  }
  await page.getByRole('button', { name: 'Use this Pokémon' }).click();
  await page.getByRole('button', { name: 'Add to team' }).click();
  if (name === undefined) return;
  await page.getByRole('button', { name: /^Edit / }).last().click();
  await page.getByLabel('Name (optional)').fill(name);
  await page.getByRole('button', { name: /^Done with / }).click();
}
