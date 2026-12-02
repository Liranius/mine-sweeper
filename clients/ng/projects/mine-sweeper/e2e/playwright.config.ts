import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';

const workspace = resolve(__dirname, '../../..');
const port = 44173;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './src',
  forbidOnly: !!process.env.CI,
  outputDir: resolve(workspace, 'test-results'),
  use: { baseURL, trace: 'retain-on-failure' },
  webServer: {
    command: `node scripts/preview.js ${port}`,
    cwd: workspace,
    url: baseURL,
    reuseExistingServer: false,
  },
});
