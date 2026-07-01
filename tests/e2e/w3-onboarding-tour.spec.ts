// tests/e2e/w3-onboarding-tour.spec.ts
// Browser-side E2E for the first-login Onboarding Tour (SPEC §10.5.4).
//
// Flow under test:
//   1. Clear localStorage to simulate a fresh user.
//   2. Sign in via Keycloak (test user already provisioned).
//   3. Land on the dashboard → tour modal opens with step 1 of 3.
//   4. Click Next twice → step 3 ("Earn a certificate") renders.
//   5. Click "Got it" → modal closes, localStorage flag is set.
//   6. Navigate back to dashboard → tour does NOT auto-reopen.
//   7. Click "Restart tour" → tour re-opens (via ?tour=1).
//
// Run with: pnpm test:e2e:w3

import { test, expect } from '@playwright/test';

const TEST_USERNAME = process.env.TEST_USERNAME ?? 'arjun-test';
const TEST_PASSWORD = process.env.TEST_PASSWORD ?? 'test1234';

test.beforeEach(async ({ context }) => {
  // Simulate a brand-new browser for the test user.
  await context.clearCookies();
});

test('onboarding tour: first login → 3 steps → persists across nav', async ({ page }) => {
  // 1. Sign in. localStorage is empty by default for a fresh context.
  await page.goto('/');
  await page.evaluate(() => {
    // Make sure no tour flag for any user bleeds across runs.
    Object.keys(localStorage)
      .filter((k) => k.startsWith('dc.tour.completed.v1'))
      .forEach((k) => localStorage.removeItem(k));
  });
  await page.getByRole('button', { name: /Sign in with Keycloak/i }).click();
  await page.waitForURL(/realms\/dreamclerk\/protocol\/openid-connect\/auth/);
  await page.getByLabel(/username/i).fill(TEST_USERNAME);
  await page.getByLabel(/password/i).fill(TEST_PASSWORD);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL(/\/profile$/, { timeout: 30_000 });

  // 2. Tour modal should auto-open on the dashboard.
  await page.goto('/');
  const tour = page.getByTestId('onboarding-tour');
  await expect(tour).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('heading', { name: /Day 1: meet your company/i })).toBeVisible();

  // 3. Step 1 → 2 → 3.
  await page.getByTestId('tour-next').click();
  await expect(page.getByRole('heading', { name: /Work the sprint board/i })).toBeVisible();
  await page.getByTestId('tour-next').click();
  await expect(page.getByRole('heading', { name: /certificate the world can verify/i })).toBeVisible();

  // 4. "Got it" closes the tour and persists the flag.
  await page.getByTestId('tour-next').click();
  await expect(tour).toBeHidden();

  // The flag is namespaced by user id, so we just check that *some* key
  // matching the prefix is now set.
  const flagSet = await page.evaluate(() =>
    Object.keys(localStorage).some((k) => k.startsWith('dc.tour.completed.v1')),
  );
  expect(flagSet).toBe(true);

  // 5. Re-navigating to the dashboard does NOT re-open the tour.
  await page.goto('/');
  await expect(tour).toBeHidden();

  // 6. The "Restart tour" link in the sidebar re-opens it via ?tour=1.
  await page.getByTestId('tour-restart').click();
  await expect(tour).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('heading', { name: /Day 1: meet your company/i })).toBeVisible();

  // 7. ESC closes (and persists as "skip").
  await page.keyboard.press('Escape');
  await expect(tour).toBeHidden();
});
