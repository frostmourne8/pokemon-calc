import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { expectNothingMoves } from './support/movement';
import { inSettings } from './support/settings';
import { addCustom } from './support/team';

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
  for (const types of members) await addCustom(page, types);
}

/** Takes the cutoffs from one end to the other, expecting nothing to move, and back to the defaults. */
async function stepCutoffs(page: Page, ignore?: string): Promise<void> {
  await inSettings(page, async () => {
    for (const [name, presses] of [
      ['Lower good cutoff', 6],
      ['Raise good cutoff', 6],
      ['Lower bad cutoff', 1],
      ['Raise bad cutoff', 1],
    ] as const) {
      for (let press = 1; press <= presses; press += 1) {
        await expectNothingMoves(page, `${name}, ${press}`, () => page.getByRole('button', { name }).click(), ignore);
      }
    }
  });
}

const WIDE_ATTACKS = ['Electric', 'Fighting', 'Psychic', 'Ground'];
const TEAM = [['Fire', 'Flying'], ['Water', 'Ground'], ['Electric', 'Steel'], ['Fighting']];

test('choosing types, attacks, cutoffs and squares moves nothing on the Pokémon tab', async ({ page }) => {
  await page.goto('/');
  // Those that match are listed between the types and what was there already.
  const below = 'div:has(> div > [aria-label="Choose a Pokémon"]) > :not(:has([aria-label="Choose a Pokémon"]))';
  await page.getByRole('button', { name: 'Find by type' }).click();
  await clickAll(page, page, 'Types', ['Dragon', 'Flying', 'Flying', 'Ground', 'Dragon', 'Ghost'], below);
  await page.getByRole('button', { name: 'Find by type' }).click();
  await addCustom(page, ['Rock', 'Ghost']);
  await page.getByRole('group', { name: 'Your team' }).getByRole('button').click();
  const stacked = (page.viewportSize()?.width ?? 0) < 896;
  for (const name of WIDE_ATTACKS) {
    const button = page.getByRole('group', { name: 'Attacks', exact: true }).getByRole('button', { name });
    await expectNothingMoves(page, `Attacks: ${name}`, () => button.click());
  }
  // The lists of common matchups are above the attacks to choose, and unusual cutoffs can put nearly all in one.
  await stepCutoffs(page, stacked ? 'main' : '[role="group"][aria-label="Attacks"]');
  for (const square of ['0-0', '6-14', '2-8', '17-0']) {
    await expectNothingMoves(page, `square ${square}`, () =>
      page.locator(`[data-square="${square}"]`).click(),
    );
  }
});

test('choosing real attacks moves nothing', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Search by name' }).fill('Garchomp');
  await page.getByRole('option', { name: /Garchomp/ }).first().click();
  await page.getByText('From TMs').click();
  const table = page.getByRole('table', { name: 'From TMs' });
  for (const name of [/^Fire Fang/, /^Iron Head/, /^Fire Blast/, /^Iron Head/, /^Surf/, /^Surf/]) {
    await expectNothingMoves(page, String(name), () => table.getByRole('button', { name }).click());
  }
});

test('setting up a battle moves nothing', async ({ page }) => {
  await buildTeam(page, TEAM);
  await page.getByRole('link', { name: 'Battle' }).click();
  // What it has used reorders the ranking, which is the point of it.
  const results = 'section:has([aria-label="Team, best first"])';
  await page.getByRole('combobox', { name: 'Search by name' }).fill('Gyarados');
  await page.getByRole('option', { name: 'Gyarados' }).first().click();
  await expectNothingMoves(page, 'opening a list', () => page.locator('summary', { hasText: 'By leveling up' }).click(), 'details');
  // The page scrolls, not what is in it.
  const scrollers = await page.locator('main *').evaluateAll((all) =>
    all.filter((one) => /auto|scroll/.test(getComputedStyle(one).overflowY) && one.scrollHeight > one.clientHeight).length,
  );
  expect(scrollers).toBe(0);
  // On small screens the ranking is above these.
  const stacked = (page.viewportSize()?.width ?? 0) < 896;
  const table = page.getByRole('table', { name: 'By leveling up' });
  for (const name of ['Ice Fang', 'Crunch', 'Hyper Beam', 'Ice Fang']) {
    await expectNothingMoves(page, name, () => table.getByRole('button', { name }).click(), stacked ? 'main' : results);
  }
});

test('editing and highlighting move nothing on the Team tab', async ({ page }) => {
  await buildTeam(page, TEAM);
  // Makes the line above the grid longer.
  await inSettings(page, () => page.getByLabel('Max level').fill('30'));
  await page.getByRole('button', { name: 'Edit Pokémon 4' }).click();
  const attacks = page.getByRole('group', { name: 'Attacks', exact: true });
  // The numbers are part of their names.
  for (const name of ['Electric', 'Psychic', 'Ground', 'Dragon']) {
    await expectNothingMoves(page, `Attacks: ${name}`, () => attacks.getByRole('button', { name }).click());
  }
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
  await page.getByLabel('File to import').setInputFiles({
    name: 'my-team.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await expect(page.getByText('Imported 1 team')).toBeAttached();
  await page.getByRole('button', { name: 'Edit Pokémon 1' }).click();
  await expectNothingMoves(page, 'Attacks: Water', () => attacks.getByRole('button', { name: 'Water' }).click());
});

// The first has mostly what others evolve from, the second mostly what evolved.
for (const section of ['Level 10–19', 'Level 30–39']) test(`opening a card in ${section} moves no other card and stays on the page`, async ({ page }) => {
  await page.goto('/caught');
  const openers = page.getByRole('region', { name: section }).getByRole('button', { name: /^The rest of/ });
  const settled = (): Promise<unknown> =>
    page.evaluate(() => Promise.allSettled(document.getAnimations().map(({ finished }) => finished)));
  // A whole row of them on any screen, so that some are at each edge.
  for (let index = 0; index < 12; index += 1) {
    const opener = openers.nth(index);
    await opener.scrollIntoViewIfNeeded();
    const place = opener.locator('xpath=ancestor::li');
    const edges = async (locator: Locator): Promise<readonly [left: number, right: number]> => {
      const { x = NaN, width = NaN } = (await locator.boundingBox()) ?? {};
      return [x, x + width];
    };
    const [placeLeft, placeRight] = await edges(place);
    const [, listRight] = await edges(opener.locator('xpath=ancestor::ul'));
    // Always on the right.
    expect(Math.abs((await edges(opener))[1] - placeRight)).toBeLessThan(3);
    await expectNothingMoves(page, `card ${index}`, () => opener.press('Enter'), 'li:has([aria-expanded="true"])');
    const panel = page.getByRole('group', { name: /^The rest of/ });
    await expect(panel).toHaveCount(1);
    await settled();
    for (const label of await panel.locator('label').all()) {
      const { x = -1, width = 0 } = (await label.boundingBox()) ?? {};
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + width).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
    }
    // To the right too, unless that takes more room than there is.
    const shown = await Promise.all((await place.locator('label').all()).map(edges));
    const opensRight = Math.min(...shown.map(([left]) => left)) >= placeLeft;
    const fillsUp = Math.max(...shown.map(([, right]) => right)) > listRight - 12;
    expect(opensRight || fillsUp).toBe(true);
    await opener.press('Enter');
    await expect(panel).toHaveCount(0);
    // Back in its place before the next one is measured.
    await settled();
  }
});

test('pointing at suggestions changes the counts and moves nothing', async ({ page }, { project }) => {
  test.skip(project.name === 'phone', 'Touch screens have no pointer to hover with');
  await buildTeam(page, TEAM);
  const add = page.getByRole('list', { name: 'Suggested teammates' }).getByRole('button', { name: /^Add / });
  const preview = page.getByRole('list', { name: 'Team members' }).getByText('→');
  await add.first().scrollIntoViewIfNeeded();
  const filling = page.getByRole('grid').getByRole('button', { name: /but would be by/ });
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

test('trying out a replacement moves nothing, and asks who makes way', async ({ page }, { project }) => {
  await buildTeam(page, [...TEAM, ['Ghost'], ['Normal']]);
  const newcomers = page.getByRole('list', { name: 'Suggested replacements' }).getByRole('button', { name: /^Swap in / });
  const first = newcomers.and(page.locator(':enabled')).first();
  await first.scrollIntoViewIfNeeded();
  const label = (await first.getAttribute('aria-label')) ?? '';
  const name = /^Swap in ([^,]+)/.exec(label)?.[1] ?? '';
  if (project.name !== 'phone') {
    await expectNothingMoves(page, 'pointing', () => first.hover());
    await expect(page.getByRole('grid').getByRole('button', { name: /but would be by/ })).not.toHaveCount(0);
  }
  const under = page.getByRole('list', { name: /^Who .+ could replace$/ }).first().getByRole('button');
  await expectNothingMoves(page, 'asking about one under it', () => under.first().click());
  // The button that was pressed is gone, which mustn't end the preview.
  await expect(page.getByRole('grid').getByRole('button', { name: /but would be by/ })).not.toHaveCount(0);
  const cancel = page.getByRole('button', { name: /^Keep / });
  await expectNothingMoves(page, 'saying no', () => cancel.click());
  await expect(cancel).toHaveCount(0);
  await first.click();
  // Wherever the list was, what to do next is in view.
  await expect(page.getByText(`Who makes way for ${name}?`)).toBeInViewport();
  const leavers = page.getByRole('button', { name: /^Replace .+ with / });
  const best = page.locator('[data-choice]:focus');
  await expect(best).toBeInViewport({ ratio: 1 });
  // Not under the question, either.
  const question = await page.getByRole('button', { name: 'Cancel' }).boundingBox();
  const { y = 0 } = (await best.boundingBox()) ?? {};
  expect(y).toBeGreaterThanOrEqual((question?.y ?? 0) + (question?.height ?? 0));
  await page.keyboard.press('Escape');
  await expect(leavers).toHaveCount(0);
  await expect(first).toBeInViewport();
  await first.click();
  await leavers.first().click();
  await expect(page.getByText(/^Replaced .+ with .+\.$/)).toBeVisible();
  await expect(page.getByRole('list', { name: 'Team members' }).getByRole('heading', { name })).toBeVisible();
});

test('pointing at members highlights what they cover and moves nothing', async ({ page }, { project }) => {
  test.skip(project.name === 'phone', 'Touch screens have no pointer to hover with');
  await buildTeam(page, TEAM);
  const members = page.getByRole('list', { name: 'Team members' }).getByRole('button', { name: /^Highlight / });
  const highlighted = page.getByRole('grid').getByRole('button', { name: /, highlighted/ });
  for (const [index, member] of (await members.all()).entries()) {
    await expectNothingMoves(page, `member ${index}`, () => member.hover());
    await expect(highlighted).not.toHaveCount(0);
  }
  await page.mouse.move(0, 0);
  await expect(highlighted).toHaveCount(0);
});

test('going through an evolution line leaves it where it is', async ({ page }) => {
  await page.goto('/');
  const search = page.getByRole('combobox', { name: 'Search by name' });
  await search.fill('Gible');
  await search.press('Enter');
  const line = page.getByRole('group', { name: 'Evolutions' }).getByRole('button');
  await expect(line).toHaveCount(3);
  // What is below goes by who it is.
  const below = '[class*="side"]';
  for (const index of [1, 2, 0]) {
    await expectNothingMoves(page, `evolution ${index}`, () => line.nth(index).click(), below);
    await expect(line.nth(index)).toHaveAttribute('aria-pressed', 'true');
  }
});

test('changing tab leaves the tab names where they are', async ({ page }) => {
  await page.goto('/');
  for (const name of ['Battle', 'Team', 'Caught', 'Type chart', 'Pokémon']) {
    await expectNothingMoves(page, `tab ${name}`, async () => {
      await page.getByRole('link', { name, exact: true }).click();
      await expect(page.getByRole('link', { name, exact: true })).toHaveAttribute('aria-current', 'page');
    });
  }
});

test('searching by name moves nothing', async ({ page }) => {
  await page.goto('/');
  const search = page.getByLabel('Search by name');
  await expectNothingMoves(page, 'typing a name', () => search.fill('garch'));
  await expectNothingMoves(page, 'going back', () => search.press('Escape'));
});
