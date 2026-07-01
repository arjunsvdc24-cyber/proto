// infra/scripts/bootstrap-keycloak-test-user.ts
// ============================================================
// pnpm keycloak:bootstrap-test-user
// ============================================================
// Provisions the W2 E2E test user inside the running Keycloak realm.
// Idempotent: if the user already exists, we only update its password.
//
// Requires:
//   - KEYCLOAK_ISSUER pointing at the realm (e.g. http://localhost:8080/realms/dreamclerk)
//   - KC_BOOTSTRAP_ADMIN_USERNAME / KC_BOOTSTRAP_ADMIN_PASSWORD for the realm admin
//   - The realm must have a "realm-management" client with "manage-users" permission
//     for the admin role (default).
// ============================================================

import 'dotenv/config';

const ISSUER = process.env.KEYCLOAK_ISSUER ?? 'http://localhost:8080/realms/dreamclerk';
const ADMIN_USER = process.env.KC_BOOTSTRAP_ADMIN_USERNAME ?? 'admin';
const ADMIN_PASS = process.env.KC_BOOTSTRAP_ADMIN_PASSWORD ?? 'admin';

const TEST_USERNAME = process.env.TEST_USERNAME ?? 'arjun-test';
const TEST_EMAIL = process.env.TEST_EMAIL ?? 'arjun.test@dreamclerk.local';
const TEST_PASSWORD = process.env.TEST_PASSWORD ?? 'test1234';
const TEST_FIRST = process.env.TEST_FIRST_NAME ?? 'Arjun';
const TEST_LAST = process.env.TEST_LAST_NAME ?? 'Test';

const realm = (() => {
  const m = ISSUER.match(/\/realms\/([^/]+)/);
  if (!m) throw new Error(`Cannot extract realm from ${ISSUER}`);
  return m[1];
})();
const base = ISSUER.replace(/\/realms\/.*$/, '');

interface TokenResponse {
  access_token: string;
  expires_in: number;
  refresh_expires_in: number;
}

async function getAdminToken(): Promise<string> {
  const url = `${base}/realms/master/protocol/openid-connect/token`;
  const body = new URLSearchParams();
  body.set('grant_type', 'password');
  body.set('client_id', 'admin-cli');
  body.set('username', ADMIN_USER);
  body.set('password', ADMIN_PASS);
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`admin token failed: ${res.status} ${text}`);
  }
  const data = (await res.json()) as TokenResponse;
  return data.access_token;
}

async function getUserId(token: string, username: string): Promise<string | null> {
  const res = await fetch(
    `${base}/admin/realms/${realm}/users?username=${encodeURIComponent(username)}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) throw new Error(`user lookup failed: ${res.status}`);
  const arr = (await res.json()) as Array<{ id: string; username: string }>;
  return arr[0]?.id ?? null;
}

async function createUser(token: string): Promise<string> {
  const res = await fetch(`${base}/admin/realms/${realm}/users`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      username: TEST_USERNAME,
      email: TEST_EMAIL,
      firstName: TEST_FIRST,
      lastName: TEST_LAST,
      enabled: true,
      emailVerified: true,
      credentials: [
        { type: 'password', value: TEST_PASSWORD, temporary: false },
      ],
    }),
  });
  if (res.status !== 201 && res.status !== 409) {
    const text = await res.text();
    throw new Error(`user create failed: ${res.status} ${text}`);
  }
  if (res.status === 409) {
    const id = await getUserId(token, TEST_USERNAME);
    if (!id) throw new Error('user exists but cannot find id');
    return id;
  }
  const loc = res.headers.get('Location') ?? '';
  const id = loc.split('/').pop();
  if (!id) throw new Error('no Location header on user create');
  return id;
}

async function resetPassword(token: string, userId: string) {
  const res = await fetch(`${base}/admin/realms/${realm}/users/${userId}/reset-password`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'password', value: TEST_PASSWORD, temporary: false }),
  });
  if (!res.ok) throw new Error(`reset password failed: ${res.status}`);
}

async function main() {
  console.log(`▶ Bootstrapping Keycloak test user "${TEST_USERNAME}" in realm "${realm}"…`);
  const token = await getAdminToken();
  let userId = await getUserId(token, TEST_USERNAME);
  if (!userId) {
    userId = await createUser(token);
    console.log(`✓ created user id=${userId}`);
  } else {
    await resetPassword(token, userId);
    console.log(`✓ user exists (id=${userId}); password reset`);
  }
  // Print the sub so the operator can paste it into the local DB seed env.
  console.log('');
  console.log('User provisioning complete. Use these values in your .env to keep');
  console.log('the local DB row in sync with the Keycloak user:');
  console.log('');
  console.log(`  TEST_KEYCLOAK_SUB=${userId}`);
  console.log(`  TEST_EMAIL=${TEST_EMAIL}`);
  console.log(`  TEST_USERNAME=${TEST_USERNAME}`);
  console.log(`  TEST_PASSWORD=${TEST_PASSWORD}`);
  console.log('');
  console.log('Then run: pnpm db:seed:user');
}

main().catch((err) => {
  console.error('✗', err);
  process.exit(1);
});
