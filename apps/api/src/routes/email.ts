// apps/api/src/routes/email.ts
//
// Phase 3D — Company Email.
//
// GET /email — list the user's inbox (threads of kind=email where the user
// is the recipient, plus any system messages about resignations /
// approvals).
//
// POST /email/:id/read — mark a message as read.
//
// POST /email/send — send a free-form email to a manager/persona
// (used for the resignation letter, the experience letter request,
// the "I need help" email, etc).

import type { FastifyPluginAsync } from 'fastify';
import { prisma } from 'db';

async function getInternalUser(request: {
  authUser?: { keycloakSub: string };
}): Promise<{ id: string; role: string } | null> {
  if (!request.authUser) return null;
  const user = await prisma.user.findUnique({
    where: { keycloakSub: request.authUser.keycloakSub },
    select: { id: true, role: true },
  });
  return user;
}

interface EmailEntry {
  id: string;
  fromName: string;
  fromRole: string;
  subject: string;
  body: string;
  read: boolean;
  createdAt: string;
  threadId: string;
  kind: 'inbox' | 'sent' | 'system';
}

const emailRoutes: FastifyPluginAsync = async (app) => {
  // List inbox: messages where user is recipient, ordered by recency.
  app.get(
    '/',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      try {
        const user = await getInternalUser(request);
        if (!user) return reply.code(401).send({ error: 'User not provisioned' });

        // Threads the user owns, filtered to those with `context.kind` in
        // {email, resignation, experience_letter, system_email}.
        // Prisma's JSON `path` filter is not exposed in this version, so
        // we pull all user threads and filter in JS — fine at this scale.
        const allThreads = await prisma.thread.findMany({
          where: { userId: user.id },
          include: {
            messages: { orderBy: { createdAt: 'asc' } },
            persona: { select: { id: true, name: true, kind: true } },
          },
          orderBy: { lastMessageAt: 'desc' },
        });
        const allowedKinds = new Set([
          'email',
          'resignation',
          'experience_letter',
          'system_email',
        ]);
        const threads = allThreads.filter((t) => {
          const ctx = (t.context ?? {}) as { kind?: string };
          return typeof ctx.kind === 'string' && allowedKinds.has(ctx.kind);
        });

        const emails: EmailEntry[] = threads.flatMap((t) => {
          const ctx = (t.context ?? {}) as { subject?: string; kind?: string };
          return t.messages.map((m) => ({
            id: m.id,
            fromName: m.role === 'user' ? 'You' : t.persona?.name ?? 'system',
            fromRole: m.role === 'user' ? 'intern' : (t.persona?.kind ?? 'system'),
            subject: ctx.subject ?? (m.role === 'system' ? 'System' : '(no subject)'),
            body: m.content,
            read: false, // We don't track read state in the schema; mark unread for now
            createdAt: m.createdAt.toISOString(),
            threadId: t.id,
            kind: m.role === 'user' ? 'sent' : 'inbox',
          }));
        });

        return reply.send({ emails });
      } catch (err) {
        request.log.error({ err }, 'GET /email failed');
        return reply.code(500).send({ error: 'Failed to load inbox' });
      }
    },
  );

  // Send an email — creates a thread of kind=email and persists the
  // outbound message. The persona-runtime reply (if any) lands in the
  // same thread.
  app.post<{
    Body: {
      personaId: string;
      subject: string;
      body: string;
      kind?: 'email' | 'resignation' | 'experience_letter';
    };
  }>(
    '/send',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      try {
        const user = await getInternalUser(request);
        if (!user) return reply.code(401).send({ error: 'User not provisioned' });

        const { personaId, subject, body, kind } = request.body ?? ({} as Record<string, string>);
        if (!personaId || !subject || !body || body.trim().length < 4) {
          return reply.code(400).send({ error: 'personaId, subject, body required' });
        }

        const persona = await prisma.persona.findUnique({ where: { id: personaId } });
        if (!persona) return reply.code(404).send({ error: 'persona_not_found' });

        const thread = await prisma.thread.create({
          data: {
            userId: user.id,
            personaId,
            context: {
              kind: kind ?? 'email',
              subject,
            },
          },
        });
        await prisma.message.create({
          data: {
            threadId: thread.id,
            userId: user.id,
            personaId,
            role: 'user',
            content: body,
          },
        });
        await prisma.thread.update({
          where: { id: thread.id },
          data: { lastMessageAt: new Date() },
        });

        return reply.send({ ok: true, threadId: thread.id });
      } catch (err) {
        request.log.error({ err }, 'POST /email/send failed');
        return reply.code(500).send({ error: 'Failed to send' });
      }
    },
  );
};

export default emailRoutes;