// apps/api/src/routes/threads.ts
//
// GET /threads/:id/messages — return all messages in a thread, oldest first.
//
// Phase 3A/3B/5B use this to render standup history, sprint review
// transcripts, and post-crisis postmortems. Authorization: caller must
// own the thread (thread.userId === user.id).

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

const threadRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Params: { id: string } }>(
    '/:id/messages',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      try {
        const user = await getInternalUser(request);
        if (!user) return reply.code(401).send({ error: 'User not provisioned' });

        const { id } = request.params;
        const thread = await prisma.thread.findUnique({ where: { id } });
        if (!thread) return reply.code(404).send({ error: 'thread_not_found' });
        if (thread.userId !== user.id) {
          return reply.code(403).send({ error: 'forbidden' });
        }

        const messages = await prisma.message.findMany({
          where: { threadId: id },
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            role: true,
            content: true,
            createdAt: true,
            personaId: true,
          },
        });
        return reply.send({
          threadId: id,
          context: thread.context,
          messages: messages.map((m) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            createdAt: m.createdAt,
            personaId: m.personaId,
          })),
        });
      } catch (err) {
        request.log.error({ err }, 'GET /threads/:id/messages failed');
        return reply.code(500).send({ error: 'Failed to load thread' });
      }
    },
  );
};

export default threadRoutes;