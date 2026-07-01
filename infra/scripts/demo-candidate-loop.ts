// infra/scripts/demo-candidate-loop.ts
// ============================================================
// W4 Demo CLI — fast-iteration candidate loop smoke.
//
// Mirrors `tests/e2e/w4-candidate-loop-full.spec.ts` in TypeScript
// so you can drive the loop from the terminal without Playwright:
//
//   pnpm demo:candidate-loop
//
// What it does (each step prints a colour-tick line):
//   1. Keycloak password grant → access token.
//   2. /auth/me → confirm the test user.
//   3. /sprints/active → assert one is pre-assigned.
//   4. POST /submissions with a trivial file.
//   5. Print review (verdict + score + comments) + XP ledger.
//   6. Print /certificates.
//
// Assumes:
//   - API is up on $API (default http://localhost:3010)
//   - LLM_VENDOR=local (so the AI review is canned + fast)
//   - Test user pre-provisioned in Keycloak + DB
//     (`pnpm keycloak:bootstrap-test-user && pnpm db:seed:user`)
//   - A sprint pre-assigned to the test user
//     (`pnpm db:assign-test-sprint` — see SPEC §10.5.4)
//
// Exit codes: 0 = all steps green, 1 = first failing step.
// ============================================================

import 'dotenv/config';

const API = process.env.API_BASE_URL ?? 'http://localhost:3010';
const ISSUER =
  process.env.KEYCLOAK_ISSUER ?? 'http://localhost:8080/realms/dreamclerk';
const CLIENT_ID = process.env.KEYCLOAK_CLIENT_ID ?? 'dreamclerk-web';
const TEST_USERNAME = process.env.TEST_USERNAME ?? 'arjun-test';
const TEST_PASSWORD = process.env.TEST_PASSWORD ?? 'test1234';

const c = {
  ok: '\x1b[32m✓\x1b[0m',
  bad: '\x1b[31m✗\x1b[0m',
  step: '\x1b[36m·\x1b[0m',
  head: '\x1b[1;36m',
  dim: '\x1b[2m',
  reset: '\x1b[0m',
};

let stepNo = 0;
let failed = 0;

const step = (label: string) =>
  console.log(`${c.step}▶ ${++stepNo}. ${label}${c.reset}`);

const ok = (msg: string) => console.log(`  ${c.ok} ${msg}`);

const bad = (msg: string): never => {
  console.log(`  ${c.bad} ${msg}`);
  failed += 1;
  console.log(`\n${c.bad} FAILED at step ${stepNo}.${c.reset}`);
  process.exit(1);
};

const dim = (msg: string) => console.log(`  ${c.dim}${msg}${c.reset}`);

interface MeResponse {
  preferredUsername?: string;
  email?: string;
}

interface SprintResponse {
  sprint: { id: string; ordinal: number } | null;
  track: { name: string } | null;
  level: { name: string; ordinal: number } | null;
  company: { name: string; slug: string } | null;
  tasks: Array<{ id: string; status: string; title: string }>;
}

interface SubmissionResponse {
  submission?: { id: string };
  review?: { id: string; score: number; verdict: string; comments: string };
  xpAwarded?: number;
}

interface XpLedgerResponse {
  total?: number;
  ledger?: Array<{ reason: string; delta: number; createdAt?: string }>;
}

interface CertificatesResponse {
  certificates?: Array<{ id: string; level: string; publicId: string }>;
}

async function getToken(): Promise<string> {
  const res = await fetch(
    `${ISSUER}/protocol/openid-connect/token`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'password',
        client_id: CLIENT_ID,
        username: TEST_USERNAME,
        password: TEST_PASSWORD,
      }),
    },
  );
  if (!res.ok) {
    bad(`Keycloak token endpoint returned ${res.status}`);
  }
  const json = (await res.json()) as { access_token?: string };
  if (!json.access_token) bad('access_token missing in response');
  return json.access_token!;
}

async function authed<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      ...(init?.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) {
    const text = await res.text();
    bad(`${init?.method ?? 'GET'} ${path} → ${res.status}: ${text.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

async function main() {
  console.log(`${c.head}DreamClerk W4 demo loop${c.reset}`);
  console.log(`${c.dim}API: ${API}${c.reset}`);
  console.log(`${c.dim}User: ${TEST_USERNAME}${c.reset}\n`);

  // 0. Health probe.
  step('GET /health');
  const health = await fetch(`${API}/health`).catch((e) => bad(`network: ${String(e)}`));
  if (!health || !health.ok) bad(`/health returned ${health?.status ?? 'no response'}`);
  ok('API is up');

  // 1. Acquire a Keycloak access token.
  step('Keycloak direct grant → access_token');
  const token = await getToken();
  ok(`got access_token (${token.length} chars)`);

  // 2. /auth/me → confirm we are the test user.
  step('GET /auth/me');
  const me = await authed<MeResponse>(token, '/auth/me');
  if (me.preferredUsername !== TEST_USERNAME) {
    bad(`/auth/me preferredUsername=${me.preferredUsername}`);
  }
  ok(`hello, ${me.preferredUsername}${me.email ? ` <${me.email}>` : ''}`);

  // 3. /sprints/active → confirm a sprint is pre-assigned.
  step('GET /sprints/active');
  const sprint = await authed<SprintResponse>(token, '/sprints/active');
  if (!sprint.sprint) bad('no active sprint assigned to this user');
  if (!sprint.track) bad('no role track on the active sprint');
  if (!sprint.level) bad('no seniority level on the active sprint');
  if (!sprint.company) bad('no company on the active sprint');
  ok(
    `${sprint.company!.name} · ${sprint.track!.name} · ` +
      `${sprint.level!.name} (sprint #${sprint.sprint!.ordinal})`,
  );
  dim(
    `tasks: ${sprint.tasks
      .slice(0, 4)
      .map((t) => `${t.title} [${t.status}]`)
      .join(', ')}${sprint.tasks.length > 4 ? ', …' : ''}`,
  );

  // 4. Pick first open task and POST /submissions.
  const openTask =
    sprint.tasks.find((t) => t.status === 'open') ?? sprint.tasks[0];
  if (!openTask) bad('sprint has no tasks');

  step(`POST /submissions (task: ${openTask.title})`);
  const sub = await authed<SubmissionResponse>(token, '/submissions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      taskId: openTask.id,
      notes: 'w4-demo: trivial pass-through submission',
      files: [
        {
          path: 'README.md',
          content: '# W4 demo\n\nA trivial file exercising the loop.\n',
        },
      ],
    }),
  });
  if (!sub.submission?.id) bad('no submission.id in response');
  if (!sub.review) bad('no review in response (LLM_VENDOR=local missing?)');
  ok(
    `submission ${sub.submission!.id} · verdict=${sub.review!.verdict} ` +
      `· score=${sub.review!.score}`,
  );
  dim(`reviewer comments: ${sub.review!.comments}`);

  // 5. /users/me/xp → confirm both rows are present.
  step('GET /users/me/xp');
  const xp = await authed<XpLedgerResponse>(token, '/users/me/xp');
  const reasons = (xp.ledger ?? []).map((e) => e.reason);
  if (!reasons.includes('task_submitted')) {
    bad('task_submitted XP entry missing (W4.3 wiring?)');
  }
  ok(
    `total=${xp.total ?? 0} · ${(xp.ledger ?? []).length} ledger rows · ` +
      `latest: ${(xp.ledger ?? [])
        .slice(-3)
        .map((e) => `${e.reason}(+${e.delta})`)
        .join(', ')}`,
  );

  // 6. /certificates.
  step('GET /certificates');
  const certs = await authed<CertificatesResponse>(token, '/certificates');
  ok(
    `${(certs.certificates ?? []).length} certificate(s) issued so far ` +
      `(${sprint.level!.name} → Senior takes 3 sprints + capstone)`,
  );

  console.log(
    `\n${c.ok} ${c.head}W4 loop complete — every step passed.${c.reset}`,
  );
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(`${c.bad} unhandled:`, err);
  process.exit(1);
});
