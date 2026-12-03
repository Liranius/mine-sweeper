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
  const bounds = (await first.boundingBox())!;
  expect(bounds.width).toBeGreaterThanOrEqual(34);
  expect(bounds.height).toBe(bounds.width);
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
  await page.getByRole('button', { name: 'Start game' }).click();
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
  await expect(page.getByRole('button', { name: 'Share', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Share game' })).toBeVisible();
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
  await page.getByLabel('Best times').click();
  await expect(page.locator('dd').first()).toHaveText(time + ' s');
  await expect(page.locator('dd').last()).toHaveText('—');
});

test('shares the public game link and preserves play when sharing is cancelled', async ({
  page,
}) => {
  await page.goto('./?source=private');
  await page.evaluate(() => {
    Object.defineProperties(navigator, {
      canShare: { value: (data: ShareData) => !!data.url && !data.files },
      share: {
        value: async (data: ShareData) => {
          sessionStorage.setItem('share-game', JSON.stringify(data));
          throw new DOMException('Cancelled', 'AbortError');
        },
      },
    });
  });
  await page.getByRole('button', { name: 'Easy' }).click();
  const cells = page.locator('mswp-game-main-minefield-cell button');
  await cells.first().click({ button: 'right' });
  await cells.last().click();
  const share = page.getByRole('button', { name: 'Share game' });
  await expect(share).toBeInViewport({ ratio: 1 });
  const bounds = (await share.boundingBox())!;
  expect(Math.min(bounds.width, bounds.height)).toBeGreaterThanOrEqual(44);
  await share.click();
  await expect(share).toBeEnabled();
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('share-game')!))).toEqual({
    title: '扫雷 Minesweeper',
    url: 'https://www.liranius.com/minesweeper/',
  });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(cells.first()).toHaveText('🚩');
  await expect(cells.last()).toHaveClass(/open/);
  await expect(page.getByLabel('Elapsed seconds')).not.toHaveText('000');
});

test('offers a selectable game link when native sharing or clipboard access fails', async ({
  page,
}) => {
  await page.goto('./');
  await page.evaluate(() => {
    Object.defineProperties(navigator, {
      share: { value: undefined, configurable: true },
      clipboard: {
        value: { writeText: async (url: string) => sessionStorage.setItem('copied', url) },
        configurable: true,
      },
    });
  });
  await page.getByRole('button', { name: 'Easy' }).click();
  const share = page.getByRole('button', { name: 'Share game' });
  const dialog = page.getByRole('dialog', { name: 'Share game' });
  const url = 'https://www.liranius.com/minesweeper/';
  await share.click();
  await expect(dialog).toBeInViewport({ ratio: 1 });
  await dialog.getByRole('button', { name: 'Copy link' }).click();
  await expect(dialog.getByRole('status')).toHaveText('Link copied');
  expect(await page.evaluate(() => sessionStorage.getItem('copied'))).toBe(url);
  await dialog.getByRole('button', { name: 'Close' }).click();
  await page.evaluate(() => {
    Object.defineProperties(navigator, {
      canShare: { value: () => true },
      share: {
        value: async () => {
          throw new DOMException('Blocked', 'NotAllowedError');
        },
      },
      clipboard: { value: undefined },
    });
  });
  await share.click();
  const input = dialog.getByRole('textbox', { name: 'Game link' });
  await expect(input).toHaveValue(url);
  expect(
    await input.evaluate(
      (el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight,
    ),
  ).toBe(true);
  await dialog.getByRole('button', { name: 'Copy link' }).click();
  await expect(input).toBeFocused();
  await expect(input).toHaveJSProperty('selectionEnd', url.length);
  await expect(dialog.getByRole('status')).toHaveText('Select and copy the link above.');
});

test('shares the winning PNG and keeps the result when the system sheet is cancelled', async ({
  page,
}) => {
  await page.goto('./');
  await page.evaluate(() => {
    Object.defineProperties(navigator, {
      canShare: { value: (data: ShareData) => data.files?.[0].type === 'image/png' },
      share: {
        value: async ({ files }: ShareData) => {
          const file = files?.[0];
          if (file instanceof File && file.size > 0) sessionStorage.setItem('shared', file.name);
          throw new DOMException('Cancelled', 'AbortError');
        },
      },
    });
  });
  await page.getByRole('button', { name: 'Easy' }).click();
  const share = page.getByRole('button', { name: 'Share', exact: true });
  await expect(share).toHaveCount(0);
  await fixEasyMines(page);
  await page.locator('mswp-game-main-minefield-cell button').first().click();
  await expect(share).toBeVisible();
  const time = Number(await page.getByLabel('Elapsed seconds').textContent());
  expect(time).toBeGreaterThan(0);
  await share.click();
  const dialog = page.getByRole('dialog', { name: 'Share result' });
  const poster = dialog.getByRole('img', { name: /New best/ });
  await expect(poster).toHaveJSProperty('naturalWidth', 1080);
  await expect(poster).toHaveJSProperty('naturalHeight', 1620);
  await dialog.getByRole('button', { name: 'Share image' }).click();
  expect(await page.evaluate(() => sessionStorage.getItem('shared'))).toBe(
    `minesweeper-easy-${time}s.png`,
  );
  await expect(dialog.getByRole('button', { name: 'Share image' })).toBeEnabled();
  await expect(dialog.getByRole('status')).toBeHidden();
  await page.keyboard.press('F2');
  await expect(dialog).toHaveCount(0);
  await expect(share).toHaveCount(0);
});

test('saves a poster offline and offers the game link when native sharing is unavailable', async ({
  page,
  context,
}) => {
  await page.goto('./');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.evaluate(async () => {
    // Wait for the worker to finish prefetching before going offline.
    await fetch('manifest.webmanifest');
    Object.defineProperties(navigator, {
      canShare: { value: undefined },
      clipboard: { value: undefined },
    });
    localStorage.setItem('minesweeper.best.easy', '1');
  });
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Easy' }).click();
  await fixEasyMines(page);
  await page.locator('mswp-game-main-minefield-cell button').first().click();
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('img')).toHaveAttribute(
    'alt',
    /^easy · 9 × 9 · 10 mines · \d+ seconds$/,
  );
  await expect(dialog.getByRole('button', { name: 'Share image' })).toHaveCount(0);
  const download = page.waitForEvent('download');
  await dialog.getByRole('link', { name: 'Save image' }).click();
  expect(await (await download).failure()).toBeNull();
  await dialog.getByRole('button', { name: 'Copy link' }).click();
  await expect(dialog.getByRole('status')).toHaveText('https://www.liranius.com/minesweeper/');
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByText('You won!')).toBeVisible();
});

test('validates custom input and starts the densest board', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Custom' }).click();
  const start = page.getByRole('button', { name: 'Start game' });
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

  test('keeps touch mode separate from mouse actions and resets it on a new game', async ({
    page,
  }) => {
    await page.goto('./');
    await page.getByRole('button', { name: 'Easy' }).tap();
    const cells = page.locator('mswp-game-main-minefield-cell button');
    const reveal = page.getByRole('button', { name: 'Reveal', exact: true });
    const flag = page.getByRole('button', { name: 'Flag', exact: true });
    await expect(reveal).toHaveAttribute('aria-pressed', 'true');
    await flag.tap();
    for (const i of [0, 1, 2]) await cells.nth(i).tap();
    await expect(page.getByLabel('Remaining mines')).toHaveText('007');
    await cells.first().tap();
    await expect(cells.first()).toHaveText('?');
    await cells.first().tap();
    await expect(cells.first()).toHaveAccessibleName(/Unrevealed/);
    await expect(page.getByLabel('Elapsed seconds')).toHaveText('000');
    await cells.first().click();
    await expect(cells.first()).toHaveClass(/open/);
    await expect(cells.nth(1)).toHaveText('🚩');
    await page.getByRole('button', { name: 'New game' }).tap();
    await expect(reveal).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByLabel('Remaining mines')).toHaveText('010');
  });

  test('chords a number in Flag mode only when the flag count matches', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: 'Easy' }).tap();
    const cells = page.locator('mswp-game-main-minefield-cell button');
    await fixEasyMines(page);
    await cells.nth(63).tap();
    await page.getByRole('button', { name: 'Flag', exact: true }).tap();
    await cells.nth(72).tap();
    await cells.nth(63).tap();
    await expect(cells.nth(54)).toHaveAccessibleName(/Unrevealed/);
    await cells.nth(73).tap();
    await cells.nth(63).tap();
    await expect(cells.nth(54)).toHaveAccessibleName(/Empty/);
  });

  test('pans to all four corners and pinches without playing a turn', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: 'Hard' }).tap();
    const field = page.locator('mswp-game-main-minefield');
    const cells = field.locator('button');
    const rect = (await field.boundingBox())!;
    const x = rect.x + rect.width / 2;
    const y = rect.y + rect.height / 2;
    const touch = await page.context().newCDPSession(page);
    type Point = { x: number; y: number };
    const send = (
      type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel',
      ...points: Point[]
    ) =>
      touch.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map((p, id) => ({ ...p, id })),
      });
    const size = async () => (await cells.first().boundingBox())!.width;
    expect(await size()).toBe(40);
    await send('touchStart', { x, y });
    await send('touchCancel');
    await send('touchStart', { x, y });
    await send('touchMove', { x: x + 10, y });
    await send('touchEnd');
    await page.getByRole('button', { name: 'Flag', exact: true }).tap();
    const center = async () => {
      const grid = (await field.locator('.tiles').boundingBox())!;
      return { col: ((x - grid.x) * 30) / grid.width, row: ((y - grid.y) * 16) / grid.height };
    };
    const anchor = await center();
    await send('touchStart', { x: x - 48, y }, { x: x + 48, y });
    await send('touchMove', { x: x - 70, y }, { x: x + 70, y });
    await send('touchEnd');
    expect(await size()).toBeGreaterThan(50);
    const scaled = await center();
    expect(Math.abs(scaled.col - anchor.col)).toBeLessThan(0.1);
    expect(Math.abs(scaled.row - anchor.row)).toBeLessThan(0.1);
    const zoomIn = page.getByRole('button', { name: 'Zoom in' });
    const zoomOut = page.getByRole('button', { name: 'Zoom out' });
    const previous = await size();
    await zoomOut.tap();
    expect(await size()).toBeLessThan(previous);
    await zoomIn.tap();
    expect(await size()).toBeCloseTo(previous);
    const drag = async (dx: number, dy: number) => {
      await send('touchStart', { x: x - dx / 2, y: y - dy / 2 });
      await send('touchMove', { x: x + dx / 2, y: y + dy / 2 });
      await send('touchEnd');
    };
    const goToCorner = async (right: boolean, bottom: boolean, index: number) => {
      const dx = rect.width * 0.78 * (right ? -1 : 1);
      const dy = rect.height * 0.78 * (bottom ? -1 : 1);
      const repeats = Math.ceil(Math.max((30 * 64) / Math.abs(dx), (16 * 64) / Math.abs(dy)));
      for (let i = 0; i < repeats; i++) await drag(dx, dy);
      await expect(cells.nth(index)).toBeInViewport({ ratio: 1 });
    };
    await goToCorner(false, false, 0);
    await goToCorner(true, false, 464);
    await goToCorner(true, true, 479);
    await goToCorner(false, true, 15);
    await expect(field.locator('.open')).toHaveCount(0);
    await expect(page.getByLabel('Remaining mines')).toHaveText('099');
    await expect(page.getByLabel('Elapsed seconds')).toHaveText('000');
    await expect(zoomIn).toBeInViewport({ ratio: 1 });
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.documentElement.scrollHeight <= innerHeight,
      ),
    ).toBe(true);
    await cells.nth(15).tap();
    await expect(cells.nth(15)).toHaveText('🚩');
    await page.getByRole('button', { name: 'Reveal', exact: true }).tap();
    await cells.nth(14).tap();
    await page.setViewportSize({
      width: rect.width < 400 ? 800 : 390,
      height: rect.width < 400 ? 360 : 844,
    });
    await expect(cells.nth(15)).toHaveText('🚩');
    await expect(cells.nth(14)).toHaveClass(/open/);
    await expect(page.getByLabel('Elapsed seconds')).not.toHaveText('000');
  });

  test('long presses flag once and a single tap opens the neighbors', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
    await page.goto('./');
    const vibrations: number[] = [];
    await page.exposeFunction('recordVibration', (ms: number) => vibrations.push(ms));
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'vibrate', {
        value: Reflect.get(window, 'recordVibration'),
      });
    });
    await page.getByRole('button', { name: 'Easy' }).tap();
    const cells = page.locator('mswp-game-main-minefield-cell button');
    const number = cells.nth(63);
    await fixEasyMines(page);
    await number.tap();
    await expect(number).toHaveText('2');
    const touch = await page.context().newCDPSession(page);
    await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'));
    const first = cells.first();
    const rect = (await first.boundingBox())!;
    const point = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await page.clock.runFor(32);
    await expect(first).not.toHaveCSS('transform', 'none');
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: point.x + 12, y: point.y }],
    });
    await page.clock.runFor(32);
    await expect(first).toHaveCSS('transform', 'none');
    await page.clock.runFor(200);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(first).toHaveAccessibleName(/Unrevealed/);
    expect(vibrations).toEqual([]);
    for (const mine of [cells.nth(72), cells.nth(73)]) {
      const bounds = (await mine.boundingBox())!;
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }],
      });
      await page.clock.runFor(32);
      await expect(mine).not.toHaveCSS('transform', 'none');
      await page.clock.runFor(147);
      await expect(mine).toHaveAccessibleName(/Unrevealed/);
      await page.clock.runFor(17); // Cross 180 ms and let the next frame render.
      await expect(mine).toHaveText('🚩');
      await page.clock.runFor(500);
      await expect(mine).not.toHaveCSS('transform', 'none');
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.clock.runFor(32);
      await expect(mine).toHaveCSS('transform', 'none');
      await expect(mine).toHaveText('🚩');
    }
    await page.clock.resume();
    expect(vibrations).toEqual([10, 10]);
    await expect(page.getByLabel('Remaining mines')).toHaveText('008');
    await number.tap();
    await expect(cells.nth(54)).toHaveAccessibleName(/Empty/);
    await expect(page.getByText('Game over', { exact: true })).toHaveCount(0);
  });
});
