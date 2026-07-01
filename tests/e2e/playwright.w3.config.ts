// tests/e2e/playwright.w3.config.ts
// Playwright config for the W3 (Crisis Mode) browser flow.
// Run with: pnpm test:e2e:w3
//
// Same login assumptions as w2 — see playwright.config.ts.

import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: /w3-.*\.spec\.ts/,
  fullyParallel: false,
  reporter: 'list',
  use: {
    baseURL: process.env.WEB_BASE_URL ?? 'http://localhost:5173',
    headless: true,
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'pnpm --filter web dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
