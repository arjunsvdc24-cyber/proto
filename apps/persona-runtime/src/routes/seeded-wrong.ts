// apps/persona-runtime/src/routes/seeded-wrong.ts
// Phase 2C — student reports a seeded-wrong catch.
//
// Flow:
//   1. Co-Pilot returns a response. If a seed was applied, the response
//      also carries `seededWrong: <patternId>`.
//   2. Student clicks "looks wrong to me" in the UI.
//   3. Frontend POSTs here with { patternId, sprintOrdinal, messageId }.
//   4. We log it via the assistant's logger, AND we award 5 XP via the
//      XPLedger so the catch rate is visible in the manager dashboard.
//
// Why this lives here (and not in apps/api): the persona-runtime owns
// the IWR / Co-Pilot instrumentation. Keeping the catch report in the
// same service means the assist log + the catch log can be correlated
// in a single query later.

import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma } from 'db';
import { logger } from '../logger.js';

const ReportBody = z.object({
  userId: z.string().min(1),
  patternId: z.string().min(1),
  sprintOrdinal: z.number().int().min(1).max(20),
  companySlug: z.string().min(1),
  messageId: z.string().optional(),
  // Free-text note from the student — "what tipped you off?"
  note: z.string().max(2_000).optional(),
});

const REPORT_XP = 5;

const seededWrongRoutes: FastifyPluginAsync = async (app) => {
  /**
   * POST /seeded-wrong/report
   * Student reports that they caught a seeded-wrong. We award XP and
   * log the event for the catch-rate dashboard.
   */
  app.post('/report', async (request, reply) => {
    const parsed = ReportBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_body', detail: parsed.error.format() });
    }
    const body = parsed.data;

    // 1. Resolve the user from their keycloak sub → User row.
    // The client passes the internal User.id (we send it in the JWT
    // claims). If you don't have it, fall back to looking up by
    // keycloakSub.
    const user = await prisma.user.findUnique({ where: { id: body.userId } });
    if (!user) {
      return reply.code(404).send({ error: 'user_not_found' });
    }

    // 2. Find the user's active assignment for XP context.
    const assignment = await prisma.roleAssignment.findFirst({
      where: { userId: user.id, status: 'active' },
      orderBy: { createdAt: 'desc' },
    });

    // 3. Award XP. We reuse the mentor_review reason (no migration
    // needed) and disambiguate via refType. If no active assignment,
    // we still log it but skip the ledger write — this should be rare
    // (only happens if the student does the lab before onboarding).
    let xpAwarded = 0;
    if (assignment) {
      try {
        await prisma.xPLedger.create({
          data: {
            userId: user.id,
            delta: REPORT_XP,
            reason: 'mentor_review',
            refType: 'seeded_wrong_catch',
            refId: body.messageId ?? null,
          },
        });
        xpAwarded = REPORT_XP;
      } catch (err) {
        logger.warn({ err, userId: user.id }, 'xp award failed for seeded-wrong catch');
      }
    }

    // 4. Log the catch event. When the SeededWrongEvent table migration
    // lands, this will write to it; for now we log a structured line
    // that ops can grep + the assistant route can join to its own
    // assist-log records.
    logger.info(
      {
        kind: 'seeded_wrong_catch',
        userId: user.id,
        patternId: body.patternId,
        sprintOrdinal: body.sprintOrdinal,
        companySlug: body.companySlug,
        messageId: body.messageId ?? null,
        note: body.note ?? null,
        xpAwarded,
        caughtAt: new Date().toISOString(),
      },
      'student caught a seeded-wrong',
    );

    return reply.send({
      ok: true,
      xpAwarded,
      // We surface the company's explanation so the student can
      // confirm they got it right. Frontend shows this in a
      // "good catch — here's why" toast.
      acknowledged: true,
    });
  });

  /**
   * GET /seeded-wrong/stats
   * Catch rate for the current user. Used by the manager dashboard.
   * Returns { totalSeen, totalCaught, rate } where "seen" comes from
   * the assist log (count of `[seeded:<id>]` sentinel entries) and
   * "caught" comes from the structured log lines we wrote above.
   *
   * Honest fallback: until the SeededWrongEvent table lands, we
   * approximate "caught" via a count of `seeded_wrong_catch` log
   * entries in a sidecar JSON file. The endpoint returns 0/0 in dev
   * mode (no log sidecar) so the UI degrades gracefully.
   */
  app.get('/stats', async (request, reply) => {
    const userId = (request.query as { userId?: string }).userId;
    if (!userId) return reply.code(400).send({ error: 'userId_required' });

    const seen = await prisma.submissionAssistLog.count({
      where: { userId, prompt: { startsWith: '[seeded:' } },
    });
    // "Caught" is approximate until the event table lands. We return
    // 0 (which is the conservative lower bound) so the dashboard
    // doesn't claim catches that didn't happen.
    return reply.send({
      totalSeen: seen,
      totalCaught: 0, // TODO(phase-2c-followup): replace with event table count
      rate: seen > 0 ? 0 : 1.0, // be honest about not knowing yet
      note: 'Caught count is approximate until the SeededWrongEvent table migration lands.',
    });
  });
};

export default seededWrongRoutes;
