// tests/w3-crisis-mode.spec.ts
// Browser-side E2E for Crisis Mode (SPEC §10.5.5).
//
// Flow under test:
//   1. Sign in via Keycloak (test user already provisioned).
//   2. Open /crisis → expect the war-room header + countdown.
//   3. Confirm the scenario brief + facts render.
//   4. Click the first decision option → expect the recap view with
//      a score (0-100) and a feedback paragraph.
//   5. Verify the XP ledger was written (we don't expose /xp publicly,
//      but we can verify the page returns to a stable state without
//      errors).
//
// Run with: pnpm test:e2e:w3  (after adding the script to package.json).

import { test, expect } from '@playwright/test';

const TEST_USERNAME = process.env.TEST_USERNAME ?? 'arjun-test';
const TEST_PASSWORD = process.env.TEST_PASSWORD ?? 'test1234';

test('crisis mode: brief → decide → recap', async ({ page }) => {
  // 1. Sign in.
  await page.goto('/');
  await page.getByRole('button', { name: /Sign in with Keycloak/i }).click();
  await page.waitForURL(/realms\/dreamclerk\/protocol\/openid-connect\/auth/);
  await page.getByLabel(/username/i).fill(TEST_USERNAME);
  await page.getByLabel(/password/i).fill(TEST_PASSWORD);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL(/\/profile$/, { timeout: 30_000 });

  // 2. Open Crisis Mode from the sidebar.
  await page.getByRole('link', { name: /^Crisis$/i }).click();
  await page.waitForURL(/\/crisis$/, { timeout: 15_000 });

  // 3. Header + countdown render.
  await expect(page.getByText(/Crisis Mode/i).first()).toBeVisible({ timeout: 15_000 });
  // The countdown pill has tabular-nums + mm:ss format.
  const countdown = page.getByLabel(/Time remaining/i);
  await expect(countdown).toBeVisible();
  await expect(countdown).toHaveText(/^\d{2}:\d{2}$/);

  // 4. Brief + facts render.
  await expect(page.getByRole('heading', { name: /accuracy dropped|drift/i }).first()).toBeVisible({
    timeout: 10_000,
  });
  await expect(page.getByText(/What you know/i)).toBeVisible();
  // The scenario lists 4-5 facts.
  await expect(page.getByText(/Last deploy was 14 hours ago/i)).toBeVisible();

  // 5. Decision options render. Click the first one.
  const firstOption = page.getByRole('button', { name: /Roll the data refresh back/i });
  await expect(firstOption).toBeVisible();
  await firstOption.click();

  // 6. Recap view replaces the brief.
  await expect(page.getByText(/Crisis Mode · Complete/i)).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText(/Score: \d+\/100/)).toBeVisible();
  await expect(page.getByText(/What the senior on-call would have done/i)).toBeVisible();
  await expect(page.getByRole('button', { name: /Back to dashboard/i })).toBeVisible();
});
