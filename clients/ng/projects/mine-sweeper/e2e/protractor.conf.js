// @ts-check
// Protractor configuration file, see link for more information
// https://github.com/angular/protractor/blob/master/lib/config.ts

const { SpecReporter } = require('jasmine-spec-reporter');
const { startPreview } = require('../../../scripts/preview');

let preview;

/**
 * @type { import("protractor").Config }
 */
exports.config = {
  allScriptsTimeout: 11000,
  specs: [
    './src/**/*.e2e-spec.ts'
  ],
  capabilities: {
    browserName: 'chrome',
    'goog:chromeOptions': {
      args: ['--headless', '--disable-dev-shm-usage'],
      ...(process.env.CHROME_BIN ? { binary: process.env.CHROME_BIN } : {})
    }
  },
  chromeDriver: process.env.CHROMEDRIVER,
  SELENIUM_PROMISE_MANAGER: false,
  directConnect: true,
  framework: 'jasmine',
  jasmineNodeOpts: {
    showColors: true,
    defaultTimeoutInterval: 30000,
    print: function() {}
  },
  async onPrepare() {
    // ng e2e supplies its own server. Direct Protractor runs exercise the built files.
    const { browser } = require('protractor');
    if (!browser.baseUrl) {
      preview = await startPreview(0);
      browser.baseUrl = `http://127.0.0.1:${preview.address().port}/`;
    }
    require('ts-node').register({
      project: require('path').join(__dirname, './tsconfig.json')
    });
    jasmine.getEnv().addReporter(new SpecReporter({ spec: { displayStacktrace: true } }));
  },
  onCleanUp() {
    if (preview) {
      return new Promise(resolve => preview.close(resolve));
    }
  }
};
