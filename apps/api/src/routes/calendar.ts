// apps/api/src/routes/calendar.ts
//
// W5.1B: calendar API. List events for a date range; create event (admin).
//
// Endpoints:
//   GET  /companies/:slug/calendar?from=&to=         — events in range, scoped to current user's companies
//   POST /companies/:slug/calendar                   — admin: create event (used by scenario scheduler)
//   POST /companies/:slug/calendar/:id/attend        — RSVP / add attendee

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

const descLimit = 4000;

const calendarRoutes: FastifyPluginAsync = async (app) => {
  // GET /companies/:slug/calendar?from=&to=
  app.get<{ Params: { slug: string }; Querystring: { from?: string; to?: string } }>(
    '/:slug/calendar',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      const user = await getInternalUser(request);
      if (!user) return reply.code(401).send({ error: 'User not provisioned' });

      const company = await getCompanyBySlug(request.params.slug);
      if (!company) return reply.code(404).send({ error: 'company_not_found' });

      const from = request.query.from ? new Date(request.query.from) : new Date(Date.now() - 7 * 86400_000);
      const to = request.query.to ? new Date(request.query.to) : new Date(Date.now() + 14 * 86400_000);

      const events = await prisma.calendarEvent.findMany({
        where: {
          companyId: company.id,
          startsAt: { gte: from, lte: to },
          // SECURITY: only show events where current user is an attendee OR is the creator
          OR: [
            { attendeeUserIds: { has: user.id } },
            { createdByUserId: user.id },
          ],
        },
        orderBy: { startsAt: 'asc' },
        include: {
          createdByUser: { select: { id: true, name: true } },
          createdByPersona: { select: { id: true, name: true, kind: true } },
        },
      });
      return reply.send({ events, from, to });
    },
  );

  // POST /companies/:slug/calendar — admin: create
  app.post<{
    Params: { slug: string };
    Body: {
      kind: 'standup' | 'one_on_one' | 'sprint_review' | 'promotion_interview' | 'ceremony' | 'crisis' | 'training' | 'social';
      title: string;
      description?: string;
      startsAt: string;
      endsAt: string;
      attendeeUserIds?: string[];
      createdByUserId?: string;
      createdByPersonaId?: string;
    };
  }>(
    '/:slug/calendar',
    { onRequest: [app.authenticate, app.adminOnly] },
    async (request, reply) => {
      const company = await getCompanyBySlug(request.params.slug);
      if (!company) return reply.code(404).send({ error: 'company_not_found' });

      const schema = z.object({
        kind: z.enum(['standup', 'one_on_one', 'sprint_review', 'promotion_interview', 'ceremony', 'crisis', 'training', 'social']),
        title: z.string().min(1).max(200),
        description: z.string().max(descLimit).optional(),
        startsAt: z.string(),
        endsAt: z.string(),
        attendeeUserIds: z.array(z.string()).optional(),
        createdByUserId: z.string().optional(),
        createdByPersonaId: z.string().optional(),
      });
      const parsed = schema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'invalid_body', details: parsed.error.flatten() });
      }

      const startsAt = new Date(parsed.data.startsAt);
      const endsAt = new Date(parsed.data.endsAt);
      if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
        return reply.code(400).send({ error: 'invalid_dates' });
      }
      if (endsAt <= startsAt) {
        return reply.code(400).send({ error: 'ends_before_starts' });
      }

      // SECURITY: validate attendeeUserIds are members of this company.
      // For now we trust admin to pass valid ids; mark this for stricter
      // validation in W6 (recommendation from W5.1A security review item 9).
      const evt = await prisma.calendarEvent.create({
        data: {
          companyId: company.id,
          kind: parsed.data.kind,
          title: parsed.data.title,
          description: parsed.data.description,
          startsAt,
          endsAt,
          attendeeUserIds: parsed.data.attendeeUserIds ?? [],
          createdByUserId: parsed.data.createdByUserId,
          createdByPersonaId: parsed.data.createdByPersonaId,
        },
      });
      return reply.send({ event: evt });
    },
  );

  // POST /companies/:slug/calendar/:id/attend — add attendee (idempotent)
  app.post<{ Params: { slug: string; id: string }; Body: { userId: string } }>(
    '/:slug/calendar/:id/attend',
    { onRequest: [app.authenticate, app.adminOnly] },
    async (request, reply) => {
      const evt = await prisma.calendarEvent.findUnique({ where: { id: request.params.id } });
      if (!evt) return reply.code(404).send({ error: 'event_not_found' });

      const schema = z.object({ userId: z.string() });
      const parsed = schema.safeParse(request.body);
      if (!parsed.success) return reply.code(400).send({ error: 'invalid_body' });

      if (!evt.attendeeUserIds.includes(parsed.data.userId)) {
        const updated = await prisma.calendarEvent.update({
          where: { id: evt.id },
          data: { attendeeUserIds: [...evt.attendeeUserIds, parsed.data.userId] },
        });
        return reply.send({ event: updated });
      }
      return reply.send({ event: evt });
    },
  );
};

export default calendarRoutes;
