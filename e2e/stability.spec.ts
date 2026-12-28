import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { expectNothingMoves } from './support/movement';

const inGroup = (page: Page, group: string, name: string): Locator =>
  page.getByRole('group', { name: group, exact: true }).getByRole('button', { name, exact: true });

/** Clicks each button in a group, expecting nothing to move. */
async function clickAll(
  page: Page,
  scope: Page | Locator,
  group: string,
  names: readonly string[],
  ignore?: string,
): Promise<void> {
  const buttons = scope.getByRole('group', { name: group, exact: true });
  for (const name of names) {
    const button = buttons.getByRole('button', { name, exact: true });
    await expectNothingMoves(page, `${group}: ${name}`, () => button.click(), ignore);
  }
}

async function buildTeam(page: Page, members: readonly (readonly string[])[]): Promise<void> {
  await page.goto('/team');
  for (const [index, types] of members.entries()) {
    await page.getByRole('button', { name: 'Add Pokémon' }).click();
    const picker = page.getByRole('group', { name: `Pokémon ${index + 1}`, exact: true });
    for (const type of types) {
      await picker.getByRole('group', { name: 'Types' }).getByRole('button', { name: type }).click();
    }
  }
}

const WIDE_ATTACKS = ['Electric', 'Fighting', 'Psychic', 'Ground'];
const TEAM = [['Fire', 'Flying'], ['Water', 'Ground'], ['Electric', 'Steel'], ['Fighting']];

test('choosing types, attacks, cutoffs and squares moves nothing on the Pokémon tab', async ({ page }) => {
  await page.goto('/');
  for (const [view, attacks] of [['My Pokémon', 'Attacks'], ['Opponent', 'Extra attacks']] as const) {
    await inGroup(page, 'View', view).click();
    await clickAll(page, page, 'Types', ['Dragon', 'Fairy']);
    await clickAll(page, page, attacks, WIDE_ATTACKS);
    await clickAll(page, page, 'Types', ['Fairy', 'Rock', 'Dragon', 'Ghost']);
    for (const text of ['', '1', '0.2', 'x', '3']) {
      await expectNothingMoves(page, `cutoff "${text}"`, () => page.getByLabel('Good above').fill(text));
    }
    for (const square of ['0-0', '6-14', '2-8', '13-0']) {
      await expectNothingMoves(page, `square ${square}`, () =>
        page.locator(`[data-square="${square}"]`).click(),
      );
    }
  }
});

test('setting up a battle moves nothing', async ({ page }) => {
  await buildTeam(page, TEAM);
  await page.getByRole('link', { name: 'Battle' }).click();
  // A new opponent reorders the ranking, which is the point of it.
  const ranking = '[aria-label="Team ranking"]';
  const opponent = page.getByRole('group', { name: 'Opponent', exact: true });
  await clickAll(page, opponent, 'Types', ['Dragon', 'Fairy'], ranking);
  await clickAll(page, opponent, 'Extra attacks', WIDE_ATTACKS, ranking);
  for (const name of ['Fire/Flying', 'Water/Ground', 'Fighting', 'Electric/Steel']) {
    await expectNothingMoves(page, `ranking: ${name}`, () =>
      page.getByRole('button', { name: `Battle with ${name}`, exact: true }).click(),
      // The controls for trying attacks appear above it on small screens.
      name === 'Fire/Flying' ? ranking : undefined,
    );
  }
  await clickAll(page, page, 'Try attacks', WIDE_ATTACKS, ranking);
  // Rows also lose their note about trying other attacks.
  await expectNothingMoves(
    page,
    'saving',
    () => page.getByRole('button', { name: 'Save to team' }).click(),
    ranking,
  );
});

test('editing and highlighting move nothing on the Team tab', async ({ page }) => {
  await buildTeam(page, TEAM);
  const picker = page.getByRole('group', { name: 'Pokémon 4', exact: true });
  await clickAll(page, picker, 'Types', ['Psychic', 'Psychic']);
  await clickAll(page, picker, 'Attacks', WIDE_ATTACKS);
  for (const number of [1, 2]) {
    await expectNothingMoves(page, `highlight ${number}`, () =>
      page.getByRole('button', { name: `Highlight Pokémon ${number}` }).click(),
    );
  }
  for (const text of ['', '0.2', '3']) {
    await expectNothingMoves(page, `cutoff "${text}"`, () => page.getByLabel('Good above').fill(text));
  }
  for (const square of ['0-0', '16-16', '4-6']) {
    await expectNothingMoves(page, `square ${square}`, () =>
      page.locator(`[data-square="${square}"]`).click(),
    );
  }

  const file = {
    format: 'pokemon-calc-team',
    version: 1,
    team: [{ type1: 'Fir', type2: null, attacks: [] }],
  };
  await page.getByLabel('Team file to import').setInputFiles({
    name: 'my-team.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await expect(page.getByText('Imported 1 Pokémon')).toBeVisible();
  await page.getByRole('button', { name: 'Edit Pokémon 1' }).click();
  await clickAll(page, page, 'Types', ['Water']);
});

test('changing tab leaves the tab names where they are', async ({ page }) => {
  await page.goto('/');
  for (const name of ['Battle', 'Team', 'Type chart', 'Pokémon']) {
    await expectNothingMoves(page, `tab ${name}`, async () => {
      await page.getByRole('link', { name, exact: true }).click();
      await expect(page.getByRole('link', { name, exact: true })).toHaveAttribute('aria-current', 'page');
    });
  }
});

test('searching by name moves nothing', async ({ page }) => {
  await page.goto('/');
  await inGroup(page, 'Types', 'Fire').click();
  const search = page.getByLabel('Search by name');
  await expectNothingMoves(page, 'typing a name', () => search.fill('garch'));
  await expectNothingMoves(page, 'going back', () => search.press('Escape'));
});
