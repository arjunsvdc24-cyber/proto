// apps/api/src/routes/channels.ts
//
// W5.1B: chat-as-center — team channel API.
// All routes gated by app.authenticate; channel membership check on read/write.
//
// Endpoints:
//   GET  /companies/:slug/channels                       — list channels user is a member of
//   POST /companies/:slug/channels                       — create channel (admin only, used by W5.1E seed)
//   GET  /companies/:slug/channels/:channelId/messages   — list messages
//   POST /companies/:slug/channels/:channelId/messages   — post a message
//   POST /companies/:slug/channels/:channelId/members   — add user (admin only)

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

async function getCompanyBySlug(slug: string) {
  return prisma.company.findUnique({ where: { slug } });
}

async function assertMember(userId: string, channelId: string): Promise<boolean> {
  const m = await prisma.channelMember.findUnique({
    where: { channelId_userId: { channelId, userId } },
  });
  return !!m;
}

const channelRoutes: FastifyPluginAsync = async (app) => {
  // GET /channels — list channels user is a member of (for a given company)
  app.get<{ Params: { slug: string } }>(
    '/:slug/channels',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      const user = await getInternalUser(request);
      if (!user) return reply.code(401).send({ error: 'User not provisioned' });

      const company = await getCompanyBySlug(request.params.slug);
      if (!company) return reply.code(404).send({ error: 'company_not_found' });

      const memberships = await prisma.channelMember.findMany({
        where: { userId: user.id, channel: { companyId: company.id } },
        include: { channel: true },
        orderBy: [{ channel: { kind: 'asc' } }, { channel: { slug: 'asc' } }],
      });

      return reply.send({
        channels: memberships.map((m) => ({
          id: m.channel.id,
          slug: m.channel.slug,
          name: m.channel.name,
          kind: m.channel.kind,
          description: m.channel.description,
          isPrivate: m.channel.isPrivate,
          trackId: m.channel.trackId,
          lastReadAt: m.lastReadAt,
          role: m.role,
        })),
      });
    },
  );

  // POST /channels — admin: create channel
  app.post<{
    Params: { slug: string };
    Body: {
      slug: string;
      name: string;
      kind: string;
      description?: string;
      isPrivate?: boolean;
      trackId?: string;
    };
  }>(
    '/:slug/channels',
    { onRequest: [app.authenticate, app.adminOnly] },
    async (request, reply) => {
      const company = await getCompanyBySlug(request.params.slug);
      if (!company) return reply.code(404).send({ error: 'company_not_found' });

      const schema = z.object({
        slug: z.string().min(1).max(64).regex(/^[a-z0-9-]+$/),
        name: z.string().min(1).max(120),
        kind: z.enum(['general', 'tickets', 'incidents', 'pr', 'security', 'random', 'welcome', 'track']),
        description: z.string().max(500).optional(),
        isPrivate: z.boolean().optional(),
        trackId: z.string().optional(),
      });
      const parsed = schema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'invalid_body', details: parsed.error.flatten() });
      }

      const ch = await prisma.channel.create({
        data: {
          companyId: company.id,
          slug: parsed.data.slug,
          name: parsed.data.name,
          kind: parsed.data.kind as any,
          description: parsed.data.description,
          isPrivate: parsed.data.isPrivate ?? false,
          trackId: parsed.data.trackId,
        },
      });
      return reply.send({ channel: ch });
    },
  );

  // GET /channels/:channelId/messages
  app.get<{ Params: { slug: string; channelId: string } }>(
    '/:slug/channels/:channelId/messages',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      const user = await getInternalUser(request);
      if (!user) return reply.code(401).send({ error: 'User not provisioned' });

      const company = await getCompanyBySlug(request.params.slug);
      if (!company) return reply.code(404).send({ error: 'company_not_found' });

      const channel = await prisma.channel.findUnique({
        where: { id: request.params.channelId },
      });
      if (!channel || channel.companyId !== company.id) {
        return reply.code(404).send({ error: 'channel_not_found' });
      }
      // Security gate: membership required (private AND public)
      const isMember = await assertMember(user.id, channel.id);
      if (!isMember) return reply.code(403).send({ error: 'forbidden' });

      const messages = await prisma.channelMessage.findMany({
        where: { channelId: channel.id },
        orderBy: { createdAt: 'asc' },
        take: 200,
        include: {
          authorUser: { select: { id: true, name: true } },
          authorPersona: { select: { id: true, name: true, kind: true } },
        },
      });
      return reply.send({ messages });
    },
  );

  // POST /channels/:channelId/messages
  app.post<{
    Params: { slug: string; channelId: string };
    Body: { body: string; kind?: string; parentMessageId?: string };
  }>(
    '/:slug/channels/:channelId/messages',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      const user = await getInternalUser(request);
      if (!user) return reply.code(401).send({ error: 'User not provisioned' });

      const company = await getCompanyBySlug(request.params.slug);
      if (!company) return reply.code(404).send({ error: 'company_not_found' });

      const channel = await prisma.channel.findUnique({
        where: { id: request.params.channelId },
      });
      if (!channel || channel.companyId !== company.id) {
        return reply.code(404).send({ error: 'channel_not_found' });
      }
      const isMember = await assertMember(user.id, channel.id);
      if (!isMember) return reply.code(403).send({ error: 'forbidden' });

      // SECURITY: authorPersonaId is server-controlled. Reject if client supplied.
      // The scenario-scheduler (W5.1C) sets this via a separate auth'd path.
      const bodyLimit = 8000;
      const schema = z.object({
        body: z.string().min(1).max(bodyLimit),
        kind: z.enum(['chat', 'system', 'teaching', 'scenario', 'ticket', 'review', 'announcement']).optional(),
        parentMessageId: z.string().optional(),
      });
      const parsed = schema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'invalid_body', details: parsed.error.flatten() });
      }

      const msg = await prisma.channelMessage.create({
        data: {
          channelId: channel.id,
          authorUserId: user.id,
          body: parsed.data.body,
          kind: (parsed.data.kind ?? 'chat') as any,
          parentMessageId: parsed.data.parentMessageId,
        },
      });

      await prisma.channelMember.update({
        where: { channelId_userId: { channelId: channel.id, userId: user.id } },
        data: { lastReadAt: new Date() },
      });

      return reply.send({ message: msg });
    },
  );

  // POST /channels/:channelId/members — admin: add user
  app.post<{
    Params: { slug: string; channelId: string };
    Body: { userId: string; role?: 'member' | 'admin' };
  }>(
    '/:slug/channels/:channelId/members',
    { onRequest: [app.authenticate, app.adminOnly] },
    async (request, reply) => {
      const schema = z.object({
        userId: z.string(),
        role: z.enum(['member', 'admin']).optional(),
      });
      const parsed = schema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'invalid_body' });
      }
      const member = await prisma.channelMember.upsert({
        where: {
          channelId_userId: {
            channelId: request.params.channelId,
            userId: parsed.data.userId,
          },
        },
        create: {
          channelId: request.params.channelId,
          userId: parsed.data.userId,
          role: (parsed.data.role ?? 'member') as any,
        },
        update: {},
      });
      return reply.send({ member });
    },
  );
};

export default channelRoutes;
