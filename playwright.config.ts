import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/browser', workers: 1, retries: 0,
  use: { baseURL: 'http://127.0.0.1:4317', viewport:{width:1440,height:1024},
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined } },
  webServer: { command:'node tests/browser/start.ts', url:'http://127.0.0.1:4317', reuseExistingServer:false, timeout:30000 }
});
