import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';

test('the production preview mounts the game only under /minesweeper/', async ({ request }) => {
  const redirect = await request.get('/minesweeper?launch=1', { maxRedirects: 0 });
  expect(redirect.status()).toBe(308);
  expect(redirect.headers().location).toBe('/minesweeper/?launch=1');
  expect((await request.get('/')).status()).toBe(404);
  expect((await request.get('/ngsw-worker.js')).status()).toBe(404);
});

test('offers an installable app and starts a fresh game offline', async ({ page, context }) => {
  const cachedManifest = await openFirstVisit(page);
  await expect(page.getByRole('button', { name: 'Easy' })).toBeVisible();
  const appUrl = page.url();
  expect(new URL(appUrl).pathname).toBe('/minesweeper/');
  expect(await page.evaluate(() => document.baseURI)).toBe(appUrl);
  const session = await context.newCDPSession(page);
  const { manifest, errors } = await session.send('Page.getAppManifest');
  expect(errors).toEqual([]);
  expect(manifest).toMatchObject({
    name: 'Minesweeper',
    id: appUrl,
    startUrl: appUrl,
    scope: appUrl,
  });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  expect(await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)).toBe(appUrl);
  expect((await session.send('Page.getInstallabilityErrors')).installabilityErrors).toEqual([]);

  expect(cachedManifest.display).toBe('standalone');
  expect(cachedManifest.icons).toEqual(
    expect.arrayContaining(
      ['any', 'maskable'].flatMap((purpose) =>
        [192, 512].map((size) =>
          expect.objectContaining({ sizes: `${size}x${size}`, type: 'image/png', purpose }),
        ),
      ),
    ),
  );
  await page.close();
  await context.setOffline(true);
  const offline = await context.newPage();
  const response = await offline.goto(appUrl);
  expect(response?.fromServiceWorker()).toBe(true);
  await checkOfflineIcons(offline, cachedManifest.icons);
  await offline.getByRole('button', { name: 'Easy' }).click();
  const cells = offline.locator('mswp-game-main-minefield-cell button');
  await expect(cells).toHaveCount(81);
  await cells.first().click();
  await expect(cells.first()).toHaveClass(/open/);
});

test('notifies an idle first visit on the hourly check without a reload', async ({
  page,
  context,
}) => {
  await page.clock.install();
  await openFirstVisit(page);
  const update = page.getByRole('button', { name: 'Update now' });
  await expect(update).toHaveCount(0);
  await publishUpdate(context);
  await page.clock.fastForward(60 * 60 * 1000);
  await expect(update).toBeVisible();
  await expect(page.locator('meta[name="test-release"]')).toHaveCount(0);
});

test('offers a cached update on reconnect without interrupting a game', async ({
  page,
  context,
}) => {
  await openFirstVisit(page);
  const easy = page.getByRole('button', { name: 'Easy' });
  const update = page.getByRole('button', { name: 'Update now' });
  const back = page.getByRole('button', { name: 'Difficulty' });
  await expect(easy).toBeVisible();
  await expect(update).toHaveCount(0);
  await easy.click();
  const cells = page.locator('mswp-game-main-minefield-cell button');
  await cells.first().click({ button: 'right' });
  await cells.last().click();
  await expect(cells.first()).toHaveText('🚩');
  await expect(cells.last()).toHaveClass(/open/);

  await publishUpdate(context);
  await context.setOffline(true);
  await context.setOffline(false);

  await expect(back).toHaveAccessibleDescription('Update ready on the difficulty screen');
  await expect(cells.first()).toHaveText('🚩');
  await expect(cells.last()).toHaveClass(/open/);
  await expect(page.getByLabel('Elapsed seconds')).not.toHaveText('000');
  await expect(update).toHaveCount(0);
  await back.click();
  await expect(update).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: 'Custom' }).click();
  await expect(update).toHaveCount(0);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Later' }).click();
  await expect(update).toHaveCount(0);
  await easy.click();
  await back.click();

  await context.unrouteAll();
  await context.setOffline(true);
  await update.click();
  await expect(page.locator('meta[name="test-release"]')).toHaveAttribute('content', '2');
  await expect(easy).toBeVisible();
  await expect(update).toHaveCount(0);
});

async function openFirstVisit(page: Page) {
  // Observe the app's own request after prefetch. A test fetch would register the tab
  // with Angular and hide missing update notifications on an untouched first visit.
  const manifest = page.waitForResponse(
    (response) =>
      response.fromServiceWorker() &&
      new URL(response.url()).pathname === '/minesweeper/manifest.webmanifest',
  );
  await page.goto('./');
  const response = await manifest;
  expect(response.ok()).toBe(true);
  return response.json();
}

async function publishUpdate(context: BrowserContext) {
  // Publish a second index and matching manifest only to this context's real worker.
  const manifest = await (await context.request.get('ngsw.json')).json();
  const html = (await (await context.request.get('index.html')).text()).replace(
    '<head>',
    '<head><meta name="test-release" content="2">',
  );
  manifest.hashTable[manifest.index] = createHash('sha1').update(html).digest('hex');
  await context.route('**/minesweeper/index.html*', (route) =>
    route.fulfill({ contentType: 'text/html', body: html }),
  );
  await context.route('**/minesweeper/ngsw.json*', (route) => route.fulfill({ json: manifest }));
}

async function checkOfflineIcons(
  page: Page,
  manifestIcons: { src: string; sizes: string; purpose: string }[],
) {
  const icons = await page.evaluate(async (icons) => {
    const links = document.querySelectorAll<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    const apple = Array.from(links, (link) => ({
      src: link.href,
      sizes: link.sizes.value,
      purpose: 'apple',
    }));
    return Promise.all(
      [...apple, ...icons].map(async ({ src, sizes, purpose }) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(image, 0, 0);
        const { data } = ctx.getImageData(0, 0, image.width, image.height);
        const opaque = !data.some((value, i) => i % 4 === 3 && value !== 255);
        return { purpose, sizes, actual: `${image.width}x${image.height}`, opaque };
      }),
    );
  }, manifestIcons);
  expect(
    icons
      .filter((icon) => icon.purpose === 'apple')
      .map((icon) => icon.sizes)
      .sort(),
  ).toEqual(['152x152', '167x167', '180x180']);
  for (const icon of icons) {
    expect(icon.actual).toBe(icon.sizes);
    expect(icon.opaque).toBe(icon.purpose !== 'any');
  }
}
