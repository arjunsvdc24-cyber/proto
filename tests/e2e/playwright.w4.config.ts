// tests/e2e/playwright.w4.config.ts
// Playwright config for the W4 (Full Candidate Loop) API E2E.
//
// This spec drives the API directly via the `request` fixture —
// it does NOT spin up the web dev server. It expects the API to
// already be running (with LLM_VENDOR=local).
//
// Run with: pnpm test:e2e:w4

import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: /w4-.*\.spec\.ts/,
  fullyParallel: false,
  reporter: 'list',
  use: {
    baseURL: process.env.API_BASE_URL ?? 'http://localhost:3010',
    headless: true,
    trace: 'on-first-retry',
  },
  // No `webServer` — the API is expected to be up. The spec
  // hits /health in beforeAll and fails fast otherwise.
  timeout: 60_000,
});
