import { expect, test } from '@playwright/test';

test('starts an easy game and cycles a cell through its marks', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Easy' }).click();
  const cells = page.locator('mswp-game-main-minefield-cell button');
  await expect(cells).toHaveCount(81);
  const first = cells.first();
  for (const mark of ['🚩', '?', '']) {
    await first.click({ button: 'right' });
    await expect(first).toHaveText(mark);
  }
  expect(errors).toEqual([]);
});

test('starts a custom game with the entered dimensions', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Custom' }).click();
  await page.getByRole('spinbutton', { name: 'Width' }).fill('12');
  await page.getByRole('spinbutton', { name: 'Height' }).fill('10');
  await page.getByRole('button', { name: 'Custom' }).click();
  await expect(page.locator('mswp-game-main-minefield-cell button')).toHaveCount(120);
});
