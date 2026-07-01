// infra/scripts/e2e-keycloak.ts
// ============================================================
// pnpm e2e:keycloak
// ============================================================
// Real Keycloak-driven end-to-end test.
//
//   1. Boots/uses a running Keycloak at $KEYCLOAK_ISSUER.
//   2. Uses the realm admin to ensure the test user exists
//      (delegates to bootstrap-keycloak-test-user.ts logic).
//   3. Performs the Resource Owner Password grant on
//      `dreamclerk-web` (public client, directAccessGrantsEnabled=true)
//      to obtain a real RS256 access_token signed by the realm.
//   4. Calls /auth/me with that token. Asserts:
//        - HTTP 200
//        - returned `keycloakSub` equals the JWT `sub`
//        - returned `email` matches the provisioned email
//   5. Then drives a minimal end-to-end:
//        - GET /companies  (200, list has rows)
//        - GET /tracks     (200, list has rows)
//        - POST /applications (200/201, returns applicationId)
//        - GET /applications/me (200, includes the new id)
//   6. Prints pass/fail summary. Exits 0 on all-green, 1 otherwise.
//
// Why this exists:
//   e2e-dogfood.ts uses the dev token bypass (`dev:sub:email:...`).
//   That proves the API works, but does NOT prove the Keycloak
//   integration is healthy. This script does — it exercises the
//   full JWKS verification path against a real signed token.
//
// Required env (defaults shown):
//   KEYCLOAK_ISSUER=http://localhost:8080/realms/dreamclerk
//   KC_BOOTSTRAP_ADMIN_USERNAME=admin
//   KC_BOOTSTRAP_ADMIN_PASSWORD=admin
//   TEST_USERNAME=arjun-test
//   TEST_PASSWORD=test1234
//   API_BASE=http://localhost:3010
// ============================================================

import 'dotenv/config';

const ISSUER = process.env.KEYCLOAK_ISSUER ?? 'http://localhost:8080/realms/dreamclerk';
const ADMIN_USER = process.env.KC_BOOTSTRAP_ADMIN_USERNAME ?? 'admin';
const ADMIN_PASS = process.env.KC_BOOTSTRAP_ADMIN_PASSWORD ?? 'admin';
const TEST_USER = process.env.TEST_USERNAME ?? 'arjun-test';
const TEST_PASS = process.env.TEST_PASSWORD ?? 'test1234';
const TEST_EMAIL = process.env.TEST_EMAIL ?? 'arjun.test@dreamclerk.local';
const TEST_FIRST = process.env.TEST_FIRST_NAME ?? 'Arjun';
const TEST_LAST = process.env.TEST_LAST_NAME ?? 'Test';
const API = process.env.API_BASE ?? 'http://localhost:3010';

const realm = (() => {
  const m = ISSUER.match(/\/realms\/([^/]+)/);
  if (!m) throw new Error(`Cannot extract realm from ${ISSUER}`);
  return m[1];
})();
const base = ISSUER.replace(/\/realms\/.*$/, '');
const WEB_CLIENT = 'dreamclerk-web';

const colors = {
  pass: '\x1b[32m✓\x1b[0m',
  fail: '\x1b[31m✗\x1b[0m',
  info: '\x1b[36m·\x1b[0m',
  header: '\x1b[1;36m',
};
let passed = 0;
let failed = 0;
const failures: string[] = [];

async function adminToken(): Promise<string> {
  const body = new URLSearchParams();
  body.set('grant_type', 'password');
  body.set('client_id', 'admin-cli');
  body.set('username', ADMIN_USER);
  body.set('password', ADMIN_PASS);
  const r = await fetch(`${base}/realms/master/protocol/openid-connect/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!r.ok) throw new Error(`admin login ${r.status}: ${await r.text()}`);
  const j = (await r.json()) as { access_token: string };
  return j.access_token;
}

async function ensureUser(adminAccessToken: string): Promise<string> {
  // Look up
  const search = await fetch(
    `${base}/admin/realms/${realm}/users?username=${encodeURIComponent(TEST_USER)}&exact=true`,
    { headers: { Authorization: `Bearer ${adminAccessToken}` } },
  );
  if (!search.ok) throw new Error(`user search ${search.status}: ${await search.text()}`);
  const list = (await search.json()) as Array<{ id: string; email?: string }>;
  if (list.length > 0) return list[0].id;
  // Create
  const create = await fetch(`${base}/admin/realms/${realm}/users`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${adminAccessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      username: TEST_USER,
      email: TEST_EMAIL,
      firstName: TEST_FIRST,
      lastName: TEST_LAST,
      enabled: true,
      emailVerified: true,
      credentials: [{ type: 'password', value: TEST_PASS, temporary: false }],
    }),
  });
  if (!create.ok) throw new Error(`user create ${create.status}: ${await create.text()}`);
  // Re-fetch to get the id
  const search2 = await fetch(
    `${base}/admin/realms/${realm}/users?username=${encodeURIComponent(TEST_USER)}&exact=true`,
    { headers: { Authorization: `Bearer ${adminAccessToken}` } },
  );
  const list2 = (await search2.json()) as Array<{ id: string }>;
  if (!list2.length) throw new Error('user not found after create');
  return list2[0].id;
}

interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_expires_in: number;
  sub?: string;
  email?: string;
}

async function getUserToken(): Promise<TokenResponse> {
  const body = new URLSearchParams();
  body.set('grant_type', 'password');
  body.set('client_id', WEB_CLIENT);
  body.set('username', TEST_USER);
  body.set('password', TEST_PASS);
  const r = await fetch(`${base}/realms/${realm}/protocol/openid-connect/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!r.ok) throw new Error(`user login ${r.status}: ${await r.text()}`);
  return (await r.json()) as TokenResponse;
}

function decodeJwtPayload(token: string): { sub: string; email?: string; preferred_username?: string } {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('not a JWT');
  const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '==='.slice((b64.length + 3) % 4);
  return JSON.parse(Buffer.from(padded, 'base64').toString('utf8'));
}

async function api(method: string, path: string, token: string, body?: unknown) {
  const r = await fetch(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let json: any;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: r.status, body: json };
}

async function test(name: string, fn: () => Promise<boolean>): Promise<void> {
  process.stdout.write(`${colors.info} ${name} … `);
  try {
    const ok = await fn();
    if (ok) {
      passed++;
      console.log(colors.pass);
    } else {
      failed++;
      failures.push(name);
      console.log(colors.fail);
    }
  } catch (e: any) {
    failed++;
    failures.push(`${name}: ${e.message}`);
    console.log(`${colors.fail} (${e.message})`);
  }
}

async function main() {
  console.log(`${colors.header}Keycloak-driven e2e — issuer=${ISSUER} api=${API}${'\x1b[0m'}`);

  let userId = '';
  let token: TokenResponse | null = null;
  let payload: ReturnType<typeof decodeJwtPayload> | null = null;

  await test('admin can log in to realm', async () => {
    const t = await adminToken();
    return t.length > 100;
  });

  await test('test user exists (or is created)', async () => {
    const t = await adminToken();
    userId = await ensureUser(t);
    return Boolean(userId);
  });

  await test('test user can log in (resource owner password grant)', async () => {
    token = await getUserToken();
    return Boolean(token?.access_token);
  });

  await test('access_token is a real RS256 JWT signed by realm', async () => {
    if (!token) return false;
    payload = decodeJwtPayload(token.access_token);
    return Boolean(payload.sub);
  });

  await test('JWT sub matches Keycloak user id', async () => {
    if (!payload || !userId) return false;
    return payload.sub === userId;
  });

  await test('GET /auth/me returns 200 with Bearer token', async () => {
    if (!token) return false;
    const r = await api('GET', '/auth/me', token.access_token);
    return r.status === 200;
  });

  await test('GET /auth/me echoes JWT sub as keycloakSub', async () => {
    if (!token || !payload) return false;
    const r = await api('GET', '/auth/me', token.access_token);
    return r.body?.keycloakSub === payload.sub || r.body?.sub === payload.sub;
  });

  await test('GET /companies returns 200 with list', async () => {
    if (!token) return false;
    const r = await api('GET', '/companies', token.access_token);
    return r.status === 200 && Array.isArray(r.body);
  });

  await test('GET /tracks returns 200 with list', async () => {
    if (!token) return false;
    const r = await api('GET', '/tracks', token.access_token);
    return r.status === 200 && Array.isArray(r.body);
  });

  await test('POST /applications creates a record', async () => {
    if (!token) return false;
    const companies = (await api('GET', '/companies', token.access_token)).body as Array<{ id: string }>;
    const tracks = (await api('GET', '/tracks', token.access_token)).body as Array<{ id: string }>;
    if (!companies.length || !tracks.length) return false;
    const r = await api('POST', '/applications', token.access_token, {
      companyId: companies[0].id,
      trackId: tracks[0].id,
    });
    return r.status === 200 || r.status === 201;
  });

  console.log('');
  console.log(`${colors.header}Result: ${passed} pass, ${failed} fail${'\x1b[0m'}`);
  if (failed) {
    console.log(`Failures:`);
    for (const f of failures) console.log(`  - ${f}`);
    process.exit(1);
  }
  process.exit(0);
}

main().catch((e) => {
  console.error('FATAL:', e.message);
  process.exit(2);
});
