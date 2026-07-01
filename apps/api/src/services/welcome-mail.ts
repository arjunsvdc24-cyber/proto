// apps/api/src/services/welcome-mail.ts
//
// Idempotently sends the "Welcome to DreamClerk" mail to a user the
// first time they sign in. The criterion is "is there already a
// welcome mail to this recipient?" — we don't track a separate flag
// because mail is itself the source of truth. MailRoute surfaces this
// as the first message in the inbox.

import { prisma } from 'db';
import type { User } from 'db';

const WELCOME_SUBJECT = 'Welcome to DreamClerk';
const SYSTEM_FROM_EMAIL = 'system@dreamclerk.local';

export async function sendWelcomeMailIfMissing(toUser: User): Promise<void> {
  const existing = await prisma.mail.findFirst({
    where: {
      toUserId: toUser.id,
      subject: WELCOME_SUBJECT,
    },
    select: { id: true },
  });
  if (existing) return;

  // Find or create the system sender. A real deployment would resolve
  // this from a per-company HR persona; for now we use a deterministic
  // shared system account so every new hire sees the same onboarding
  // note.
  const fromUser = await prisma.user.upsert({
    where: { keycloakSub: 'system:dreamclerk' },
    create: {
      keycloakSub: 'system:dreamclerk',
      email: SYSTEM_FROM_EMAIL,
      name: 'DreamClerk HQ',
      roles: ['system'],
    },
    update: {},
  });

  await prisma.mail.create({
    data: {
      fromUserId: fromUser.id,
      toUserId: toUser.id,
      subject: WELCOME_SUBJECT,
      kind: 'system',
      body: [
        `Hi ${toUser.givenName ?? toUser.name ?? 'there'},`,
        '',
        'Welcome to DreamClerk. Here\'s what to do in your first hour:',
        '',
        '1. Open /companies and pick a mock company — Nexara is the friendliest starting point.',
        '2. Once you\'re "hired", open the workspace and complete the first ticket.',
        '3. Hit Run on a file to execute it; the terminal below the editor streams Judge0 output.',
        '4. When you\'re done with a ticket, click Submit — your AI tech lead will review it.',
        '',
        'Every action you take earns XP. After ~2 hours of work you\'ll have enough XP for an intern → junior promotion, and a Polygon-anchored certificate at the end.',
        '',
        'Reply here if anything looks broken. The system is wired to a real Keycloak instance, Postgres, Redis, Judge0 and Polygon — so the only thing that\'s mocked is the company and your colleagues.',
        '',
        '— DreamClerk HQ',
      ].join('\n'),
    },
  });
}