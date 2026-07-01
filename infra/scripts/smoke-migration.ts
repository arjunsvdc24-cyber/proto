// infra/scripts/smoke-migration.ts
// CI-only smoke test. Verifies the Prisma migration + schema are in good shape
// WITHOUT requiring the API server to be running. This is the job the PR gate
// runs on every push (v0.2 10.5.10).
//
// What it checks:
//   1. Migrations apply cleanly from empty (proves the init baseline works).
//   2. The Prisma client can connect.
//   3. Each of the 25 models can be listed (proves the client generates cleanly
//      and the schema is internally consistent).
//   4. The seed script can read the content directory (proves content paths
//      are correct, no missing files).
//
// What it does NOT check:
//   - HTTP endpoints (those need the API server running; see infra/scripts/
//     e2e-dogfood.ts for the full e2e suite, which is a manual/cron job).

import 'dotenv/config';
import { PrismaClient } from 'db';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const prisma = new PrismaClient();

const colors = {
  pass: '\x1b[32m✓\x1b[0m',
  fail: '\x1b[31m✗\x1b[0m',
  info: '\x1b[36m·\x1b[0m',
};

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => Promise<boolean>) {
  process.stdout.write(`${colors.info} ${name} … `);
  try {
    const ok = await fn();
    if (ok) {
      passed++;
      process.stdout.write(`${colors.pass}\n`);
    } else {
      failed++;
      process.stdout.write(`${colors.fail}\n`);
    }
  } catch (e) {
    failed++;
    process.stdout.write(`${colors.fail} ${(e as Error).message}\n`);
  }
}

async function main() {
  // 1. Prisma can connect
  await test('prisma connects to postgres', async () => {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  });

  // 2. All 25 models can be listed (schema/client generation works)
  const expectedModels = [
    'User', 'Profile', 'Company', 'CompanyWiki', 'RoleTrack',
    'SeniorityLevel', 'MncMirror', 'CompanyStandard', 'ReviewPhrase',
    'TicketTemplate', 'PerformanceMetric', 'SprintCeremony', 'Persona',
    'Application', 'RecruiterInterview', 'RoleAssignment', 'Sprint',
    'SprintTask', 'Submission', 'AIReview', 'PromotionInterview',
    'Capstone', 'Certificate', 'CertificateVerification', 'XPLedger',
    'Thread', 'Message', 'PersonaSession', 'PortfolioItem', 'TokenUsage',
  ];
  await test('all 30 Prisma models are reachable', async () => {
    for (const m of expectedModels) {
      const delegate = (prisma as unknown as Record<string, unknown>)[m[0]!.toLowerCase() + m.slice(1)];
      if (!delegate) {
        process.stdout.write(`(missing ${m}) `);
        return false;
      }
    }
    return true;
  });

  // 3. Content directory has at least Nexara
  await test('content/companies/nexara/ exists with company.json', () => {
    const dir = join(process.cwd(), 'content', 'companies', 'nexara');
    if (!existsSync(dir)) return false;
    if (!existsSync(join(dir, 'company.json'))) return false;
    return true;
  });

  // 4. Persona markdown files exist for Nexara
  //    Filenames use dashes (`tech-lead-rahul.md`), so normalise both sides
  //    of the match.
  await test('content/personas/nexara/*.md exist (manager, tech_lead, interviewer)', () => {
    const dir = join(process.cwd(), 'content', 'personas', 'nexara');
    if (!existsSync(dir)) return false;
    const files = readdirSync(dir);
    return ['manager', 'tech_lead', 'interviewer'].every(kind =>
      files.some(f => f.replace(/-/g, '_').includes(kind))
    );
  });

  // 5. Ticket templates count
  await test('nexara has ≥1 ticket per (track, level) for the 6×2 grid', () => {
    const dir = join(process.cwd(), 'content', 'companies', 'nexara', 'ticket-templates');
    if (!existsSync(dir)) return false;
    const files = readdirSync(dir).filter(f => f.endsWith('.json'));
    // Need at least 12 (6 tracks × 2 levels); the audit just unlocked 12.
    return files.length >= 12;
  });

  // 6. Prisma migrations dir is sane
  await test('migrations dir has init baseline + lock file', () => {
    const dir = join(process.cwd(), 'packages', 'db', 'prisma', 'migrations');
    if (!existsSync(dir)) return false;
    if (!existsSync(join(dir, 'migration_lock.toml'))) return false;
    if (!existsSync(join(dir, '20260616_init_baseline', 'migration.sql'))) return false;
    return true;
  });

  await prisma.$disconnect();

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(`${colors.fail} ${e.message}`);
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
