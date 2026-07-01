// infra/scripts/seed-test-user.ts
// ============================================================
// pnpm db:seed:user
// ============================================================
// Inserts a single test user matching the Keycloak user the W2 E2E test
// logs in as. Idempotent: upserts on keycloakSub.
// ============================================================

import 'dotenv/config';
import { PrismaClient } from 'db';

const prisma = new PrismaClient();

const TEST_KEYCLOAK_SUB = process.env.TEST_KEYCLOAK_SUB ?? 'test-sub-arjun-001';
const TEST_EMAIL = process.env.TEST_EMAIL ?? 'arjun.test@dreamclerk.local';
const TEST_NAME = process.env.TEST_NAME ?? 'Arjun Test';
const TEST_USERNAME = process.env.TEST_USERNAME ?? 'arjun-test';
const TEST_PASSWORD = process.env.TEST_PASSWORD ?? 'test1234';

async function main() {
  const user = await prisma.user.upsert({
    where: { keycloakSub: TEST_KEYCLOAK_SUB },
    create: {
      keycloakSub: TEST_KEYCLOAK_SUB,
      email: TEST_EMAIL,
      name: TEST_NAME,
      preferredUsername: TEST_USERNAME,
      givenName: 'Arjun',
      familyName: 'Test',
      roles: ['student'],
      profile: {
        create: {
          skills: ['TypeScript', 'React', 'Node.js'],
          domains: ['saas', 'fintech'],
          trackPreferences: ['backend', 'fullstack'],
          education: 'B.Tech CS, 2026',
        },
      },
    },
    update: {
      email: TEST_EMAIL,
      name: TEST_NAME,
      preferredUsername: TEST_USERNAME,
    },
    include: { profile: true },
  });
  console.log('✓ Seeded test user:');
  console.log('  id            =', user.id);
  console.log('  keycloakSub   =', user.keycloakSub);
  console.log('  email         =', user.email);
  console.log('  username      =', user.preferredUsername);
  console.log('  profile id    =', user.profile?.id ?? '(none)');
  console.log('');
  console.log('In Keycloak, create a user with these matching attributes:');
  console.log('  Username      =', TEST_USERNAME);
  console.log('  Email         =', TEST_EMAIL);
  console.log('  First name    = Arjun');
  console.log('  Last name     = Test');
  console.log('  Password      =', TEST_PASSWORD);
  console.log('  Then paste the Keycloak "sub" UUID into TEST_KEYCLOAK_SUB above and re-run.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
