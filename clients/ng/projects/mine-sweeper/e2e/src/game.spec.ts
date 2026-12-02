import { expect, type Locator, type Page, test } from '@playwright/test';

test('starts an easy game and cycles a cell through its marks', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'Easy' }).click();
  const cells = page.locator('mswp-game-main-minefield-cell button');
  await expect(cells).toHaveCount(81);
  const first = cells.first();
  await expect(first).toHaveCSS('width', '24px');
  await expect(first).toHaveCSS('height', '24px');
  await expect(first).toBeInViewport({ ratio: 1 });
  await expect(cells.last()).toBeInViewport({ ratio: 1 });
  for (const mark of ['🚩', '?', '']) {
    await first.click({ button: 'right' });
    await expect(first).toHaveText(mark);
  }
  expect(errors).toEqual([]);
});

test('starts a custom game with the entered dimensions', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Custom' }).click();
  for (const label of ['Width', 'Height', 'Mine Count']) {
    await expect(page.getByRole('spinbutton', { name: label })).toBeInViewport({ ratio: 1 });
  }
  await page.getByRole('spinbutton', { name: 'Width' }).fill('12');
  await page.getByRole('spinbutton', { name: 'Height' }).fill('10');
  await page.getByRole('button', { name: 'Custom' }).click();
  await expect(page.locator('mswp-game-main-minefield-cell button')).toHaveCount(120);
});

async function fixEasyMines(page: Page) {
  // The ten draws place mines at the end of the candidate list in column order.
  await page.evaluate(() => {
    const original = Math.random;
    let draws = 10;
    Math.random = () => {
      if (--draws === 0) Math.random = original;
      return 0.999999;
    };
  });
}

async function chord(page: Page, number: Locator, preview: Locator) {
  await number.hover();
  await page.mouse.down({ button: 'left' });
  await page.mouse.down({ button: 'right' });
  await expect(preview).toHaveClass(/pressed/);
  await page.mouse.up({ button: 'left' });
  await page.mouse.up({ button: 'right' });
  await expect(preview).not.toHaveClass(/pressed/);
}

test('chords with both mouse buttons, shows a loss, and resets with F2', async ({ page }) => {
  await page.clock.install();
  await page.goto('./');
  await page.getByRole('button', { name: 'Easy' }).click();
  const cells = page.locator('mswp-game-main-minefield-cell button');
  const clock = page.getByLabel('Elapsed seconds');
  const mines = page.getByLabel('Remaining mines');
  await cells.nth(72).click({ button: 'right' }); // Mine at (8, 0)
  await expect(mines).toHaveText('009');
  await expect(clock).toHaveText('000');
  await fixEasyMines(page);
  const number = cells.nth(63); // (7, 0) touches two mines.
  await number.click();
  await expect(number).toHaveText('2');
  await expect(clock).not.toHaveText('000');
  await page.clock.fastForward(2500);
  expect(Number(await clock.textContent())).toBeGreaterThanOrEqual(3);
  await chord(page, number, cells.nth(54));
  await expect(cells.nth(54)).toHaveAccessibleName(/Unrevealed/);
  await cells.nth(54).click({ button: 'right' }); // Wrong flag at (6, 0)
  await chord(page, number, cells.nth(73));
  await expect(page.getByText('Game over', { exact: true })).toBeVisible();
  await expect(cells.nth(73)).toHaveAccessibleName(/Detonated mine/);
  await expect(cells.nth(54)).toHaveAccessibleName(/Wrong flag/);
  await expect(cells.nth(72)).toHaveText('🚩');
  await expect(cells.first()).toHaveAccessibleName(/Unrevealed/);
  await expect(cells.first()).toBeDisabled();
  const stopped = await clock.textContent();
  await page.clock.fastForward(2500);
  await expect(clock).toHaveText(stopped!);
  await page.keyboard.press('F2');
  await expect(clock).toHaveText('000');
  await expect(mines).toHaveText('010');
  await expect(cells.first()).toBeEnabled();
  await expect(cells.nth(73)).toHaveAccessibleName(/Unrevealed/);
});

test('wins without flags, saves the preset time and restarts from the face', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Easy' }).click();
  await fixEasyMines(page);
  const cells = page.locator('mswp-game-main-minefield-cell button');
  await cells.first().click();
  await expect(page.getByText('You won!', { exact: true })).toBeVisible();
  await expect(cells.filter({ hasText: '🚩' })).toHaveCount(10);
  await expect(page.getByLabel('Remaining mines')).toHaveText('000');
  const time = Number(await page.getByLabel('Elapsed seconds').textContent());
  expect(time).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'New game' }).click();
  await expect(cells.first()).toBeEnabled();
  await expect(page.getByLabel('Elapsed seconds')).toHaveText('000');
  await page.reload();
  await page.getByRole('button', { name: 'Easy' }).click();
  await page.getByText('Best times').click();
  await expect(page.locator('dd').first()).toHaveText(time + ' s');
  await expect(page.locator('dd').last()).toHaveText('—');
});

test('validates custom input and starts the densest board', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Custom' }).click();
  const start = page.getByRole('button', { name: 'Custom' });
  const mineCount = page.getByLabel('Mine Count');
  for (const invalid of ['', '0', '10.5', '65']) {
    await mineCount.fill(invalid);
    await expect(start).toBeDisabled();
  }
  await page.getByLabel('Width').fill('30');
  await page.getByLabel('Height').fill('24');
  await mineCount.fill('667');
  await start.click();
  const cells = page.locator('mswp-game-main-minefield-cell button');
  await expect(cells).toHaveCount(720);
  await cells.last().click();
  await expect(cells.last()).toHaveClass(/open/);
  await expect(page.getByLabel('Elapsed seconds')).not.toHaveText('000');
  await page.getByRole('button', { name: 'Difficulty' }).click();
  await expect(page.getByRole('button', { name: 'Hard' })).toBeVisible();
});

test.describe('touch controls', () => {
  test.use({ hasTouch: true });

  test('long presses flag cells and a double tap opens the neighbors', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: 'Easy' }).tap();
    const cells = page.locator('mswp-game-main-minefield-cell button');
    const number = cells.nth(63);
    await fixEasyMines(page);
    await number.tap();
    await expect(number).toHaveText('2');
    const touch = await page.context().newCDPSession(page);
    for (const mine of [cells.nth(72), cells.nth(73)]) {
      const bounds = (await mine.boundingBox())!;
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }],
      });
      await expect(mine).toHaveText('🚩');
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    await expect(page.getByLabel('Remaining mines')).toHaveText('008');
    await number.tap();
    await number.tap();
    await expect(cells.nth(54)).toHaveAccessibleName(/Empty/);
    await expect(page.getByText('Game over', { exact: true })).toHaveCount(0);
  });
});
