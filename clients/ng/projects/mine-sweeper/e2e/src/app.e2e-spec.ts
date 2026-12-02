import { browser, logging } from 'protractor';

import { AppPage } from './app.po';

describe('Mine Sweeper', () => {
  let page: AppPage;

  beforeEach(() => {
    page = new AppPage();
  });

  it('starts an easy game with a nine-by-nine board', async () => {
    await page.navigateTo();
    await page.startEasyGame();
    expect(await page.countCells()).toBe(81);
  });

  afterEach(async () => {
    // Assert that there are no errors emitted from the browser
    const logs = await browser.manage().logs().get(logging.Type.BROWSER);
    expect(logs).not.toContain(
      jasmine.objectContaining({
        level: logging.Level.SEVERE
      } as logging.Entry)
    );
  });
});
