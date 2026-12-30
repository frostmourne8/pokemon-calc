import type { Page } from '@playwright/test';

/**
 * Adds a member that is just types, as older saves have, the way another tab would. Handy for its short name and
 * for having no picture.
 */
export async function addCustom(page: Page, types: readonly string[], name?: string): Promise<void> {
  await page.evaluate(
    ([key, added]) => {
      const save = JSON.parse(localStorage.getItem(key) ?? '{}') as { readonly team: readonly unknown[] };
      localStorage.setItem(key, JSON.stringify({ ...save, team: [...save.team, added] }));
      window.dispatchEvent(new StorageEvent('storage', { key }));
    },
    [
      'pokemon-calc.picks',
      { type1: types[0]?.slice(0, 3), type2: types[1]?.slice(0, 3) ?? null, attacks: [], ...(name !== undefined && { name }) },
    ] as const,
  );
}

/** Opens "Find by type" and picks some. */
export async function findByType(page: Page, ...types: readonly string[]): Promise<void> {
  await page.getByRole('button', { name: 'Find by type' }).click();
  for (const name of types) await page.getByRole('group', { name: 'Types' }).getByRole('button', { name }).click();
}

/** Finds a real Pokémon by name and adds it to the team, on the Team tab. */
export async function addReal(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Add Pokémon' }).click();
  await page.getByRole('combobox', { name: 'Search by name' }).fill(name);
  await page.getByRole('option', { name }).first().click();
  await page.getByRole('button', { name: 'Add to team' }).click();
}
