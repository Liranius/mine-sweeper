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
    { name: 'narrow', use: { viewport: { width: 390, height: 800 } } },
  ],
  webServer: {
    command: `node scripts/preview.js ${port}`,
    cwd: workspace,
    url: baseURL,
    reuseExistingServer: false,
  },
});
