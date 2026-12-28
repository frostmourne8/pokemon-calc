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

/** Takes the cutoffs from one end to the other, expecting nothing to move, and back to the defaults. */
async function stepCutoffs(page: Page): Promise<void> {
  for (const [name, presses] of [
    ['Lower good above', 6],
    ['Raise good above', 6],
    ['Lower bad below', 1],
    ['Raise bad below', 1],
  ] as const) {
    for (let press = 1; press <= presses; press += 1) {
      await expectNothingMoves(page, `${name}, ${press}`, () => page.getByRole('button', { name }).click());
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
    await stepCutoffs(page);
    for (const square of ['0-0', '6-14', '2-8', '17-0']) {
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
  await clickAll(page, page, 'Try attacks', ['Fighting', 'Psychic', 'Ground', 'Dragon'], ranking);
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
  await clickAll(page, picker, 'Attacks', ['Electric', 'Psychic', 'Ground', 'Dragon']);
  for (const number of [1, 2]) {
    await expectNothingMoves(page, `highlight ${number}`, () =>
      page.getByRole('button', { name: `Highlight Pokémon ${number}` }).click(),
    );
  }
  await stepCutoffs(page);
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

test('pointing at suggestions changes the counts and moves nothing', async ({ page }, { project }) => {
  test.skip(project.name === 'phone', 'Touch screens have no pointer to hover with');
  await buildTeam(page, TEAM);
  const add = page.getByRole('list', { name: 'Suggested teammates' }).getByRole('button', { name: /^Add / });
  const preview = page.getByRole('list', { name: 'Team members' }).getByText('→');
  await add.first().scrollIntoViewIfNeeded();
  const filling = page.getByRole('grid').getByText('+', { exact: true });
  let previews = 0;
  for (let index = 0; index < 5; index += 1) {
    await expectNothingMoves(page, `suggestion ${index}`, () => add.nth(index).hover());
    previews += await preview.count();
    await expect(filling).not.toHaveCount(0);
  }
  expect(previews).toBeGreaterThan(0);
  await page.mouse.move(0, 0);
  await expect(preview).toHaveCount(0);
  await expect(filling).toHaveCount(0);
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
