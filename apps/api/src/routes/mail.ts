// apps/api/src/routes/mail.ts
//
// W5.1B: mail API. Inbox + per-message GET.
// All routes gated by app.authenticate. Mail scoped by toUserId == current user.
//
// Endpoints:
//   GET  /mail?folder=inbox|sent     — list mail for current user
//   GET  /mail/:id                   — single mail (must be sender or recipient)
//   POST /mail/:id/read              — mark as read
//   POST /mail                       — admin: compose (used by persona-runtime + onboarding)

import type { FastifyPluginAsync } from 'fastify';
import { prisma } from 'db';
import { z } from 'zod';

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

const mailBodyLimit = 16_000;

const mailRoutes: FastifyPluginAsync = async (app) => {
  // GET /mail?folder=inbox|sent
  app.get<{ Querystring: { folder?: 'inbox' | 'sent' } }>(
    '/',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      const user = await getInternalUser(request);
      if (!user) return reply.code(401).send({ error: 'User not provisioned' });

      const folder = request.query.folder ?? 'inbox';
      const where = folder === 'sent' ? { fromUserId: user.id } : { toUserId: user.id };

      const messages = await prisma.mail.findMany({
        where,
        orderBy: { sentAt: 'desc' },
        take: 100,
        include: {
          fromUser: { select: { id: true, name: true, email: true } },
          toUser: { select: { id: true, name: true, email: true } },
        },
      });
      return reply.send({ messages, folder });
    },
  );

  // GET /mail/:id
  app.get<{ Params: { id: string } }>(
    '/:id',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      const user = await getInternalUser(request);
      if (!user) return reply.code(401).send({ error: 'User not provisioned' });

      const msg = await prisma.mail.findUnique({
        where: { id: request.params.id },
        include: {
          fromUser: { select: { id: true, name: true, email: true } },
          toUser: { select: { id: true, name: true, email: true } },
        },
      });
      if (!msg) return reply.code(404).send({ error: 'mail_not_found' });

      // SECURITY: only sender or recipient may read.
      if (msg.fromUserId !== user.id && msg.toUserId !== user.id) {
        return reply.code(403).send({ error: 'forbidden' });
      }

      // Auto-mark-as-read when recipient fetches
      if (msg.toUserId === user.id && !msg.isRead) {
        await prisma.mail.update({
          where: { id: msg.id },
          data: { isRead: true, readAt: new Date() },
        });
        msg.isRead = true;
        msg.readAt = new Date();
      }

      return reply.send({ message: msg });
    },
  );

  // POST /mail/:id/read
  app.post<{ Params: { id: string } }>(
    '/:id/read',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      const user = await getInternalUser(request);
      if (!user) return reply.code(401).send({ error: 'User not provisioned' });

      const msg = await prisma.mail.findUnique({ where: { id: request.params.id } });
      if (!msg) return reply.code(404).send({ error: 'mail_not_found' });
      if (msg.toUserId !== user.id) return reply.code(403).send({ error: 'forbidden' });

      const updated = await prisma.mail.update({
        where: { id: msg.id },
        data: { isRead: true, readAt: new Date() },
      });
      return reply.send({ message: updated });
    },
  );

  // POST /mail — admin: compose
  app.post<{
    Body: {
      fromUserId: string;
      toUserId: string;
      subject: string;
      body: string;
      kind?: 'hr' | 'client' | 'leadership' | 'peer' | 'system';
      companyId?: string;
    };
  }>(
    '/',
    { onRequest: [app.authenticate, app.adminOnly] },
    async (request, reply) => {
      const schema = z.object({
        fromUserId: z.string(),
        toUserId: z.string(),
        subject: z.string().min(1).max(200),
        body: z.string().min(1).max(mailBodyLimit),
        kind: z.enum(['hr', 'client', 'leadership', 'peer', 'system']).optional(),
        companyId: z.string().optional(),
      });
      const parsed = schema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'invalid_body', details: parsed.error.flatten() });
      }
      const m = await prisma.mail.create({
        data: {
          fromUserId: parsed.data.fromUserId,
          toUserId: parsed.data.toUserId,
          subject: parsed.data.subject,
          body: parsed.data.body,
          kind: (parsed.data.kind ?? 'system') as any,
          companyId: parsed.data.companyId,
        },
      });
      return reply.send({ message: m });
    },
  );
};

export default mailRoutes;
