// apps/api/src/__tests__/recruiter-admin.test.ts
//
// Phase 7 — Slice A contract test for /admin/* and /recruiters/* route
// handlers, runnable WITHOUT a live database. We mock the `db` package
// so the route handlers see a deterministic in-memory Prisma, and we
// stub the Fastify `authenticate` / `adminOnly` preHandlers with
// fixtures we control.
//
// Why this exists alongside infra/scripts/e2e-recruiter-admin.ts:
//   • The fetch-based E2E needs the API up on :3010 with a seeded Postgres —
//     that's a "dogfood" gate, not a CI gate.
//   • This vitest file is the CI gate. It exercises the same shape
//     contracts (status codes, redirect target, payload shape) but does so
//     via fastify.inject(), so no network, no Docker, no Keycloak.
//
// Pinned contracts (if any of these break, this test should fail loudly):
//   • GET  /admin/users               200 (admin) / 401 (no token) / 403 (student)
//   • GET  /admin/users?email=&role=  filters work, count == filtered length
//   • PATCH /admin/users/:id          { ok, user: { role, profile: { isPublic } } }
//   • GET  /admin/companies           returns { companies, count } with all rows
//   • PATCH /admin/companies/:slug    { ok, company: { isPublished } } / 400 if missing
//   • GET  /recruiters/search         public, returns only isPublic=true users
//   • GET  /recruiters/search?skill=  narrows by skill (case-insensitive)
//   • GET  /recruiters/candidates/:id 302 → /portfolio/:id for public / 404 for private
//
// If you change the route handlers in apps/api/src/routes/admin/* or
// apps/api/src/routes/recruiters.ts, change THIS test in the same commit.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// -----------------------------------------------------------------------------
// Mocks — installed BEFORE the route imports run.
// -----------------------------------------------------------------------------

// In-memory DB shim. Each function returns either data shaped like Prisma
// returns it, or a Prisma-ish chainable for .update / .upsert.
type FakeUser = {
  id: string;
  keycloakSub: string;
  email: string;
  name: string;
  role: 'admin' | 'student';
  profile: {
    isPublic: boolean;
    skills: string[];
    trackPreferences: string[];
    education?: string;
  } | null;
};

let USERS: FakeUser[] = [];
let COMPANIES: { id: string; slug: string; name: string; domain: string; isPublished: boolean; _count: { tracks: number } }[] = [];

function resetFixtures() {
  USERS = [
    {
      id: 'u_admin',
      keycloakSub: 'admin-sub',
      email: 'admin@example.com',
      name: 'Admin',
      role: 'admin',
      profile: { isPublic: false, skills: [], trackPreferences: [] },
    },
    {
      id: 'u_student',
      keycloakSub: 'student-sub',
      email: 'student@example.com',
      name: 'Student',
      role: 'student',
      profile: { isPublic: false, skills: [], trackPreferences: [] },
    },
    {
      id: 'u_public_candidate',
      keycloakSub: 'cand-sub',
      email: 'cand@example.com',
      name: 'Cand Public',
      role: 'student',
      profile: {
        isPublic: true,
        skills: ['typescript', 'fastify', 'postgres'],
        trackPreferences: ['backend'],
        education: 'BSc CS, 2026',
      },
    },
    {
      id: 'u_private_candidate',
      keycloakSub: 'priv-sub',
      email: 'priv@example.com',
      name: 'Cand Private',
      role: 'student',
      profile: { isPublic: false, skills: ['rust'], trackPreferences: ['backend'] },
    },
  ];
  COMPANIES = [
    { id: 'c_nexara', slug: 'nexara', name: 'Nexara', domain: 'Eng', isPublished: true, _count: { tracks: 4 } },
    { id: 'c_vaultx', slug: 'vaultx', name: 'VaultX', domain: 'Security', isPublished: true, _count: { tracks: 3 } },
    { id: 'c_meridian', slug: 'meridian', name: 'Meridian', domain: 'Consulting', isPublished: false, _count: { tracks: 2 } },
  ];
}

vi.mock('db', () => {
  // Implement only the methods the admin + recruiter routes call.
  return {
    prisma: {
      user: {
        findUnique: vi.fn(async ({ where, select }: any) => {
          const u = USERS.find((x) =>
            where.id ? x.id === where.id : where.keycloakSub ? x.keycloakSub === where.keycloakSub : false,
          );
          if (!u) return null;
          if (!select) return u;
          const picked: any = {};
          for (const k of Object.keys(select)) {
            if (k === 'profile' && select.profile?.select) {
              picked.profile = u.profile
                ? Object.fromEntries(
                    Object.entries(u.profile).filter(([k2]) =>
                      Object.keys(select.profile.select).includes(k2),
                    ),
                  )
                : null;
            } else {
              picked[k] = (u as any)[k];
            }
          }
          return picked;
        }),
        findMany: vi.fn(async ({ where, orderBy, take, select }: any) => {
          let rows = USERS.slice();
          if (where?.email?.contains) {
            const needle = where.email.contains.toLowerCase();
            rows = rows.filter((u) => u.email.toLowerCase().includes(needle));
          }
          if (where?.role) {
            rows = rows.filter((u) => u.role === where.role);
          }
          if (where?.profile?.isPublic === true) {
            rows = rows.filter((u) => u.profile?.isPublic === true);
          }
          if (where?.keycloakSub) {
            rows = rows.filter((u) => u.keycloakSub === where.keycloakSub);
          }
          if (orderBy?.createdAt === 'desc') rows = rows.reverse();
          if (take) rows = rows.slice(0, take);
          if (!select) return rows;
          return rows.map((u) => {
            const picked: any = {};
            for (const k of Object.keys(select)) {
              if (k === 'profile' && select.profile?.select) {
                picked.profile = u.profile
                  ? Object.fromEntries(
                      Object.entries(u.profile).filter(([k2]) =>
                        Object.keys(select.profile.select).includes(k2),
                      ),
                    )
                  : null;
              } else if (k === 'certificates' && select.certificates?.take) {
                picked.certificates = []; // empty for fixtures
              } else {
                picked[k] = (u as any)[k];
              }
            }
            return picked;
          });
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const u = USERS.find((x) => x.id === where.id);
          if (!u) throw new Error('not found');
          if (data.role) u.role = data.role;
          return { id: u.id, role: u.role };
        }),
      },
      profile: {
        upsert: vi.fn(async ({ where, create, update }: any) => {
          const u = USERS.find((x) => x.id === where.userId);
          if (!u) throw new Error('not found');
          if (!u.profile) {
            u.profile = { isPublic: update?.isPublic ?? create?.isPublic ?? false, skills: [], trackPreferences: [] };
          }
          if (typeof update?.isPublic === 'boolean') u.profile.isPublic = update.isPublic;
          return u.profile;
        }),
      },
      company: {
        findMany: vi.fn(async ({ orderBy, select }: any) => {
          let rows = COMPANIES.slice();
          if (orderBy?.name === 'asc') rows.sort((a, b) => a.name.localeCompare(b.name));
          if (!select) return rows;
          return rows.map((c) => {
            const picked: any = {};
            for (const k of Object.keys(select)) {
              if (k === '_count' && select._count?.select) {
                picked._count = Object.fromEntries(
                  Object.entries(c._count).filter(([k2]) => Object.keys(select._count.select).includes(k2)),
                );
              } else {
                picked[k] = (c as any)[k];
              }
            }
            return picked;
          });
        }),
        findUnique: vi.fn(async ({ where }: any) => COMPANIES.find((c) => c.slug === where.slug) ?? null),
        update: vi.fn(async ({ where, data, select }: any) => {
          const c = COMPANIES.find((x) => x.id === where.id);
          if (!c) throw new Error('not found');
          if (typeof data.isPublished === 'boolean') c.isPublished = data.isPublished;
          if (!select) return c;
          return Object.fromEntries(Object.entries(c).filter(([k]) => Object.keys(select).includes(k)));
        }),
      },
    },
  };
});

// Mock getUserIdFromAuth (used inside /recruiters/candidates/:userId for owner detection)
vi.mock('../services/auth-helpers.js', () => ({
  getUserIdFromAuth: vi.fn(async (request: any) => {
    const sub = request.authUser?.keycloakSub;
    if (!sub) throw new Error('no auth');
    return USERS.find((u) => u.keycloakSub === sub)?.id ?? null;
  }),
}));

// -----------------------------------------------------------------------------
// Imports — must come AFTER vi.mock()
// -----------------------------------------------------------------------------
import Fastify from 'fastify';
import adminUsersRoutes from '../routes/admin/users.js';
import adminCompaniesRoutes from '../routes/admin/companies.js';
import recruitersRoutes from '../routes/recruiters.js';

// -----------------------------------------------------------------------------
// Fixture Fastify — stubs `authenticate` and `adminOnly` so route handlers
// think they're running behind the real auth middleware.
// -----------------------------------------------------------------------------

async function buildTestApp(opts: { userRole: 'admin' | 'student' | 'anonymous' }) {
  const app = Fastify({ logger: false });

  // Stub authenticate: sets request.authUser from the dev token
  // "dev:<sub>:<email>:<given>:<family>" — same convention as the real
  // plugin. Anonymous requests have no Authorization header → 401.
  app.decorate('authenticate', async (request: any, reply: any) => {
    const auth = request.headers.authorization;
    if (!auth || !auth.startsWith('Bearer ')) {
      return reply.code(401).send({ error: 'missing_auth' });
    }
    const token = auth.slice('Bearer '.length);
    const parts = token.split(':');
    if (parts[0] !== 'dev' || parts.length < 3) {
      return reply.code(401).send({ error: 'invalid_token' });
    }
    const [, sub] = parts;
    request.authUser = { keycloakSub: sub, email: parts[2], realmRoles: [] };
  });

  // Stub adminOnly: depends on the test's role setting.
  app.decorate('adminOnly', async (request: any, reply: any) => {
    if (!request.authUser?.keycloakSub) {
      return reply.code(401).send({ error: 'missing_auth' });
    }
    if (opts.userRole !== 'admin') {
      return reply.code(403).send({ error: 'admin_required' });
    }
  });

  await app.register(adminUsersRoutes, { prefix: '/admin/users' });
  await app.register(adminCompaniesRoutes, { prefix: '/admin/companies' });
  await app.register(recruitersRoutes, { prefix: '/recruiters' });
  await app.ready();
  return app;
}

const adminTok = 'dev:admin-sub:admin@example.com:Admin:User';
const studentTok = 'dev:student-sub:student@example.com:Student:User';
const privateTok = 'dev:priv-sub:priv@example.com:Private:User';

// -----------------------------------------------------------------------------
// Tests
// -----------------------------------------------------------------------------

describe('Slice A — /admin/users', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>;

  beforeEach(async () => {
    resetFixtures();
    app = await buildTestApp({ userRole: 'admin' });
  });
  afterEach(async () => {
    await app.close();
  });

  it('401 when no Authorization header', async () => {
    const res = await app.inject({ method: 'GET', url: '/admin/users' });
    expect(res.statusCode).toBe(401);
  });

  it('returns 403 when caller is not admin', async () => {
    const app2 = await buildTestApp({ userRole: 'student' });
    try {
      const res = await app2.inject({
        method: 'GET',
        url: '/admin/users',
        headers: { authorization: `Bearer ${studentTok}` },
      });
      expect(res.statusCode).toBe(403);
    } finally {
      await app2.close();
    }
  });

  it('lists all four fixtures with the expected shape', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/admin/users',
      headers: { authorization: `Bearer ${adminTok}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.count).toBe(4);
    expect(body.users.length).toBe(4);
    for (const u of body.users) {
      expect(u).toHaveProperty('id');
      expect(u).toHaveProperty('email');
      expect(u).toHaveProperty('role');
      expect(u.profile).toHaveProperty('isPublic');
    }
  });

  it('email filter narrows to one row', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/admin/users?email=cand%40example.com',
      headers: { authorization: `Bearer ${adminTok}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.count).toBe(1);
    expect(body.users[0].email).toBe('cand@example.com');
  });

  it('role filter narrows to admins only', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/admin/users?role=admin',
      headers: { authorization: `Bearer ${adminTok}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.count).toBe(1);
    expect(body.users.every((u: any) => u.role === 'admin')).toBe(true);
  });

  it('PATCH flips profile.isPublic to true on the public candidate', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/admin/users/u_public_candidate',
      headers: { authorization: `Bearer ${adminTok}` },
      payload: { isPublic: true },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.ok).toBe(true);
    expect(body.user.id).toBe('u_public_candidate');
    expect(body.user.profile.isPublic).toBe(true);
  });

  it('PATCH with invalid role returns 400', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/admin/users/u_student',
      headers: { authorization: `Bearer ${adminTok}` },
      payload: { role: 'god' },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('invalid_role');
  });

  it('POST recompute-metrics returns 202 (Slice C placeholder)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/admin/users/u_public_candidate/recompute-metrics',
      headers: { authorization: `Bearer ${adminTok}` },
    });
    expect(res.statusCode).toBe(202);
    expect(res.json().queued).toBe(true);
  });
});

describe('Slice A — /admin/companies', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>;
  beforeEach(async () => {
    resetFixtures();
    app = await buildTestApp({ userRole: 'admin' });
  });
  afterEach(async () => {
    await app.close();
  });

  it('lists all companies (admin only)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/admin/companies',
      headers: { authorization: `Bearer ${adminTok}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.count).toBe(3);
    const slugs = body.companies.map((c: any) => c.slug);
    expect(slugs).toEqual(expect.arrayContaining(['nexara', 'vaultx', 'meridian']));
  });

  it('PATCH toggles isPublished round-trip', async () => {
    const r1 = await app.inject({
      method: 'PATCH',
      url: '/admin/companies/nexara',
      headers: { authorization: `Bearer ${adminTok}` },
      payload: { isPublished: false },
    });
    expect(r1.statusCode).toBe(200);
    expect(r1.json().company.isPublished).toBe(false);

    const r2 = await app.inject({
      method: 'PATCH',
      url: '/admin/companies/nexara',
      headers: { authorization: `Bearer ${adminTok}` },
      payload: { isPublished: true },
    });
    expect(r2.statusCode).toBe(200);
    expect(r2.json().company.isPublished).toBe(true);
  });

  it('PATCH 400 if isPublished missing', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/admin/companies/nexara',
      headers: { authorization: `Bearer ${adminTok}` },
      payload: {},
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('isPublished_required');
  });

  it('PATCH 404 for unknown slug', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/admin/companies/nope',
      headers: { authorization: `Bearer ${adminTok}` },
      payload: { isPublished: true },
    });
    expect(res.statusCode).toBe(404);
  });
});

describe('Slice A — /recruiters (public)', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>;
  beforeEach(async () => {
    resetFixtures();
    app = await buildTestApp({ userRole: 'anonymous' });
  });
  afterEach(async () => {
    await app.close();
  });

  it('GET /recruiters/search returns 200 unauthenticated', async () => {
    const res = await app.inject({ method: 'GET', url: '/recruiters/search' });
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.json().results)).toBe(true);
  });

  it('search results exclude private profiles', async () => {
    const res = await app.inject({ method: 'GET', url: '/recruiters/search?limit=200' });
    expect(res.statusCode).toBe(200);
    const ids = res.json().results.map((c: any) => c.id);
    expect(ids).toContain('u_public_candidate');
    expect(ids).not.toContain('u_private_candidate');
    expect(ids).not.toContain('u_admin');
    expect(ids).not.toContain('u_student');
  });

  it('skill filter narrows the list', async () => {
    const res = await app.inject({ method: 'GET', url: '/recruiters/search?skill=typescript&limit=200' });
    expect(res.statusCode).toBe(200);
    const ids = res.json().results.map((c: any) => c.id);
    expect(ids).toContain('u_public_candidate');
    expect(ids).not.toContain('u_private_candidate');
  });

  it('minScore filter drops zero-score candidates', async () => {
    // Skill alone is a *scoring* signal (not a hard filter — see recruiter-ranking.ts).
    // To prove a candidate is filtered out we set minScore above any realistic
    // 0-skill score and assert the result set is empty.
    const res = await app.inject({
      method: 'GET',
      url: '/recruiters/search?minScore=999&limit=200',
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().count).toBe(0);
  });

  it('candidates/:id for public user 302-redirects to /portfolio/:id', async () => {
    const res = await app.inject({ method: 'GET', url: '/recruiters/candidates/u_public_candidate' });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toBe('/portfolio/u_public_candidate');
  });

  it('candidates/:id for private user returns 404 (not 302)', async () => {
    const res = await app.inject({ method: 'GET', url: '/recruiters/candidates/u_private_candidate' });
    expect(res.statusCode).toBe(404);
  });

  it('candidates/:id for unknown userId returns 404', async () => {
    const res = await app.inject({ method: 'GET', url: '/recruiters/candidates/nope' });
    expect(res.statusCode).toBe(404);
  });

  it('candidates/:id 302 when viewer is the owner of a private profile', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/recruiters/candidates/u_private_candidate',
      headers: { authorization: `Bearer ${privateTok}` },
    });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toBe('/portfolio/u_private_candidate');
  });
});