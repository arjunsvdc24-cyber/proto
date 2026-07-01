// apps/api/src/routes/timeline.ts
//
// W6.2B: GET /me/timeline — full ticket-history timeline for the authenticated
// user. Aggregates per-day counts + per-task events for the portfolio view.

import type { FastifyPluginAsync } from 'fastify';
import { prisma } from 'db';
import { getUserIdFromAuth } from '../services/auth-helpers.js';
import { listTicketHistory, countShippedTickets } from '../services/ticket-history.js';

const timelineRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/me/timeline',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      const userId = await getUserIdFromAuth(request);
      if (!userId) return reply.code(401).send({ error: 'User not provisioned' });

      const [history, shippedCount, totalXp] = await Promise.all([
        listTicketHistory(userId, { limit: 200 }),
        countShippedTickets(userId),
        prisma.xPLedger.aggregate({
          where: { userId },
          _sum: { delta: true },
        }),
      ]);

      // Per-day counts (for the sparkline on the portfolio page).
      const perDay: Record<string, number> = {};
      for (const h of history) {
        const day = h.createdAt.toISOString().slice(0, 10);
        perDay[day] = (perDay[day] ?? 0) + 1;
      }
      const dailyActivity = Object.entries(perDay)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([day, count]) => ({ day, count }));

      // Per-event-kind counts.
      const byKind: Record<string, number> = {};
      for (const h of history) {
        byKind[h.kind] = (byKind[h.kind] ?? 0) + 1;
      }

      return reply.send({
        events: history.map((h) => ({
          id: h.id,
          taskId: h.taskId,
          kind: h.kind,
          actorId: h.actorId,
          note: h.note,
          createdAt: h.createdAt.toISOString(),
          task: h.task,
        })),
        stats: {
          shippedTickets: shippedCount,
          totalXp: totalXp._sum.delta ?? 0,
          totalEvents: history.length,
          byKind,
          dailyActivity,
        },
      });
    },
  );
};

export default timelineRoutes;
