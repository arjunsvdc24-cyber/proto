// apps/api/src/routes/performance-review.ts
//
// GET /performance-review — Phase 3C.
//
// Returns a structured performance review for the current user's active
// assignment, aggregating:
//   - Sprint progress (total / done / in-review / open)
//   - Average tech-lead review score across submissions this assignment
//   - XP from XPLedger
//   - Standup cadence (count of standup threads in the active sprint)
//   - Recent standup message count
//   - Persona-generated summary paragraph (best-effort; falls back to
//     a templated one if persona-runtime is down)
//
// The web renders this as a Markdown-ish terminal card; the user can
// copy or download it.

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

interface ReviewResponse {
  generatedAt: string;
  user: { name: string; company: string; track: string; level: string };
  sprint: { ordinal: number; id: string } | null;
  metrics: {
    tasksTotal: number;
    tasksDone: number;
    tasksInReview: number;
    tasksOpen: number;
    avgReviewScore: number | null;
    totalXp: number;
    standupCount: number;
    submissionCount: number;
    approvedCount: number;
  };
  standupHighlights: string[];
  managerSummary: string;
}

const performanceReviewRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      try {
        const user = await getInternalUser(request);
        if (!user) return reply.code(401).send({ error: 'User not provisioned' });

        // Active assignment.
        const assignment = await prisma.roleAssignment.findFirst({
          where: { userId: user.id, status: 'active' },
          include: {
            track: { include: { company: true } },
            level: true,
          },
        });
        if (!assignment) {
          return reply.code(404).send({ error: 'no_active_assignment' });
        }
        const userRow = await prisma.user.findUnique({
          where: { id: user.id },
          select: { name: true },
        });

        // Active sprint.
        const sprint = await prisma.sprint.findFirst({
          where: { assignmentId: assignment.id, status: 'active' },
          orderBy: { createdAt: 'desc' },
        });

        // Tasks across the assignment (not just the active sprint) so
        // the review is cumulative. SprintTask ↔ Submission is the chain;
        // tasks are linked to an assignment via sprint.assignmentId.
        const tasks = await prisma.sprintTask.findMany({
          where: { sprint: { assignmentId: assignment.id } },
          select: {
            id: true,
            status: true,
            submissions: {
              where: { userId: user.id },
              select: { review: { select: { score: true, verdict: true } } },
            },
          },
        });

        const tasksTotal = tasks.length;
        const tasksDone = tasks.filter((t) => t.status === 'done').length;
        const tasksInReview = tasks.filter((t) => t.status === 'in_review').length;
        const tasksOpen = tasks.filter(
          (t) => t.status === 'todo' || t.status === 'in_progress' || t.status === 'blocked',
        ).length;

        const scores: number[] = [];
        let submissionCount = 0;
        let approvedCount = 0;
        for (const t of tasks) {
          for (const s of t.submissions) {
            submissionCount++;
            if (s.review) {
              scores.push(s.review.score);
              if (s.review.verdict === 'Approved') approvedCount++;
            }
          }
        }
        const avgReviewScore =
          scores.length > 0
            ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
            : null;

        // XP from XPLedger.
        const xpRows = await prisma.xPLedger.findMany({
          where: { userId: user.id, refType: { in: ['task_complete', 'mentor_review', 'shadow_week_memo', 'seeded_wrong'] } },
          select: { delta: true },
        });
        const totalXp = xpRows.reduce((a, r) => a + r.delta, 0);

        // Standups in active sprint.
        const standupThreads = sprint
          ? await prisma.thread.findMany({
              where: {
                userId: user.id,
                sprintId: sprint.id,
                context: { path: ['kind'], equals: 'standup' },
              },
              include: {
                messages: { orderBy: { createdAt: 'asc' }, take: 1 },
              },
              orderBy: { createdAt: 'asc' },
            })
          : [];
        const standupHighlights = standupThreads
          .map((t) => t.messages[0]?.content ?? '')
          .filter(Boolean)
          .slice(-3);

        // Best-effort manager summary via persona-runtime.
        let managerSummary = `Sprint ${sprint?.ordinal ?? '?'} is at ${tasksDone}/${tasksTotal} done. ${approvedCount} of ${submissionCount} submissions approved${
          avgReviewScore ? `, average review score ${avgReviewScore}/5` : ''
        }. ${totalXp} XP earned so far.`;
        if (sprint) {
          const manager = await prisma.persona.findFirst({
            where: { companyId: assignment.track.companyId, kind: 'manager' },
          });
          if (manager) {
            try {
              const r = await persona.sendMessage(manager.id, {
                userId: user.id,
                personaId: manager.id,
                text: `Write a 2-sentence performance note for the active sprint: ${tasksDone}/${tasksTotal} done, ${approvedCount}/${submissionCount} approved, avg score ${avgReviewScore ?? 'n/a'}/5, ${totalXp} XP, ${standupThreads.length} standups.`,
                threadId: undefined,
                perCallContext: { kind: 'performance_summary' },
              });
              if (r.content) managerSummary = r.content;
            } catch {
              // fall back to templated summary
            }
          }
        }

        const body: ReviewResponse = {
          generatedAt: new Date().toISOString(),
          user: {
            name: userRow?.name ?? 'Intern',
            company: assignment.track.company.name,
            track: assignment.track.name,
            level: assignment.level.name,
          },
          sprint: sprint ? { ordinal: sprint.ordinal, id: sprint.id } : null,
          metrics: {
            tasksTotal,
            tasksDone,
            tasksInReview,
            tasksOpen,
            avgReviewScore,
            totalXp,
            standupCount: standupThreads.length,
            submissionCount,
            approvedCount,
          },
          standupHighlights,
          managerSummary,
        };
        return reply.send(body);
      } catch (err) {
        request.log.error({ err }, 'GET /performance-review failed');
        return reply.code(500).send({ error: 'Failed to build performance review' });
      }
    },
  );
};

export default performanceReviewRoutes;