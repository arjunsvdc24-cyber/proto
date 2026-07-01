// apps/api/src/routes/shadow-week.ts
// Sprint 0 — observation memo submission.
//
// The student writes a 3-5 sentence memo about what they noticed during
// shadow week. We persist it as the first outbound Message in a dedicated
// Thread bound to the user's manager persona + their active assignment, so
// the manager can reply via the Co-Pilot flow.
//
// We avoid a new migration: the existing `Thread` model already has
// `sprintId?` and a JSON `context` field, so we tag the thread with
// `{ kind: 'shadow_week', assignmentId }` and let the Co-Pilot endpoint
// route to it the same way it routes to any other thread.
//
// XP is awarded via XPLedger using the existing `mentor_review` reason —
// the `refType: 'shadow_week_memo'` field disambiguates it on the
// portfolio / manager dashboard.

import { prisma } from 'db';
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';

const MIN_MEMO_CHARS = 100;

interface SubmitBody {
  memo: string;
  managerPersonaId?: string;
}

const shadowWeekRoutes: FastifyPluginAsync = async (app) => {
  /**
   * POST /shadow-week/submit
   * Body: { memo: string, managerPersonaId?: string }
   * Returns: { ok: true, threadId, messageId, xpAwarded }
   */
  app.post(
    '/submit',
    { preHandler: app.authenticate },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const u = request.authUser!;
      const body = request.body as SubmitBody;
      const memo = (body?.memo ?? '').trim();

      if (memo.length < MIN_MEMO_CHARS) {
        return reply.code(400).send({
          error: 'memo_too_short',
          message: `Observation memo must be at least ${MIN_MEMO_CHARS} characters.`,
        });
      }

      const user = await prisma.user.findUnique({
        where: { keycloakSub: u.keycloakSub },
        include: {
          roleAssignments: {
            where: { status: 'active' },
            take: 1,
            include: { track: { include: { company: true } } },
          },
        },
      });

      if (!user || user.roleAssignments.length === 0) {
        return reply
          .code(404)
          .send({ error: 'no_active_assignment', message: 'No active role assignment.' });
      }
      const assignment = user.roleAssignments[0]!;
      const companySlug = assignment.track.company.slug;

      // Find the manager persona for this company. If the caller didn't
      // pass one explicitly, we look it up by kind + companyId.
      let managerPersonaId = body.managerPersonaId;
      if (!managerPersonaId) {
        const company = assignment.track.company;
        const manager = await prisma.persona.findFirst({
          where: {
            companyId: company.id,
            kind: 'manager',
          },
        });
        if (!manager) {
          return reply.code(500).send({
            error: 'no_manager_persona',
            message: `No manager persona seeded for ${companySlug}.`,
          });
        }
        managerPersonaId = manager.id;
      }

      // Idempotent: find or create a "shadow week" thread for this user.
      let thread = await prisma.thread.findFirst({
        where: {
          userId: user.id,
          personaId: managerPersonaId,
          context: { path: ['kind'], equals: 'shadow_week' },
        },
      });
      if (!thread) {
        thread = await prisma.thread.create({
          data: {
            userId: user.id,
            personaId: managerPersonaId,
            context: {
              kind: 'shadow_week',
              assignmentId: assignment.id,
              companySlug,
            },
          },
        });
      }

      // Persist the memo as the first user message in the thread.
      const message = await prisma.message.create({
        data: {
          threadId: thread.id,
          userId: user.id,
          personaId: managerPersonaId,
          role: 'user',
          content: memo,
        },
      });
      await prisma.thread.update({
        where: { id: thread.id },
        data: { lastMessageAt: new Date() },
      });

      // Award 25 XP via the existing ledger. We reuse the `mentor_review`
      // enum (no migration needed) and disambiguate via `refType`. The
      // portfolio surfaces this as a "shadow week" credit.
      let xpAwarded = 0;
      try {
        await prisma.xPLedger.create({
          data: {
            userId: user.id,
            delta: 25,
            reason: 'mentor_review',
            refType: 'shadow_week_memo',
            refId: message.id,
          },
        });
        xpAwarded = 25;
      } catch (err) {
        request.log.warn({ err }, 'xp award failed for shadow week memo');
      }

      return reply.send({
        ok: true,
        threadId: thread.id,
        messageId: message.id,
        xpAwarded,
        nextStep: 'Open Sprint 1 and pick your first ticket.',
      });
    },
  );

  /**
   * GET /shadow-week/status
   * Returns whether the user has completed shadow week on their current
   * active assignment. The dashboard uses this to decide whether to
   * surface the "you haven't done shadow week yet" banner.
   */
  app.get(
    '/status',
    { preHandler: app.authenticate },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const u = request.authUser!;
      const user = await prisma.user.findUnique({
        where: { keycloakSub: u.keycloakSub },
        include: {
          roleAssignments: {
            where: { status: 'active' },
            take: 1,
            include: { track: { include: { company: true } } },
          },
        },
      });
      if (!user || user.roleAssignments.length === 0) {
        return reply.send({ completed: false, hasActiveAssignment: false });
      }

      const assignment = user.roleAssignments[0]!;
      const company = assignment.track.company;
      const manager = await prisma.persona.findFirst({
        where: { companyId: company.id, kind: 'manager' },
      });
      if (!manager) {
        return reply.send({ completed: false, hasActiveAssignment: true });
      }

      const thread = await prisma.thread.findFirst({
        where: {
          userId: user.id,
          personaId: manager.id,
          context: { path: ['kind'], equals: 'shadow_week' },
        },
        include: { messages: { orderBy: { createdAt: 'asc' }, take: 1 } },
      });
      const first = thread?.messages[0];
      return reply.send({
        completed: !!first,
        hasActiveAssignment: true,
        completedAt: first?.createdAt ?? null,
        memoPreview: first ? first.content.slice(0, 200) : null,
        managerPersonaId: manager.id,
      });
    },
  );
};

export default shadowWeekRoutes;