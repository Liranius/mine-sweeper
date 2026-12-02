import { browser, by, element } from 'protractor';

export class AppPage {
  navigateTo(): Promise<unknown> {
    return browser.get(browser.baseUrl) as Promise<unknown>;
  }

  async startEasyGame(): Promise<void> {
    await element(by.buttonText('Easy')).click();
  }

  async countCells(): Promise<number> {
    return element.all(by.css('mswp-game-main-minefield-cell button')).count();
  }
}
