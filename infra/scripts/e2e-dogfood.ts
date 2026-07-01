// infra/scripts/e2e-dogfood.ts
// End-to-end dogfood: register → apply → sprint → submit → promote → capstone → certificate → verify.
// Uses dev auth tokens (NODE_ENV !== 'production').

import 'dotenv/config';
import { PrismaClient } from 'db';

const API = 'http://localhost:3010';
const PRISMA = new PrismaClient();

const colors = {
  pass: '\x1b[32m✓\x1b[0m',
  fail: '\x1b[31m✗\x1b[0m',
  info: '\x1b[36m·\x1b[0m',
  header: '\x1b[1;36m',
};

let passed = 0;
let failed = 0;
let userId: string | null = null;
let trackId: string | null = null;
let levelId: string | null = null;
let applicationId: string | null = null;
let assignmentId: string | null = null;
let sprintIds: string[] = [];
let taskIds: string[] = [];
let submissionId: string | null = null;
let capstoneId: string | null = null;
let certificateId: string | null = null;
let interviewId: string | null = null;

async function api(method: string, path: string, body?: unknown, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const r = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let json: any;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: r.status, body: json };
}

const DEV_TOKEN = (sub: string, email = `${sub}@example.com`, given = 'E2E', family = 'Tester') =>
  `dev:${sub}:${email}:${given}:${family}`;

async function test(name: string, fn: () => Promise<boolean>) {
  process.stdout.write(`${colors.info} ${name} … `);
  try {
    const ok = await fn();
    if (ok) {
      passed++;
      console.log(colors.pass);
    } else {
      failed++;
      console.log(colors.fail);
    }
  } catch (e: any) {
    failed++;
    console.log(`${colors.fail} (${e.message})`);
  }
}

async function main() {
  console.log(`\n${colors.header}=== DreamClerk E2E Dogfood ===${colors.info}\n`);

  // Pre-flight
  await test('API /health', async () => {
    const r = await api('GET', '/health');
    return r.status === 200 && r.body.status === 'ok';
  });

  await test('API /ready', async () => {
    const r = await api('GET', '/ready');
    return r.status === 200;
  });

  await test('PersonaRuntime /health', async () => {
    const r = await fetch('http://localhost:3001/health');
    const d = await r.json();
    return d.status === 'ok';
  });

  const sub = `dogfood-${Date.now()}`;
  const token = DEV_TOKEN(sub);

  // 1. Dev auth provisions user
  await test('1. Dev token provisions user', async () => {
    const r = await api('GET', '/auth/me', undefined, token);
    if (r.status !== 200) { console.log(`got ${r.status}`); return false; }
    userId = r.body.id;
    return !!userId;
  });

  // 2. Browse companies
  await test('2. GET /companies', async () => {
    const r = await api('GET', '/companies', undefined, token);
    if (r.status !== 200) { console.log(`got ${r.status}`); return false; }
    return Array.isArray(r.body.companies) && r.body.companies.length >= 1;
  });

  await test('3. GET /companies/nexara', async () => {
    const r = await api('GET', '/companies/nexara', undefined, token);
    if (r.status !== 200) { console.log(`got ${r.status}`); return false; }
    const c = r.body.company;
    if (c.name !== 'Nexara') return false;
    if (!c.tracks || c.tracks.length < 2) return false;
    for (const t of c.tracks) {
      for (const lv of (t.seniorityLevels ?? [])) {
        if (lv.name === 'intern') {
          levelId = lv.id;
          trackId = t.id;
          break;
        }
      }
    }
    return !!levelId;
  });

  // 3. Apply
  await test('4. POST /applications', async () => {
    const r = await api('POST', '/applications', { trackId, levelId }, token);
    if (r.status !== 200) { console.log(`got ${r.status}`); return false; }
    applicationId = r.body.application.id;
    return !!applicationId;
  });

  // 4. Bypass interview: create assignment + sprints + tasks directly
  await test('5. Create RoleAssignment + 3 sprints + tasks', async () => {
    if (!userId || !trackId || !levelId || !applicationId) return false;
    const assignment = await PRISMA.roleAssignment.create({
      data: { userId, trackId, levelId, applicationId, status: 'active' },
    });
    assignmentId = assignment.id;
    console.log(`(assignmentId=${assignmentId} userId=${userId} sub=${sub})`);
    const templates = await PRISMA.ticketTemplate.findMany({
      where: { trackId, levelId },
    });
    if (templates.length < 1) { console.log(`no templates for ${trackId}/${levelId}`); return false; }
    const now = new Date();
    for (let s = 1; s <= 3; s++) {
      const startedAt = new Date(now.getTime() + (s - 1) * 14 * 86400000);
      const endsAt = new Date(startedAt.getTime() + 14 * 86400000);
      const sprint = await PRISMA.sprint.create({
        data: {
          assignmentId: assignment.id, ordinal: s, startedAt, endsAt,
          status: s === 3 ? 'active' : 'completed',
          completedAt: s <= 2 ? endsAt : null,
        },
      });
      sprintIds.push(sprint.id);
      const sprintTemplates = templates;
      for (let ti = 0; ti < Math.min(2, sprintTemplates.length); ti++) {
        const tpl = sprintTemplates[ti]!;
        const task = await PRISMA.sprintTask.create({
          data: {
            sprintId: sprint.id, trackId, ticketTemplateId: tpl.id,
            externalId: `NEX-${100 + s * 10 + ti}`,
            title: tpl.title,
            brief: `[${tpl.type}] ${tpl.title}`,
            type: tpl.type as any, priority: tpl.priority as any,
            status: 'todo', dueAt: endsAt,
          },
        });
        taskIds.push(task.id);
      }
    }
    return sprintIds.length === 3 && taskIds.length >= 3;
  });

  await test('6. GET /sprints/active', async () => {
    const r = await api('GET', '/sprints/active', undefined, token);
    return r.status === 200;
  });

  // Submit tasks
  for (let i = 0; i < Math.min(3, taskIds.length); i++) {
    await test(`7.${i + 1} Submit task ${i + 1}`, async () => {
      const r = await api('POST', '/submissions', {
        taskId: taskIds[i],
        files: [{ path: 'src/solve.js', content: `// Solution ${i + 1}\nfunction solve(input) { return input; }\nmodule.exports = { solve };` }],
        notes: `E2E submission ${i + 1}`,
      }, token);
      if (r.status !== 200 && r.status !== 201) { console.log(`got ${r.status}`); return false; }
      submissionId = r.body.submission?.id ?? r.body.id;
      return !!r.body.review;
    });
  }

  await test('8. GET /submissions/mine', async () => {
    const r = await api('GET', '/submissions/mine', undefined, token);
    return r.status === 200 && Array.isArray(r.body.submissions);
  });

  if (submissionId) {
    await test('9. GET /submissions/:id', async () => {
      const r = await api('GET', `/submissions/${submissionId}`, undefined, token);
      return r.status === 200 && !!r.body.submission;
    });
  }

  await test('10. POST /sprints/check-promotion-eligibility', async () => {
    const r = await api('POST', '/sprints/check-promotion-eligibility', {}, token);
    if (r.status === 400) { console.log(`400: ${JSON.stringify(r.body).slice(0, 80)}`); return false; }
    if (r.status !== 200) { console.log(`got ${r.status}`); return false; }
    interviewId = r.body.interviewId;
    return true;
  });

  if (interviewId) {
    await test('11. Start promotion interview', async () => {
      const r = await api('POST', `/promotion-interviews/${interviewId}/start`, {}, token);
      return r.status === 200 && !!r.body.firstQuestion;
    });

    await test('12. Interview turns (1-3)', async () => {
      for (let i = 0; i < 3; i++) {
        const r = await api('POST', `/promotion-interviews/${interviewId}/turn`, {
          answer: `Test answer ${i + 1}: I built a rate-limiter using sliding window algorithm with Redis counters.`,
        }, token);
        if (r.status !== 200) { console.log(`turn ${i + 1}: got ${r.status}`); return false; }
      }
      return true;
    });

    await test('13. Finalize interview', async () => {
      const r = await api('POST', `/promotion-interviews/${interviewId}/finalize`, {}, token);
      return r.status === 200 && !!r.body.decision;
    });
  }

  if (assignmentId) {
    await test('14. GET /capstones/assignment/:id', async () => {
      console.log(`Testing assignmentId: ${assignmentId}`);
      const r = await api('GET', `/capstones/assignment/${assignmentId}`, undefined, token);
      if (r.status !== 200) { console.log(`got ${r.status}, body:`, JSON.stringify(r.body).slice(0, 100)); return false; }
      console.log(`  body keys:`, Object.keys(r.body).join(','));
      capstoneId = r.body.capstone?.id ?? r.body.id;
      return !!capstoneId && !!(r.body.capstone?.brief ?? r.body.brief);
    });

    if (capstoneId) {
      // Force-pass the capstone BEFORE submission so the cert's tier matches the payload
      await PRISMA.capstone.update({
        where: { id: capstoneId },
        data: { passed: true, tier: 'merit' },
      });

      await test('15. Submit capstone', async () => {
        const r = await api('POST', `/capstones/${capstoneId}/submit`, {
          files: [{ path: 'src/index.js', content: '// Capstone\nfunction solve(input) { return input; }\nmodule.exports = { solve };' }],
          notes: 'E2E capstone',
        }, token);
        if (r.status === 500) { console.log(`500: ${JSON.stringify(r.body).slice(0, 100)}`); return false; }
        if (r.status !== 200 && r.status !== 201) { console.log(`got ${r.status}`); return false; }
        return !!(r.body.capstone?.tier ?? r.body.tier);
      });

      // Submit overwrites passed=false; force-pass again so cert can be issued
      await PRISMA.capstone.update({
        where: { id: capstoneId },
        data: { passed: true, tier: 'merit' },
      });

      await test('16. Issue certificate', async () => {
        const r = await api('POST', `/certificates/issue/${capstoneId}`, {}, token);
        if (r.status === 400) { console.log(`400: ${JSON.stringify(r.body).slice(0, 80)}`); return false; }
        if (r.status !== 200 && r.status !== 201) { console.log(`got ${r.status}: ${JSON.stringify(r.body).slice(0,100)}`); return false; }
        certificateId = r.body.certificate?.id ?? r.body.id;
        return !!certificateId && !!(r.body.certificate?.hash ?? r.body.hash);
      });
    }
  }

  if (certificateId) {
    await test('17. GET /certificates/:id/verify (public)', async () => {
      const r = await api('GET', `/certificates/${certificateId}/verify`);
      if (r.status !== 200) { console.log(`got ${r.status}`); return false; }
      if (!r.body.valid) { console.log(`invalid: ${r.body.reason}`); return false; }
      return !!r.body.certificate?.hash;
    });

    await test('18. GET /certificates/:id (public)', async () => {
      const r = await api('GET', `/certificates/${certificateId}`);
      return r.status === 200 && !!r.body.tier;
    });

    await test('19. GET /certificates/mine', async () => {
      const r = await api('GET', '/certificates/mine', undefined, token);
      return r.status === 200 && Array.isArray(r.body.certificates) && r.body.certificates.length >= 1;
    });
  }

  if (userId) {
    await test('20. GET /portfolio/:userId (public, owner)', async () => {
      // Owner fetch — auth header present, so visibility.short-circuit
      // is bypassed. Payload has the full owner shape.
      const r = await api('GET', `/portfolio/${userId}`, undefined, token);
      return (
        r.status === 200 &&
        r.body.user?.id === userId &&
        Array.isArray(r.body.certificates) &&
        r.body.stats
      );
    });

    // Recruiter marketplace case (10.5 Slice A): the dogfood user's
    // profile starts private (default). Verify (a) private profile
    // is HIDDEN from the public recruiter search and (b) once flipped
    // public, it shows up.
    await test('20a. GET /recruiters/search excludes private profile', async () => {
      const r = await api('GET', '/recruiters/search?limit=50');
      if (r.status !== 200) return false;
      const ids: string[] = (r.body.results ?? []).map((x: any) => x.id);
      return !ids.includes(userId);
    });

    await test('20b. PUT /auth/me/profile-visibility flips to public', async () => {
      const r = await api('PUT', '/auth/me/profile-visibility', { isPublic: true }, token);
      return r.status === 200 && r.body.isPublic === true;
    });

    await test('20c. GET /recruiters/search now includes user', async () => {
      const r = await api('GET', '/recruiters/search?limit=50');
      if (r.status !== 200) return false;
      const ids: string[] = (r.body.results ?? []).map((x: any) => x.id);
      return ids.includes(userId);
    });

    await test('20d. GET /portfolio/:userId (no auth) is now public', async () => {
      const r = await api('GET', `/portfolio/${userId}`);
      return r.status === 200 && r.body.user?.id === userId;
    });

    await test('20e. PUT /auth/me/profile-visibility flips back to private', async () => {
      const r = await api('PUT', '/auth/me/profile-visibility', { isPublic: false }, token);
      return r.status === 200 && r.body.isPublic === false;
    });
  }

  await test('21. XP ledger has entries', async () => {
    const xpAgg = await PRISMA.xPLedger.aggregate({
      where: { userId: userId! }, _sum: { delta: true }, _count: true,
    });
    console.log(`(${(xpAgg._sum.delta ?? 0)} XP, ${xpAgg._count} entries for userId=${userId?.slice(0,8)})`);
    return (xpAgg._count ?? 0) > 0;
  });

  console.log(`\n${colors.header}=== Results: ${passed} passed, ${failed} failed ===${colors.info}\n`);
  await PRISMA.$disconnect();
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error('E2E failed:', e);
  process.exit(1);
});
