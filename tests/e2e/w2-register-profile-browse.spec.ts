// tests/e2e/w2-register-profile-browse.spec.ts
// Browser-side E2E for the W2 flow.
//
// This is a separate spec from the shell script because the browser
// exercises the OIDC redirect (the shell script bypasses it with
// direct grant). Both must pass for W2 to be considered done.

import { test, expect } from '@playwright/test';

const TEST_USERNAME = process.env.TEST_USERNAME ?? 'arjun-test';
const TEST_PASSWORD = process.env.TEST_PASSWORD ?? 'test1234';

test('register → profile → browse', async ({ page }) => {
  // 1. Land on the home page
  await page.goto('/');
  await expect(page).toHaveTitle(/DreamClerk/i);

  // 2. Click sign in → redirected to Keycloak
  await page.getByRole('button', { name: /Sign in with Keycloak/i }).click();
  await page.waitForURL(/realms\/dreamclerk\/protocol\/openid-connect\/auth/);

  // 3. Keycloak login form
  await page.getByLabel(/username/i).fill(TEST_USERNAME);
  await page.getByLabel(/password/i).fill(TEST_PASSWORD);
  await page.getByRole('button', { name: /sign in/i }).click();

  // 4. Land on /profile
  await page.waitForURL(/\/profile$/, { timeout: 30_000 });
  await expect(page.getByRole('heading', { name: /Your profile/i })).toBeVisible();

  // 5. Fill skills + select 2 tracks + save
  await page.getByPlaceholder(/JavaScript, React/i).fill('TypeScript, React, Node.js, PostgreSQL');
  await page.getByRole('button', { name: 'Backend Engineering' }).click();
  await page.getByRole('button', { name: 'Full Stack' }).click();
  await page.getByRole('button', { name: /Save profile/i }).click();
  await expect(page.getByText(/Saved at/i)).toBeVisible({ timeout: 10_000 });

  // 6. Browse
  await page.getByRole('link', { name: /Browse companies/i }).click();
  await page.waitForURL(/\/browse$/);
  await expect(page.getByRole('heading', { name: 'Nexara' })).toBeVisible();
  await expect(page.getByText(/Payments infrastructure/i)).toBeVisible();
});
