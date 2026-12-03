import { expect, test } from '@playwright/test';

test.use({ javaScriptEnabled: false });

test('provides a complete link preview without running the app', async ({ page }) => {
  await page.goto('./');
  const site = 'https://www.liranius.com/minesweeper/';
  const title = '扫雷 Minesweeper';
  const description = '9 × 9，10 颗雷。你能用几秒扫完？';
  const og = (key: string) => page.locator(`head meta[property="og:${key}"]`);
  const twitter = (key: string) => page.locator(`head meta[name="twitter:${key}"]`);

  await expect(page).toHaveTitle(title);
  await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute('href', site);
  await expect(og('url')).toHaveAttribute('content', site);
  await expect(og('type')).toHaveAttribute('content', 'website');
  await expect(twitter('card')).toHaveAttribute('content', 'summary_large_image');
  await expect(page.locator('head meta[name="description"]')).toHaveAttribute(
    'content',
    description,
  );
  for (const meta of [og, twitter]) {
    await expect(meta('title')).toHaveAttribute('content', title);
    await expect(meta('description')).toHaveAttribute('content', description);
    await expect(meta('image:alt')).toHaveAttribute('content', /\S/);
  }

  const cover = new URL((await og('image').getAttribute('content')) ?? '');
  expect(cover.href.startsWith(site + 'assets/')).toBe(true);
  await expect(twitter('image')).toHaveAttribute('content', cover.href);
  await expect(og('image:type')).toHaveAttribute('content', 'image/png');
  await expect(og('image:width')).toHaveAttribute('content', '1200');
  await expect(og('image:height')).toHaveAttribute('content', '630');

  // Verify the packaged cover locally, even before it exists on the public site.
  const response = await page.goto(cover.pathname);
  expect(response?.status()).toBe(200);
  expect(response?.headers()['content-type']).toBe('image/png');
  await expect(page.locator('img')).toHaveJSProperty('naturalWidth', 1200);
  await expect(page.locator('img')).toHaveJSProperty('naturalHeight', 630);
});
