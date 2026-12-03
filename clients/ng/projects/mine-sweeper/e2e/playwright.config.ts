import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';

const workspace = resolve(__dirname, '../../..');
const port = 44173;
const baseURL = `http://127.0.0.1:${port}/minesweeper/`;

export default defineConfig({
  testDir: './src',
  forbidOnly: !!process.env.CI,
  outputDir: resolve(workspace, 'test-results'),
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    {
      name: 'phone',
      use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    },
    {
      name: 'compact',
      use: { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true },
    },
    {
      name: 'landscape',
      use: { viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true },
    },
  ],
  webServer: {
    command: `node scripts/preview.js ${port}`,
    cwd: workspace,
    url: baseURL,
    reuseExistingServer: false,
  },
});
