import { expect, test } from '@playwright/test';

test('the production preview mounts the game only under /minesweeper/', async ({ request }) => {
  const redirect = await request.get('/minesweeper?launch=1', { maxRedirects: 0 });
  expect(redirect.status()).toBe(308);
  expect(redirect.headers().location).toBe('/minesweeper/?launch=1');
  expect((await request.get('/')).status()).toBe(404);
  expect((await request.get('/ngsw-worker.js')).status()).toBe(404);
});

test('offers an installable app and starts a fresh game offline', async ({ page, context }) => {
  await page.goto('./');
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

  // A response from the worker waits for its initial prefetch before we disconnect.
  const manifestResponse = page.waitForResponse(
    (response) =>
      response.url() === new URL('manifest.webmanifest', appUrl).href &&
      response.fromServiceWorker(),
  );
  const cachedManifest = await page.evaluate(async () =>
    (await fetch('manifest.webmanifest')).json(),
  );
  expect(cachedManifest.display).toBe('standalone');
  expect((await manifestResponse).ok()).toBe(true);
  await page.close();
  await context.setOffline(true);
  const offline = await context.newPage();
  const response = await offline.goto(appUrl);
  expect(response?.fromServiceWorker()).toBe(true);
  await offline.getByRole('button', { name: 'Easy' }).click();
  const cells = offline.locator('mswp-game-main-minefield-cell button');
  await expect(cells).toHaveCount(81);
  await cells.first().click();
  await expect(cells.first()).toHaveClass(/open/);
});
