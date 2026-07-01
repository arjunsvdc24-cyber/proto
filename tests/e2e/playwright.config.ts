// tests/e2e/playwright.config.ts
// Playwright config for the W2 browser flow.
// Run with: pnpm test:e2e:w2
//
// Requires:  pnpm add -D -w @playwright/test && pnpm exec playwright install chromium
//
// The test exercises:
//   1. Visit / → click "Sign in"
//   2. Complete the Keycloak login at the test-user's credentials
//   3. Land on /profile, save skills
//   4. Land on /browse and see Nexara
//
// Assumes the test user has been provisioned (`pnpm keycloak:bootstrap-test-user`)
// and the DB row exists (`pnpm db:seed:user`).

import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: /w2-.*\.spec\.ts/,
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
