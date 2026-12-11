import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/browser', workers: 1, retries: 0,
  globalSetup: './tests/browser/start.ts',
  use: { viewport: { width: 1440, height: 1024 },
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined } },
});
