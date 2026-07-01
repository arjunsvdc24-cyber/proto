// apps/api/src/routes/me.ts
//
// GET /me/active-personas — list personas for the user's active assignment.
// Used by the Inbox composer to pick a recipient (manager, tech_lead, etc).
//
// GET /me/active — return the user's active assignment + manager persona
// (used by the dashboard hero).
//
// POST /me/agent-message — proxy a chat message to the persona-runtime
// service. Used by the AI Agent page so the web never has to call the
// persona-runtime container directly (avoids CORS + keeps the auth
// token in the same request envelope).

import type { FastifyPluginAsync } from 'fastify';
import { prisma } from 'db';
import { persona } from '../services/persona-client.js';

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

const meRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/active-personas',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      try {
        const user = await getInternalUser(request);
        if (!user) return reply.code(401).send({ error: 'User not provisioned' });

        const assignment = await prisma.roleAssignment.findFirst({
          where: { userId: user.id, status: 'active' },
          include: { track: true },
        });
        if (!assignment) {
          return reply.send({ personas: [] });
        }

        const personas = await prisma.persona.findMany({
          where: { companyId: assignment.track.companyId },
          select: { id: true, name: true, kind: true },
          orderBy: { kind: 'asc' },
        });

        return reply.send({ personas });
      } catch (err) {
        request.log.error({ err }, 'GET /me/active-personas failed');
        return reply.code(500).send({ error: 'Failed to load personas' });
      }
    },
  );

  app.get(
    '/active',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      try {
        const user = await getInternalUser(request);
        if (!user) return reply.code(401).send({ error: 'User not provisioned' });

        const assignment = await prisma.roleAssignment.findFirst({
          where: { userId: user.id, status: 'active' },
          include: {
            track: { include: { company: true } },
            level: true,
          },
        });
        if (!assignment) return reply.send({ assignment: null });

        const manager = await prisma.persona.findFirst({
          where: { companyId: assignment.track.companyId, kind: 'manager' },
        });
        return reply.send({ assignment, manager });
      } catch (err) {
        request.log.error({ err }, 'GET /me/active failed');
        return reply.code(500).send({ error: 'Failed to load active assignment' });
      }
    },
  );

  // POST /me/agent-message — proxy one turn of the AI Agent chat to the
  // persona-runtime microservice. The web never talks to persona-runtime
  // directly; this route keeps the auth envelope + CORS in one place.
  // Body: { personaId: string, text: string, threadId?: string }
  app.post<{ Body: { personaId: string; text: string; threadId?: string } }>(
    '/agent-message',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      try {
        const user = await getInternalUser(request);
        if (!user) return reply.code(401).send({ error: 'User not provisioned' });

        const body = request.body as { personaId?: string; text?: string; threadId?: string } | undefined;
        if (!body?.personaId || !body?.text?.trim()) {
          return reply.code(400).send({ error: 'personaId + text required' });
        }

        // Ensure the persona exists and (optionally) belongs to the user's
        // active company. We do NOT block public personas — a brand-new
        // student exploring the AI Agent in /team should be able to talk to
        // a cast member without first being hired. We just gate on the
        // persona existing.
        const personaRow = await prisma.persona.findUnique({ where: { id: body.personaId } });
        if (!personaRow) return reply.code(404).send({ error: 'persona_not_found' });

        const resp = await persona.sendMessage(body.personaId, {
          userId: user.id,
          personaId: body.personaId,
          text: body.text,
          threadId: body.threadId,
        });
        return reply.send(resp);
      } catch (err) {
        request.log.error({ err }, 'POST /me/agent-message failed');
        return reply.code(502).send({ error: 'persona_runtime_unreachable' });
      }
    },
  );
};

export default meRoutes;