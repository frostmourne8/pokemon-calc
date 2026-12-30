import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { expectNothingMoves } from './support/movement';
import { captureScreen } from './support/screenshots';
import { chooseGame, inSettings } from './support/settings';
import { addCustom } from './support/team';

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
  await page.getByRole('button', { name: 'Make a custom Pokémon' }).click();
  const attacks = page.getByRole('group', { name: 'Attacks', exact: true });
  await page.getByRole('group', { name: 'Types' }).getByRole('button', { name: 'Fire' }).click();
  await page.getByRole('group', { name: 'Types' }).getByRole('button', { name: 'Flying' }).click();
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'pokemon-custom');
  await page.getByRole('button', { name: 'Use this Pokémon' }).click();
  await attacks.getByRole('button', { name: /^Electric/ }).click();
  await inSettings(page, async () => {
    for (let press = 0; press < 2; press += 1) await page.getByRole('button', { name: 'Lower good cutoff' }).click();
  });
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'pokemon');

  await page.reload();
  await expect(attacks.getByRole('button', { name: 'Electric' })).toHaveAttribute('aria-pressed', 'true');
  await inSettings(page, () => expect(page.getByRole('status', { name: 'Good at' })).toHaveText('2×'));
});

test('shows what a real Pokémon can do', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Search by name' }).fill('Garchomp');
  await page.getByRole('option', { name: /Garchomp/ }).first().click();
  const levels = page.getByRole('table', { name: 'By leveling up' });
  await expect(levels.getByRole('row', { name: /Dragon Claw/ })).toContainText('80 Atk');
  await expect(page.getByRole('region', { name: 'Base stats' })).toContainText('600');
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'pokemon-real');

  const machines = page.getByRole('table', { name: 'From TMs' });
  await expect(machines).toBeHidden();
  await page.getByText('From TMs').click();
  await machines.getByRole('button', { name: /^Fire Blast/ }).click();
  await expect(page.getByRole('list', { name: 'Attacks used' })).toContainText('Fire Blast');
  await expect(machines).toBeVisible();
  const widths = await Promise.all(
    [machines, page.getByRole('region', { name: 'Attacks it learns' })].map((part) => part.boundingBox()),
  );
  expect(widths[0]?.width).toBeLessThanOrEqual(widths[1]?.width ?? 0);
  await expectNoSidewaysScroll(page);
  // What is open stays open for the next Pokémon.
  await page.getByRole('combobox', { name: 'Search by name' }).fill('Lucario');
  await page.getByRole('option', { name: /Lucario/ }).first().click();
  await expect(machines.getByRole('row', { name: /Aura Sphere/ })).toBeVisible();
  await expectNoSidewaysScroll(page);
});

test('uses the team on the Pokémon tab', async ({ page }, testInfo) => {
  await page.goto('/team');
  await addCustom(page, ['Fire', 'Flying']);
  await addCustom(page, ['Water']);
  await addCustom(page, ['Steel', 'Bug'], 'Forge');
  await page.getByRole('link', { name: 'Pokémon', exact: true }).click();
  await page.getByRole('group', { name: 'Your team' }).getByRole('button', { name: 'Fire/Flying' }).click();
  await expect(page.getByRole('region', { name: 'Coverage' })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'pokemon-member');

  await page.getByRole('combobox', { name: 'Search by name' }).fill('Lucario');
  await page.getByRole('option', { name: /Lucario/ }).first().click();
  await page.getByRole('button', { name: 'Replace a member' }).click();
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'pokemon-replace');
  const members = page.getByRole('region', { name: 'Replace a member' });
  await expectNothingMoves(page, 'pointing at a member', () => members.getByRole('listitem').nth(1).hover());
  await expectNothingMoves(page, 'pressing a member', () => members.getByRole('button', { name: /^Water/ }).click());
  await expect(page.getByRole('button', { name: /but not after the swap$/ }).first()).toBeVisible();
  await captureScreen(page, testInfo, 'pokemon-replace-preview');
  await members.getByRole('button', { name: 'Replace Water' }).click();
  await expect(page.getByText('Took the place of Water.')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Your team' }).getByRole('button')).toHaveText(['Fire/Flying', 'Lucario', 'Forge']);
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
  for (const type of ['Water', 'Fire', 'Electric']) await addCustom(page, [type]);
  await addCustom(page, ['Dragon'], 'W'.repeat(20));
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
  for (const types of members) await addCustom(page, types);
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
  await addCustom(page, ['Fire']);
  await addCustom(page, ['Water', 'Ground']);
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
  await page.getByRole('button', { name: 'Edit Pokémon 2' }).click();
  await page.getByLabel('Name (optional)').fill('W'.repeat(25));
  const longest = 'W'.repeat(20);
  await expect(page.getByRole('heading', { name: longest })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'team-named');
  await page.reload();
  await expect(page.getByRole('heading', { name: longest })).toBeVisible();
});

test('adds a real Pokémon with its attacks, and edits and removes it', async ({ page }, testInfo) => {
  await page.goto('/team');
  await addCustom(page, ['Fire']);
  await page.getByRole('button', { name: 'Add Pokémon' }).click();
  await expectNoSidewaysScroll(page);
  await page.getByRole('button', { name: 'Make a custom Pokémon' }).click();
  for (const type of ['Dragon', 'Ground']) {
    await page.getByRole('group', { name: 'Types' }).getByRole('button', { name: type }).click();
  }
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'team-add-custom');
  await page.getByRole('button', { name: 'Choose Garchomp' }).click();
  await expect(page.getByRole('list', { name: 'Attacks used' })).toContainText('Earthquake');
  const levels = page.getByRole('table', { name: 'By leveling up' });
  const machines = page.getByRole('table', { name: 'From TMs' });
  await expect(levels).toBeHidden();
  await page.locator('summary', { hasText: 'By leveling up' }).click();
  await expect(levels).toBeVisible();
  await page.locator('summary', { hasText: 'From TMs' }).click();
  await expect(machines).toBeVisible();
  await expect(levels).toBeHidden();
  // The whole list goes down the page, with nothing to scroll sideways or on its own.
  const clipped = await machines.locator('..').evaluate((box) => [
    box.scrollWidth - box.clientWidth,
    box.scrollHeight - box.clientHeight,
  ]);
  expect(clipped).toEqual([0, 0]);
  await expect(page.getByRole('region', { name: 'Attacks', exact: true })).toBeVisible();
  await expectNothingMoves(page, 'choosing an attack', () => machines.getByRole('button', { name: /^Fire Fang/ }).click());
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'team-add');

  // The grid follows along in the corner while it is out of view.
  const mini = page.getByRole('button', { name: 'Go to the coverage grid' });
  await machines.getByRole('row', { name: /^TM08/ }).evaluate((row) => {
    row.scrollIntoView();
  });
  if ((page.viewportSize()?.width ?? 0) < 1408) {
    await expect(mini).toBeInViewport({ ratio: 1 });
    await captureScreen(page, testInfo, 'team-mini', false);
    await mini.click();
    await expect(page.getByRole('grid')).toBeInViewport({ ratio: 0.5 });
  }
  await expect(mini).toHaveCount(0);
  await page.getByRole('button', { name: 'Add to team' }).click();
  await expect(page.getByRole('heading', { name: 'Garchomp' })).toBeVisible();

  await page.getByRole('button', { name: 'Edit Garchomp' }).click();
  await expect(page.getByRole('list', { name: 'Attacks used' }).last()).toContainText('Fire Fang');
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'team-edit');
  await page.getByRole('button', { name: 'Done with Garchomp' }).click();

  await page.getByRole('link', { name: 'See Garchomp' }).click();
  await expect(page.getByRole('button', { name: 'Garchomp', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('list', { name: 'Attacks used' })).toContainText('Fire Fang');
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
  await page.goBack();
  await expectNothingMoves(page, 'asking', () => page.getByRole('button', { name: 'Remove Garchomp' }).click());
  await expectNoSidewaysScroll(page);
  await expect(page.getByRole('button', { name: 'Keep Garchomp' })).toBeInViewport({ ratio: 1 });
  await captureScreen(page, testInfo, 'team-remove');
  await page.getByRole('button', { name: 'Yes, remove Garchomp' }).click();
  await expect(page.getByRole('heading', { name: 'Garchomp' })).toHaveCount(0);
});

test('exports everything and imports it again', async ({ page }, testInfo) => {
  await page.goto('/team');
  await addCustom(page, ['Fire'], 'Blaze');
  await page.goto('/caught');
  const pikachu = page.getByRole('checkbox', { name: 'Pikachu', exact: true });
  await pikachu.check();
  // The file has every game's, not only those of the one being played.
  await chooseGame(page, 'sword-shield');
  const settings = page.getByRole('button', { name: 'Settings', exact: true });
  await expectNothingMoves(page, 'opening the settings', () => settings.click());
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^pokecalc-\d{4}-\d{2}-\d{2}\.json$/);
  const file = testInfo.outputPath('mine.json');
  await download.saveAs(file);

  await page.keyboard.press('Escape');
  await chooseGame(page, 'scarlet-violet');
  await pikachu.uncheck();
  await page.getByRole('link', { name: 'Team', exact: true }).click();
  await page.getByRole('button', { name: 'Remove Blaze' }).click();
  await page.getByRole('button', { name: 'Yes, remove Blaze' }).click();
  await expect(page.getByRole('heading', { name: 'Blaze' })).toBeHidden();
  await settings.click();
  const choosing = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await (await choosing).setFiles(file);
  await expect(page.getByText('Imported 1 team and 1 caught Pokémon from mine.json.')).toBeVisible();
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'settings-imported');
  await page.reload();
  await chooseGame(page, 'scarlet-violet');
  await expect(page.getByRole('heading', { name: 'Blaze' })).toBeVisible();
  await page.goto('/caught');
  await expect(pikachu).toBeChecked();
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
  for (const types of members) await addCustom(page, types);
  await expect(page.getByText('Covers 68 of 113 type combinations.')).toBeVisible();
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'team-full');
  await page.getByRole('tab', { name: 'Suggested attacks' }).click();
  await expect(page.getByRole('list', { name: 'Suggested attacks' })).toBeVisible();
  await captureScreen(page, testInfo, 'suggested-attacks-full');
  await inSettings(page, async () => {
    for (let press = 0; press < 2; press += 1) await page.getByRole('button', { name: 'Lower good cutoff' }).click();
  });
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
  await addCustom(page, ['Fire']);
  await page.goto('/');
  await page.getByRole('button', { name: 'Make a custom Pokémon' }).click();
  await page.getByRole('group', { name: 'Types' }).getByRole('button', { name: 'Fire' }).click();
  await page.getByRole('button', { name: 'Use this Pokémon' }).click();
  await chooseGame(page, 'gen-4');
  await chooseGame(page, 'sword-shield');
  await inSettings(page, async () => {
    await expect(page.getByLabel('Include DLC')).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('combobox', { name: 'Game', exact: true })).toBeInViewport({ ratio: 1 });
    await expectNoSidewaysScroll(page);
  });
  // About the widest filter there is, with the help button still inside the panel.
  await page.goto('/team');
  await page.locator('[data-square="6-10"]').click();
  const help = page.getByRole('button', { name: 'About suggestions' });
  await help.scrollIntoViewIfNeeded();
  await expect(help).toBeInViewport({ ratio: 1 });
  // The options are beside each other from a little wider than this, where they only just fit.
  for (const width of [345, 353, 360, 385, 390, 320]) {
    await page.setViewportSize({ width, height: 640 });
    await expectNoSidewaysScroll(page);
    const label = await page.getByText('Extra attacks', { exact: true }).boundingBox();
    const panel = await page.getByRole('region', { name: 'Suggestions' }).boundingBox();
    expect((label?.x ?? 0) + (label?.width ?? 0), `at ${width}`).toBeLessThanOrEqual((panel?.x ?? 0) + (panel?.width ?? 0));
  }
  await page.locator('[data-square="6-10"]').click();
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
  await addCustom(page, ['Fire']);
  await other.getByLabel('Search by name').fill('Lucario');
  await other.getByRole('option', { name: /Lucario/ }).first().click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Pokémon 1' })).toBeVisible();
});

test('keeps a team for each game', async ({ page }) => {
  await page.goto('/team');
  const members = page.getByRole('list', { name: 'Team members' }).getByRole('heading');
  await addCustom(page, ['Fire']);
  await expect(members).toHaveCount(1);
  await chooseGame(page, 'sword-shield');
  await expect(members).toHaveCount(0);
  await page.reload();
  await expect(members).toHaveCount(0);
  await chooseGame(page, 'scarlet-violet');
  await expect(members).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Pokémon 1' })).toContainText('Fire');
});

test('finds real Pokémon, suggests teammates and follows the game', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByLabel('Search by name').fill('garch');
  await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(1);
  await captureScreen(page, testInfo, 'search');
  await page.getByRole('option', { name: /^Garchomp/ }).click();
  await expect(page.getByRole('region', { name: 'Base stats' })).toBeVisible();
  await page.getByRole('button', { name: 'Make a custom Pokémon' }).click();
  for (const name of ['Ground', 'Dragon']) await page.getByRole('group', { name: 'Types' }).getByRole('button', { name }).click();
  const matching = page.getByRole('region', { name: 'Pokémon with these types' });
  await matching.scrollIntoViewIfNeeded();
  const art = matching.getByRole('button', { name: 'Choose Garchomp' }).locator('img');
  await expect.poll(() => art.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(96);
  await captureScreen(page, testInfo, 'real-pokemon');
  await matching.getByRole('button', { name: 'Choose Garchomp' }).click();
  await expect(page.getByRole('region', { name: 'Coverage' })).toBeVisible();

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
  await captureScreen(page, testInfo, 'suggested-teammates-no-extras');
  await extras.check();
  await page.getByRole('tab', { name: 'Suggested attacks' }).click();
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'suggested-attacks');
  await page.getByRole('tab', { name: 'Suggested teammates' }).click();
  await expect(suggestions.getByRole('listitem').first()).toHaveText(shownFirst ?? '');

  await chooseGame(page, 'brilliant-diamond');
  await captureScreen(page, testInfo, 'suggested-teammates-other-game');
  await chooseGame(page, 'gen-1');
  await page.getByRole('link', { name: 'Type chart' }).click();
  await expect(page.getByRole('columnheader')).toHaveCount(15);
  await page.reload();
  await inSettings(page, () =>
    expect(page.getByRole('combobox', { name: 'Game', exact: true })).toHaveValue('gen-1'),
  );
  await captureScreen(page, testInfo, 'chart-gen-1');
});

test('checks off what is caught, keeps it, and suggests from it', async ({ page }, testInfo) => {
  await page.goto('/caught');
  const filter = page.getByLabel('Filter by name');
  const box = (name: string): Locator => page.getByRole('checkbox', { name, exact: true });
  await page.mouse.wheel(0, 3000);
  await expect(filter).toBeInViewport();
  for (const name of ['Tinkaton', 'Pikachu']) {
    await filter.fill(name);
    await expectNothingMoves(page, `checking off ${name}`, () => box(name).check());
  }
  await filter.fill('');
  await expect(page.getByText(/^2 of \d+ caught$/)).toBeVisible();
  await expectNoSidewaysScroll(page);
  await captureScreen(page, testInfo, 'caught');
  await page.reload();
  await expect(box('Pikachu')).toBeChecked();

  await page.getByRole('link', { name: 'Team', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Only caught' }).check();
  const lines = page.getByRole('list', { name: 'Suggested teammates' });
  await expect(lines.getByRole('button', { name: /^Add Tinkaton,/ })).toBeVisible();
  await expect(lines.getByRole('button', { name: /^Add Tinkatink,.*not caught/ })).toBeVisible();
  await expect(lines.getByRole('button', { name: /^Add Klefki,/ })).toHaveCount(0);
  await expectNoSidewaysScroll(page);
});

test('suggests only what can be had by a level', async ({ page }) => {
  await page.goto('/team');
  const level = page.getByLabel('Max level');
  await chooseGame(page, 'scarlet-violet');
  const add = page.getByRole('list', { name: 'Suggested teammates' }).getByRole('button', { name: /^Add / });
  await inSettings(page, () => level.pressSequentially('20'));
  await expect(add.first()).toContainText('Lv.');
  await expectNoSidewaysScroll(page);
  await page.reload();
  await inSettings(page, async () => {
    await expect(level).toHaveValue('20');
    await level.fill('');
  });
  await expect(page.getByText("can't be had by level 20")).toHaveCount(0);
});

test('offers the starters first, with evolutions that slide out over the rest', async ({ page }, testInfo) => {
  await page.goto('/team');
  const starters = page.getByRole('list', { name: 'Starters', exact: true });
  const suggestions = page.getByRole('list', { name: 'Suggested teammates' });
  await starters.scrollIntoViewIfNeeded();
  const tops = (): Promise<readonly number[]> =>
    starters.getByRole('listitem').evaluateAll((items) => items.map((item) => item.getBoundingClientRect().top));
  expect(new Set(await tops()).size).toBe(1);
  // Between the two, because the page itself may scroll.
  const distance = async (): Promise<number> =>
    ((await suggestions.boundingBox())?.y ?? 0) - ((await starters.boundingBox())?.y ?? 0);
  const before = await distance();
  for (const name of ['Sprigatito', 'Fuecoco', 'Quaxly']) {
    await starters.getByRole('button', { name: `The rest of ${name}'s line` }).click();
    const rest = starters.getByRole('group', { name: `The rest of ${name}'s line` });
    await expect(rest.getByRole('button')).toHaveCount(2);
    await captureScreen(page, testInfo, `starters-${name}`);
    const row = await starters.boundingBox();
    for (const button of await rest.getByRole('button').all()) {
      const box = await button.boundingBox();
      expect(box?.x).toBeGreaterThanOrEqual(row?.x ?? 0);
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual((row?.x ?? 0) + (row?.width ?? 0) + 1);
    }
    await page.keyboard.press('Escape');
    await expect(rest).toHaveCount(0);
  }
  await page.getByRole('button', { name: 'About suggestions' }).click();
  await captureScreen(page, testInfo, 'suggestions-help');
  await page.keyboard.press('Escape');
  expect(await distance()).toBe(before);
  await expectNoSidewaysScroll(page);
  await starters.getByRole('button', { name: /^Add Fuecoco,/ }).click();
  await expect(starters).toHaveCount(0);
  await expect(page.getByText('Added Fuecoco.')).toBeVisible();
});

test('describes attacks that are pointed at, tapped or tabbed to', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Search by name' }).fill('Garchomp');
  await page.getByRole('option', { name: /Garchomp/ }).first().click();
  const row = page.getByRole('table', { name: 'By leveling up' }).getByRole('row', { name: /Bite/ });
  const tip = page.getByRole('tooltip');
  await row.scrollIntoViewIfNeeded();
  const isTouch = testInfo.project.use.hasTouch === true;
  await expectNothingMoves(page, 'a description', async () => {
    await (isTouch ? row.tap() : row.hover());
    await expect(tip).toHaveText('30% chance to make the target flinch.');
  });
  await expect(tip).toBeInViewport({ ratio: 1 });
  await expect(tip).toHaveCSS('opacity', '1');
  await captureScreen(page, testInfo, 'attack-description');
  await page.keyboard.press('Escape');
  await expect(tip).toBeHidden();

  await row.getByRole('button').focus();
  await page.keyboard.press('Tab');
  const focused = page.locator(':focus-visible');
  await expect(tip).toHaveText((await focused.getAttribute('aria-description')) ?? 'an attack');
  await expect(tip).toBeInViewport({ ratio: 1 });
});
