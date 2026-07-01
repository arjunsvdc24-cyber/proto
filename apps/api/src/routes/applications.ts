// apps/api/src/routes/applications.ts
// Apply, recruiter interview, onboard (W2-W3)
//
// Lifecycle:
//   GET    /api/applications                       — list the student's applications
//   POST   /api/applications                       — apply to a role
//   GET    /api/applications/:id                   — read one (with interview state)
//   POST   /api/applications/:id/interview/turn    — recruiter turn
//   POST   /api/applications/:id/onboard           — Day 1: convert to RoleAssignment + Sprint 1
//
// The recruiter interview is a stateful 5-turn chat. State lives in
// RecruiterInterview.transcript (JSON). The persona is the company's
// 'recruiter' kind persona (Anika for Nexara).

import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma } from 'db';
import { persona } from '../services/persona-client.js';
import { getUserIdFromAuth } from '../services/auth-helpers.js';

const ApplyBody = z.object({
  trackId: z.string().min(1),
  levelId: z.string().min(1),
});

const InterviewBody = z.object({
  studentReply: z.string().min(1).max(2_000).optional(),
});

const applicationsRoutes: FastifyPluginAsync = async (app) => {
  // List my applications
  app.get('/', { onRequest: [app.authenticate] }, async (request) => {
    const userId = await getUserIdFromAuth(request);
    const apps = await prisma.application.findMany({
      where: { userId },
      include: {
        track: { include: { company: true } },
        level: true,
        recruiterInterview: { select: { score: true, decision: true } },
        roleAssignment: { select: { id: true, status: true, startDate: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return { applications: apps };
  });

  // Apply to a role
  app.post('/', { onRequest: [app.authenticate] }, async (request, reply) => {
    const userId = await getUserIdFromAuth(request);
    const parsed = ApplyBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_body', detail: parsed.error.format() });
    }
    const { trackId, levelId } = parsed.data;

    // Ensure the track and level exist.
    const track = await prisma.roleTrack.findUnique({
      where: { id: trackId },
      include: { company: true, seniorityLevels: { where: { id: levelId } } },
    });
    if (!track) return reply.code(404).send({ error: 'track_not_found' });
    if (track.seniorityLevels.length === 0) {
      return reply.code(404).send({ error: 'level_not_in_track' });
    }

    // Idempotency: don't create a duplicate application for the same user+track+level.
    const existing = await prisma.application.findFirst({
      where: { userId, trackId, levelId, status: { not: 'rejected' } },
    });
    if (existing) return reply.send({ application: existing, duplicate: true });

    const application = await prisma.application.create({
      data: { userId, trackId, levelId, status: 'applied' },
    });
    return reply.send({ application, duplicate: false });
  });

  // Read one application with full interview state.
  app.get<{ Params: { id: string } }>('/:id', { onRequest: [app.authenticate] }, async (request, reply) => {
    const userId = await getUserIdFromAuth(request);
    const { id } = request.params;
    const application = await prisma.application.findUnique({
      where: { id },
      include: {
        track: { include: { company: true } },
        level: true,
        recruiterInterview: true,
        roleAssignment: true,
      },
    });
    if (!application) return reply.code(404).send({ error: 'not_found' });
    if (application.userId !== userId) return reply.code(403).send({ error: 'not_yours' });
    return { application };
  });

  // Recruiter interview turn.
  app.post<{ Params: { id: string } }>(
    '/:id/interview/turn',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      const userId = await getUserIdFromAuth(request);
      const { id } = request.params;
      const parsed = InterviewBody.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'invalid_body', detail: parsed.error.format() });
      }
      const { studentReply } = parsed.data;

      const application = await prisma.application.findUnique({
        where: { id },
        include: { track: { include: { company: true } } },
      });
      if (!application) return reply.code(404).send({ error: 'not_found' });
      if (application.userId !== userId) return reply.code(403).send({ error: 'not_yours' });
      if (application.status !== 'applied' && application.status !== 'interviewing') {
        return reply.code(400).send({ error: 'application_not_open', status: application.status });
      }

      // Find the recruiter persona for this company.
      // NOTE: content personas are seeded with `kind: interviewer` (see
      // content/personas/*/interviewer-*.md). The schema also accepts
      // `recruiter`, so we look for either.
      const recruiter = await prisma.persona.findFirst({
        where: {
          companyId: application.track.companyId,
          kind: { in: ['recruiter', 'interviewer'] },
        },
      });
      if (!recruiter) return reply.code(500).send({ error: 'no_recruiter_for_company' });

      try {
        const result = await persona.interviewTurn(recruiter.id, {
          userId,
          applicationId: application.id,
          studentReply,
        });
        return reply.send(result);
      } catch (err) {
        request.log.error({ err }, 'persona interview turn failed');
        return reply.code(502).send({ error: 'interview_failed', detail: (err as Error).message });
      }
    }
  );

  // Day 1: convert an application into a RoleAssignment + Sprint 1.
  // Idempotent — calling twice returns the existing assignment.
  app.post<{ Params: { id: string } }>(
    '/:id/onboard',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      const userId = await getUserIdFromAuth(request);
      const { id } = request.params;

      const application = await prisma.application.findUnique({
        where: { id },
        include: {
          track: { include: { company: { include: { personas: { where: { kind: 'manager' } } } } } },
          level: true,
        },
      });
      if (!application) return reply.code(404).send({ error: 'not_found' });
      if (application.userId !== userId) return reply.code(403).send({ error: 'not_yours' });
      if (application.status !== 'hired') {
        return reply.code(400).send({ error: 'not_hired', status: application.status });
      }

      // Idempotency: return existing assignment if present.
      const existingAssignment = await prisma.roleAssignment.findUnique({
        where: { applicationId: application.id },
        include: { sprints: { orderBy: { ordinal: 'asc' } } },
      });
      if (existingAssignment) {
        return reply.send({ assignment: existingAssignment, created: false });
      }

      const assignment = await prisma.roleAssignment.create({
        data: {
          userId,
          applicationId: application.id,
          trackId: application.trackId,
          levelId: application.levelId,
          status: 'active',
        },
      });

      // Create Sprint 1 (2 weeks by default).
      const sprint = await prisma.sprint.create({
        data: {
          assignmentId: assignment.id,
          ordinal: 1,
          endsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        },
      });

      // Pull the manager persona for the welcome message.
      const manager = application.track.company.personas[0];
      let welcome: { messageId: string; content: string } | null = null;
      if (manager) {
        try {
          const r = await persona.sendMessage(manager.id, {
            userId,
            personaId: manager.id,
            text: `Day 1 onboarding: greet me as a new ${application.level.name} ${application.track.name} joining ${application.track.company.name}. Tell me what I'm working on first, and what you expect in the first sprint.`,
          });
          welcome = { messageId: r.messageId, content: r.content };
        } catch (err) {
          request.log.warn({ err }, 'manager welcome message failed');
        }
      }

      // W5.1E: per-user onboarding — seed channels + fire user.onboarded scenario.
      try {
        const { onboardUser } = await import('../services/user-onboarding.js');
        await onboardUser({
          userId,
          companySlug: application.track.company.slug,
          trackSlug: application.track.slug,
          levelName: application.level.name,
        });
      } catch (onboardErr) {
        request.log.warn({ err: onboardErr }, 'W5.1E user onboarding failed (non-blocking)');
      }

      return reply.send({
        assignment: { ...assignment, sprints: [sprint] },
        welcome,
        created: true,
      });
    }
  );
};

export default applicationsRoutes;
