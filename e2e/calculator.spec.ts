import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { captureScreen } from './support/screenshots';

let errors: string[] = [];

test.beforeEach(({ page }) => {
  errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

async function expectNoSidewaysScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

function choice(page: Page, picker: string, kind: 'Types' | 'Attacks' | 'Extra attacks' | 'Try attacks', type: string): Locator {
  return page
    .getByRole('group', { name: picker, exact: true })
    .getByRole('group', { name: kind })
    .getByRole('button', { name: type });
}

test('looks up a Pokémon and remembers it', async ({ page }, testInfo) => {
  await page.goto('/');
  await captureScreen(page, testInfo, 'pokemon-empty');
  await choice(page, 'Your Pokémon', 'Types', 'Fire').click();
  await choice(page, 'Your Pokémon', 'Types', 'Flying').click();
  await choice(page, 'Your Pokémon', 'Attacks', 'Electric').click();
  for (let press = 0; press < 2; press += 1) await page.getByRole('button', { name: 'Lower good above' }).click();
  await page.getByRole('combobox', { name: 'Attack type' }).selectOption('Fire');
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'pokemon');

  await page.reload();
  await expect(choice(page, 'Your Pokémon', 'Types', 'Fire')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('status', { name: 'Good above' })).toHaveText('2×');
});

test('finds what to use against an opponent', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Opponent', exact: true }).click();
  await choice(page, 'Opponent', 'Types', 'Grass').click();
  await choice(page, 'Opponent', 'Types', 'Steel').click();
  await page.getByRole('button', { name: 'Fire: very good', exact: true }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('Very good');
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'pokemon-opponent');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Opponent', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: 'Fire: very good', exact: true })).toBeVisible();
});

test('uses the team on the Pokémon tab', async ({ page }, testInfo) => {
  await page.goto('/team');
  for (const [index, types] of [['Fire', 'Flying'], ['Water'], ['Steel', 'Bug']].entries()) {
    await page.getByRole('button', { name: 'Add Pokémon' }).click();
    for (const type of types) {
      await choice(page, `Pokémon ${index + 1}`, 'Types', type).click();
    }
  }
  await page.getByLabel('Name (optional)').fill('Forge');
  await page.getByRole('link', { name: 'Pokémon', exact: true }).click();
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Fire/Flying' }).click();
  await expect(page.getByRole('region', { name: 'Coverage' })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'pokemon-member');

  await page.getByRole('button', { name: 'Opponent', exact: true }).click();
  await choice(page, 'Opponent', 'Types', 'Grass').click();
  await expect(page.getByRole('list', { name: 'Good matchups on your team' })).toContainText('Fire');
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'pokemon-opponent-team');
});

test('compares two Pokémon', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Battle' }).click();
  await choice(page, 'Your Pokémon', 'Types', 'Water').click();
  await choice(page, 'Your Pokémon', 'Types', 'Ground').click();
  await choice(page, 'Opponent', 'Types', 'Electric').click();
  await expect(page.getByText("It can't damage you")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'battle');
});

test('picks a team member for battle and ranks the team', async ({ page }, testInfo) => {
  await page.goto('/team');
  const members = ['Water', 'Fire', 'Electric', 'Dragon'];
  for (const [index, type] of members.entries()) {
    await page.getByRole('button', { name: 'Add Pokémon' }).click();
    await choice(page, `Pokémon ${index + 1}`, 'Types', type).click();
  }
  await page.getByLabel('Name (optional)').fill('W'.repeat(20));
  await page.getByRole('link', { name: 'Battle' }).click();
  await choice(page, 'Opponent', 'Types', 'Grass').click();
  const rows = page.getByRole('list', { name: 'Team ranking' }).locator(':scope > li');
  await expect(rows).toHaveCount(4);
  await expect(rows.first()).toContainText('Fire');
  await choice(page, 'Opponent', 'Extra attacks', 'Rock').click();
  await captureScreen(page, testInfo, 'battle-unchosen');
  const fire = page.getByRole('group', { name: 'Battle with' }).getByRole('button', { name: 'Fire' });
  // Anywhere on a ranking row picks that member.
  await rows.last().click({ position: { x: 12, y: 12 } });
  await expect(rows.last().getByRole('button')).toHaveAttribute('aria-pressed', 'true');
  await expect(fire).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('region', { name: 'With these attacks' })).toBeInViewport();
  await fire.click();
  await expect(rows.first().getByRole('button')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('region', { name: 'With these attacks' })).toContainText(
    'You have the edge',
  );
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'battle-team');
  await choice(page, 'Your Pokémon', 'Try attacks', 'Flying').click();
  await expect(rows.first()).toContainText('trying other attacks');
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'battle-trial');
  await page.setViewportSize({ width: 320, height: 640 });
  await expectNoSidewaysScroll(page);
  await page.reload();
  await expect(fire).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Reset attacks' })).toBeDisabled();
  await expect(rows.first()).not.toContainText('trying other attacks');
});

test('keeps both type callouts level', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'phone', 'The two sides are stacked on a phone');
  const expectLevel = async (): Promise<void> => {
    const callouts = page.getByTestId('type-callout');
    await expect(callouts).toHaveCount(2);
    const [left, right] = await Promise.all([
      callouts.first().boundingBox(),
      callouts.last().boundingBox(),
    ]);
    expect(right?.y).toBe(left?.y);
    expect(right?.height).toBe(left?.height);
  };
  await page.goto('/battle');
  await expectLevel();
  await page.goto('/team');
  const members = [['Electric', 'Fighting'], ['Water', 'Ground'], ['Normal'], ['Grass', 'Fairy']];
  for (const [index, types] of members.entries()) {
    await page.getByRole('button', { name: 'Add Pokémon' }).click();
    for (const type of types) await choice(page, `Pokémon ${index + 1}`, 'Types', type).click();
  }
  await page.getByRole('link', { name: 'Battle' }).click();
  await expectLevel();
  await choice(page, 'Opponent', 'Types', 'Psychic').click();
  await choice(page, 'Opponent', 'Types', 'Electric').click();
  const options = page.getByRole('group', { name: 'Battle with' }).getByRole('button');
  for (const option of await options.all()) {
    await option.click();
    await expectLevel();
  }
  await captureScreen(page, testInfo, 'battle-pills');
});

test('builds a team', async ({ page }, testInfo) => {
  await page.goto('/team');
  await captureScreen(page, testInfo, 'team-empty');
  await page.getByRole('button', { name: 'Add Pokémon' }).click();
  await choice(page, 'Pokémon 1', 'Types', 'Fire').click();
  await page.getByRole('button', { name: 'Add Pokémon' }).click();
  await choice(page, 'Pokémon 2', 'Types', 'Water').click();
  await choice(page, 'Pokémon 2', 'Types', 'Ground').click();
  const steel = page.getByRole('button', { name: 'Steel: covered by Fire, Water/Ground' });
  await steel.click();
  await expect(page.getByRole('region', { name: 'Coverage' }).getByRole('status')).toContainText('Covered by Fire, Water/Ground');
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'team');

  await page.getByRole('button', { name: 'Highlight Pokémon 2' }).click();
  await expect(page.getByText('Highlighted: 15 ')).toBeVisible();
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'team-highlight');

  // The longest name, without spaces, must still fit.
  await page.getByLabel('Name (optional)').fill('W'.repeat(25));
  const longest = 'W'.repeat(20);
  await expect(page.getByRole('heading', { name: longest })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'team-named');
  await page.reload();
  await expect(page.getByRole('heading', { name: longest })).toBeVisible();
});

test('exports a team and imports it again', async ({ page }, testInfo) => {
  await page.goto('/team');
  await page.getByRole('button', { name: 'Add Pokémon' }).click();
  await choice(page, 'Pokémon 1', 'Types', 'Fire').click();
  await page.getByLabel('Name (optional)').fill('Blaze');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export team' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^pokemon-team-\d{4}-\d{2}-\d{2}\.json$/);
  const file = testInfo.outputPath('team.json');
  await download.saveAs(file);

  await page.getByRole('button', { name: 'Remove Blaze' }).click();
  await expect(page.getByRole('heading', { name: 'Blaze' })).toBeHidden();
  const choosing = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Import team' }).click();
  await (await choosing).setFiles(file);
  await expect(page.getByRole('heading', { name: 'Blaze' })).toBeVisible();
  await expect(page.getByText('Imported 1 Pokémon from team.json.')).toBeVisible();
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'team-imported');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Blaze' })).toBeVisible();
});

test('shows overlaps in a full team', async ({ page }, testInfo) => {
  await page.goto('/team');
  const members = [
    ['Fire', 'Flying'],
    ['Water', 'Ground'],
    ['Grass', 'Poison'],
    ['Electric', 'Steel'],
    ['Dragon', 'Fairy'],
    ['Fighting', 'Dark'],
  ];
  for (const [index, types] of members.entries()) {
    await page.getByRole('button', { name: 'Add Pokémon' }).click();
    for (const type of types) await choice(page, `Pokémon ${index + 1}`, 'Types', type).click();
  }
  await page.getByRole('button', { name: 'Done with Pokémon 6' }).click();
  await expect(page.getByText('Covers 68 of 113 type combinations.')).toBeVisible();
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'team-full');
  await page.getByRole('tab', { name: 'Suggested attacks' }).click();
  await expect(page.getByRole('list', { name: 'Suggested attacks' })).toBeVisible();
  await captureScreen(page, testInfo, 'suggested-attacks-full');
  for (let press = 0; press < 2; press += 1) await page.getByRole('button', { name: 'Lower good above' }).click();
  await captureScreen(page, testInfo, 'suggested-attacks-many');
  await page.getByRole('button', { name: 'Highlight Pokémon 2' }).click();
  await captureScreen(page, testInfo, 'team-full-highlight');
});

test('shows the type chart', async ({ page }, testInfo) => {
  await page.goto('/chart');
  await expect(page.getByRole('rowheader')).toHaveCount(18);
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'chart');
});

test('fits a very narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/team');
  await page.getByRole('button', { name: 'Add Pokémon' }).click();
  await choice(page, 'Pokémon 1', 'Types', 'Fire').click();
  await page.goto('/');
  await choice(page, 'Your Pokémon', 'Types', 'Fire').click();
  await page.getByRole('combobox', { name: 'Game', exact: true }).selectOption('gen-4');
  await page.getByRole('combobox', { name: 'Game', exact: true }).selectOption('sword-shield');
  await expect(page.getByLabel('Include DLC')).toBeVisible();
  for (const path of ['/', '/battle', '/team', '/chart']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoSidewaysScroll(page);
  }
});

test('keeps a team built in one tab when another tab changes something', async ({ page, context }) => {
  await page.goto('/team');
  const other = await context.newPage();
  await other.goto('/');
  await page.getByRole('button', { name: 'Add Pokémon' }).click();
  await choice(page, 'Pokémon 1', 'Types', 'Fire').click();
  await choice(other, 'Your Pokémon', 'Types', 'Water').click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Pokémon 1' })).toBeVisible();
});

test('finds real Pokémon, suggests teammates and follows the game', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByLabel('Search by name').fill('garch');
  await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(1);
  await captureScreen(page, testInfo, 'search');
  await page.getByRole('option', { name: /^Garchomp/ }).click();
  const matching = page.getByRole('region', { name: 'Pokémon with these types' });
  await expect(matching.getByRole('button', { name: 'Choose Garchomp' })).toHaveAttribute('aria-pressed', 'true');
  await matching.scrollIntoViewIfNeeded();
  const art = matching.getByRole('button', { name: 'Choose Garchomp' }).locator('img');
  await expect.poll(() => art.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(96);
  await captureScreen(page, testInfo, 'real-pokemon');

  await page.getByRole('link', { name: 'Team', exact: true }).click();
  const suggestions = page.getByRole('list', { name: 'Suggested teammates' });
  await suggestions.getByRole('button').first().click();
  await expect(page.getByRole('list', { name: 'Team members' }).getByRole('heading')).toHaveCount(1);
  await suggestions.getByRole('button').last().scrollIntoViewIfNeeded();
  await captureScreen(page, testInfo, 'suggested-teammates');
  await page.getByRole('button', { name: 'Common', exact: true }).click();
  await expect(suggestions.getByText(/^\+\d+ unique$/).first()).toBeVisible();
  await captureScreen(page, testInfo, 'suggested-teammates-common');
  const shownFirst = await suggestions.getByRole('listitem').first().textContent();
  const [square] = await page.getByRole('grid').getByRole('button', { name: /: not covered$/ }).all();
  await square?.click();
  const clear = page.getByRole('button', { name: 'Clear chosen square' });
  await expect(clear).toBeVisible();
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'suggested-teammates-square');
  await clear.click();
  await page.getByRole('list', { name: 'Uncovered commons' }).getByRole('button').nth(6).click();
  await expect(clear).toBeVisible();
  await captureScreen(page, testInfo, 'suggested-teammates-pill');
  await clear.click();
  const extras = page.getByLabel('Extra attacks', { exact: true });
  await extras.uncheck();
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'suggested-teammates-own-types');
  await extras.check();
  await page.getByRole('tab', { name: 'Suggested attacks' }).click();
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'suggested-attacks');
  await page.getByRole('tab', { name: 'Suggested teammates' }).click();
  await expect(suggestions.getByRole('listitem').first()).toHaveText(shownFirst ?? '');

  await page.getByRole('combobox', { name: 'Game', exact: true }).selectOption('brilliant-diamond');
  await captureScreen(page, testInfo, 'suggested-teammates-other-game');
  await page.getByRole('combobox', { name: 'Game', exact: true }).selectOption('gen-1');
  await page.getByRole('link', { name: 'Type chart' }).click();
  await expect(page.getByRole('columnheader')).toHaveCount(15);
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Game', exact: true })).toHaveValue('gen-1');
  await captureScreen(page, testInfo, 'chart-gen-1');
});
