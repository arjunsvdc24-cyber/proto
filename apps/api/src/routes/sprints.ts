// apps/api/src/routes/sprints.ts
// Sprint lifecycle, tasks, ceremonies, retro, and promotion interview (W4-W5)
//
// Routes:
//   GET  /api/sprints/active                      — current active sprint + performance metrics
//   GET  /api/sprints/:id                         — full sprint detail with submission state
//   POST /api/sprints/:id/tasks                   — paginated task listing with submission status
//   POST /api/sprints/:id/ceremonies/:name        — trigger a ceremony action
//   POST /api/sprints/:id/retro                   — submit retro feedback
//   POST /api/sprints/check-promotion-eligibility — promotion eligibility check
//   POST /api/promotion-interviews/:id/start      — start a promotion interview
//   POST /api/promotion-interviews/:id/turn       — answer a question
//   POST /api/promotion-interviews/:id/finalize   — finalize with pass/fail
//
// Auth: every endpoint requires `preHandler: app.authenticate`.
// User identity is resolved via `keycloakSub` → `User.id`.
// All business logic lives in Prisma queries; no raw SQL.

import type { FastifyPluginAsync } from 'fastify';
import { prisma } from 'db';
import { persona } from '../services/persona-client.js';

// ============================================================
// Configuration
// ============================================================

const PERSONA_RUNTIME_URL =
  process.env.PERSONA_RUNTIME_URL ?? 'http://localhost:3001';

/** Ceremony names accepted by the trigger endpoint (case-insensitive match). */
const CEREMONY_NAMES = [
  'Sprint Planning',
  'Daily Standup',
  'Mid-Sprint Review',
  'Sprint Review',
  'Retrospective',
] as const;

/** Minimum on-time delivery rate (%) to qualify for promotion. */
const PROMOTION_MIN_OTD_RATE = 70;

/** Minimum completed sprints to qualify for promotion. */
const PROMOTION_MIN_SPRINTS = 3;

/** Number of interview turns before scoring. */
const INTERVIEW_TURNS = 3;

/** Passing score (out of 100) for promotion interview. */
const INTERVIEW_PASS_THRESHOLD = 70;

/** XP awarded on promotion. */
const PROMOTION_XP_BONUS = 200;

// ============================================================
// Inline helpers
// ============================================================

/** Resolve internal User from the authenticated Keycloak subject. */
async function getInternalUser(request: {
  authUser?: { keycloakSub: string };
}): Promise<{ id: string; role: string } | null> {
  if (!request.authUser) return null;
  const sub = request.authUser.keycloakSub;
  const user = await prisma.user.findUnique({
    where: { keycloakSub: sub },
    select: { id: true, role: true },
  });
  return user;
}

/** Fetch the active RoleAssignment for a user (status = active). */
async function findActiveAssignment(
  userId: string,
): Promise<{ id: string; trackId: string; levelId: string } | null> {
  const a = await prisma.roleAssignment.findFirst({
    where: { userId, status: 'active' },
    select: { id: true, trackId: true, levelId: true },
  });
  return a;
}

/** Find the most recent active sprint for an assignment. */
async function findActiveSprint(assignmentId: string) {
  return prisma.sprint.findFirst({
    where: { assignmentId, status: 'active' },
    orderBy: { startedAt: 'desc' },
  });
}

/** Compute sprint progress: % of tasks with status = done. */
function computeProgress(tasks: { status: string }[]): number {
  if (tasks.length === 0) return 0;
  const done = tasks.filter((t) => t.status === 'done').length;
  return Math.round((done / tasks.length) * 100);
}

/** Day-of-sprint (1-indexed) based on a 14-day default cadence. */
function sprintDay(sprint: { startedAt: Date | string | null }): number {
  if (!sprint.startedAt) return 1;
  const start = new Date(sprint.startedAt).getTime();
  const now = Date.now();
  if (Number.isNaN(start)) return 1;
  const diffDays = Math.floor((now - start) / (1000 * 60 * 60 * 24));
  return Math.min(14, Math.max(1, diffDays + 1));
}

/**
 * Compute performance-metric snapshot from the user's last N submissions
 * (those that have a review attached).
 */
async function computePerformanceMetrics(
  userId: string,
  sprintId: string,
): Promise<{
  onTimeDeliveryRate: number | null;
  firstPassApprovalRate: number | null;
  reviewScoreAvg: number | null;
  totalSubmissions: number;
}> {
  // Gather all reviewed submissions for tasks that belong to THIS sprint
  // (plus previous completed sprints for the same user — we want all history).
  const sprint = await prisma.sprint.findUnique({
    where: { id: sprintId },
    select: { assignmentId: true },
  });
  if (!sprint) {
    return {
      onTimeDeliveryRate: null,
      firstPassApprovalRate: null,
      reviewScoreAvg: null,
      totalSubmissions: 0,
    };
  }

  const reviewedSubs = await prisma.submission.findMany({
    where: {
      userId,
      review: { isNot: null },
    },
    include: {
      task: {
        select: {
          sprintId: true,
          dueAt: true,
        },
      },
      review: {
        select: {
          score: true,
          verdict: true,
          createdAt: true,
        },
      },
    },
    orderBy: { submittedAt: 'desc' },
  });

  const total = reviewedSubs.length;
  if (total === 0) {
    return {
      onTimeDeliveryRate: null,
      firstPassApprovalRate: null,
      reviewScoreAvg: null,
      totalSubmissions: 0,
    };
  }

  // On-time delivery: submittedAt ≤ dueAt (task due date).
  let onTimeCount = 0;
  let firstPassCount = 0;
  let scoreSum = 0;
  let scoredCount = 0;

  for (const s of reviewedSubs) {
    if (s.task?.dueAt && s.submittedAt) {
      if (s.submittedAt <= s.task.dueAt) onTimeCount++;
    }
    if (s.review) {
      scoreSum += s.review.score;
      scoredCount++;
      if (s.review.verdict === 'Approved') firstPassCount++;
    }
  }

  return {
    onTimeDeliveryRate: Math.round((onTimeCount / total) * 100),
    firstPassApprovalRate: Math.round((firstPassCount / total) * 100),
    reviewScoreAvg: scoredCount > 0 ? Math.round((scoreSum / scoredCount) * 10) / 10 : null,
    totalSubmissions: total,
  };
}

// ============================================================
// Route plugin
// ============================================================

const sprintsRoutes: FastifyPluginAsync = async (app) => {
  // ==========================================================
  // GET /sprints/active
  // ==========================================================
  app.get(
    '/active',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      try {
        const user = await getInternalUser(request);
        if (!user) return reply.code(401).send({ error: 'User not provisioned' });

        const assignment = await findActiveAssignment(user.id);
        if (!assignment) {
          return reply.send({ sprint: null, message: 'No active assignment' });
        }

        const sprint = await findActiveSprint(assignment.id);
        if (!sprint) {
          return reply.send({ sprint: null, message: 'No active sprint' });
        }

        // Load related data in parallel.
        const [track, level, tasks, metrics] = await Promise.all([
          prisma.roleTrack.findUnique({
            where: { id: assignment.trackId },
            select: { id: true, name: true, companyId: true },
          }),
          prisma.seniorityLevel.findUnique({
            where: { id: assignment.levelId },
            select: { id: true, name: true, ordinal: true },
          }),
          prisma.sprintTask.findMany({
            where: { sprintId: sprint.id },
            select: { id: true, status: true, title: true, externalId: true },
          }),
          computePerformanceMetrics(user.id, sprint.id),
        ]);

        const company = track
          ? await prisma.company.findUnique({
              where: { id: track.companyId },
              select: { id: true, name: true, slug: true },
            })
          : null;

        return reply.send({
          sprint: {
            id: sprint.id,
            assignmentId: sprint.assignmentId,
            ordinal: sprint.ordinal,
            startedAt: sprint.startedAt,
            endsAt: sprint.endsAt,
            completedAt: sprint.completedAt,
            status: sprint.status,
            midSprintReviewAt: sprint.midSprintReviewAt,
            managerCheckIn: sprint.managerCheckIn,
            finalScore: sprint.finalScore,
            velocity: sprint.velocity,
          },
          track: track ? { id: track.id, name: track.name } : null,
          level: level ? { id: level.id, name: level.name, ordinal: level.ordinal } : null,
          company: company ? { id: company.id, name: company.name } : null,
          progress: computeProgress(tasks),
          tasks,
          metrics,
        });
      } catch (err) {
        request.log.error({ err }, 'GET /sprints/active failed');
        return reply.code(500).send({ error: 'Failed to load active sprint' });
      }
    },
  );

  // ==========================================================
  // POST /sprints/check-promotion-eligibility
  // (MUST be registered before /:id to avoid radix-tree shadowing in Fastify 4+.)
  // ==========================================================
  app.post(
    '/check-promotion-eligibility',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      try {
        const user = await getInternalUser(request);
        if (!user) return reply.code(401).send({ error: 'User not provisioned' });

        const assignment = await findActiveAssignment(user.id);
        if (!assignment) {
          return reply.send({
            eligible: false,
            blockers: ['No active role assignment found.'],
            sprintsCompleted: 0,
          });
        }

        // Count completed sprints.
        const completedSprints = await prisma.sprint.count({
          where: { assignmentId: assignment.id, status: 'completed' },
        });

        const blockers: string[] = [];

        if (completedSprints < PROMOTION_MIN_SPRINTS) {
          blockers.push(
            `${PROMOTION_MIN_SPRINTS} completed sprints required (${completedSprints} of ${PROMOTION_MIN_SPRINTS}).`,
          );
        }

        // On-time delivery rate across ALL completed sprints' tasks.
        let onTimeRate: number | null = null;
        if (completedSprints > 0) {
          const allDoneSprints = await prisma.sprint.findMany({
            where: { assignmentId: assignment.id, status: 'completed' },
            include: {
              tasks: {
                include: {
                  submissions: {
                    where: { userId: user.id },
                    orderBy: { submittedAt: 'asc' },
                  },
                },
              },
            },
          });

          let onTime = 0;
          let total = 0;
          for (const sp of allDoneSprints) {
            for (const task of sp.tasks) {
              if (task.submissions.length > 0) {
                total++;
                const sub = task.submissions[0];
                if (sub && task.dueAt && sub.submittedAt && sub.submittedAt <= task.dueAt) {
                  onTime++;
                }
              }
            }
          }

          onTimeRate = total > 0 ? Math.round((onTime / total) * 100) : 0;
          if (onTimeRate < PROMOTION_MIN_OTD_RATE) {
            blockers.push(
              `On-time delivery rate ${onTimeRate}% is below the required ${PROMOTION_MIN_OTD_RATE}%.`,
            );
          }
        }

        const totalXP = await prisma.xPLedger.aggregate({
          where: { userId: user.id },
          _sum: { delta: true },
        });

        const eligible = blockers.length === 0;

        // Find the next level (mandatory — promotion requires a higher level).
        const currentLevel = await prisma.seniorityLevel.findUnique({
          where: { id: assignment.levelId },
          select: { trackId: true, ordinal: true },
        });
        let nextLevelId: string | null = null;
        let nextLevelName: string | null = null;
        if (currentLevel) {
          const nextLevel = await prisma.seniorityLevel.findFirst({
            where: {
              trackId: currentLevel.trackId,
              ordinal: currentLevel.ordinal + 1,
            },
          });
          nextLevelId = nextLevel?.id ?? null;
          nextLevelName = nextLevel?.name ?? null;
        }

        if (!nextLevelId) {
          // No higher level exists for this track — already at the top.
          return reply.send({
            eligible: false,
            blockers: ['No higher seniority level exists for this track.'],
            totalXP: totalXP._sum.delta ?? 0,
            sprintsCompleted: completedSprints,
            nextLevelName: null,
          });
        }

        if (eligible) {
          // Create PromotionInterview.
          const interview = await prisma.promotionInterview.create({
            data: {
              assignmentId: assignment.id,
              levelFromId: assignment.levelId,
              levelToId: nextLevelId,
              transcript: [],
              score: 0,
              decision: 'pending',
              userId: user.id,
            },
          });

          return reply.send({
            eligible: true,
            blockers: [],
            nextLevelId,
            nextLevelName,
            totalXP: totalXP._sum.delta ?? 0,
            sprintsCompleted: completedSprints,
            interviewId: interview.id,
          });
        }

        return reply.send({
          eligible: false,
          blockers,
          totalXP: totalXP._sum.delta ?? 0,
          sprintsCompleted: completedSprints,
          nextLevelName,
        });
      } catch (err) {
        request.log.error({
          err,
        }, 'POST /sprints/check-promotion-eligibility failed');
        return reply.code(500).send({ error: 'Eligibility check failed' });
      }
    },
  );

  // ==========================================================
  // GET /sprints/:id
  // ==========================================================
  app.get<{ Params: { id: string } }>(
    '/:id',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      try {
        const user = await getInternalUser(request);
        if (!user) return reply.code(401).send({ error: 'User not provisioned' });

        const { id } = request.params;

        const sprint = await prisma.sprint.findUnique({
          where: { id },
          include: {
            assignment: {
              include: {
                user: { select: { id: true } },
                track: { select: { id: true, companyId: true } },
              },
            },
            tasks: {
              orderBy: { createdAt: 'asc' },
              include: {
                track: { select: { id: true, name: true } },
                submissions: {
                  where: { userId: user.id },
                  include: {
                    review: {
                      select: {
                        id: true,
                        score: true,
                        verdict: true,
                        comments: true,
                        createdAt: true,
                      },
                    },
                  },
                  orderBy: { submittedAt: 'desc' },
                },
              },
            },
          },
        });

        if (!sprint) return reply.code(404).send({ error: 'Sprint not found' });

        // Authorisation: only the sprint owner (or admin) can view.
        if (sprint.assignment.userId !== user.id && user.role !== 'admin') {
          return reply.code(403).send({ error: 'Forbidden' });
        }

        // Build task list with submission state.
        const tasksWithSubmission = sprint.tasks.map((t) => {
          const latest = t.submissions[0]; // most recent submission for this user
          return {
            id: t.id,
            sprintId: t.sprintId,
            trackId: t.trackId,
            trackName: t.track.name,
            ticketTemplateId: t.ticketTemplateId,
            externalId: t.externalId,
            title: t.title,
            brief: t.brief,
            type: t.type,
            priority: t.priority,
            status: t.status,
            acceptanceCriteria: t.acceptanceCriteria,
            resources: t.resources,
            dueAt: t.dueAt,
            hasSubmission: latest != null,
            lastReviewScore: latest?.review?.score ?? null,
            lastReviewVerdict: latest?.review?.verdict ?? null,
            lastSubmittedAt: latest?.submittedAt ?? null,
          };
        });

        // Ceremony schedule for the company.
        const companyId = sprint.assignment.track?.companyId;
        const ceremonies = companyId
          ? await prisma.sprintCeremony.findMany({
              where: { companyId },
              orderBy: { order: 'asc' },
            })
          : [];

        // Submission count for this sprint.
        const submissionCount = await prisma.submission.count({
          where: {
            userId: user.id,
            task: { sprintId: sprint.id },
          },
        });

        return reply.send({
          sprint: {
            id: sprint.id,
            assignmentId: sprint.assignmentId,
            ordinal: sprint.ordinal,
            startedAt: sprint.startedAt,
            endsAt: sprint.endsAt,
            completedAt: sprint.completedAt,
            status: sprint.status,
            midSprintReviewAt: sprint.midSprintReviewAt,
            managerCheckIn: sprint.managerCheckIn,
            finalScore: sprint.finalScore,
            velocity: sprint.velocity,
          },
          tasks: tasksWithSubmission,
          progress: computeProgress(
            sprint.tasks.map((t) => ({ status: t.status })),
          ),
          ceremonies,
          submissionCount,
        });
      } catch (err) {
        request.log.error({ err }, 'GET /sprints/:id failed');
        return reply.code(500).send({ error: 'Failed to load sprint' });
      }
    },
  );

  // ==========================================================
  // POST /sprints/:id/tasks
  // ==========================================================
  app.post<{ Params: { id: string } }>(
    '/:id/tasks',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      try {
        const user = await getInternalUser(request);
        if (!user) return reply.code(401).send({ error: 'User not provisioned' });

        const { id } = request.params;

        // Validate sprint exists and user has access.
        const sprint = await prisma.sprint.findUnique({
          where: { id },
          include: {
            assignment: {
              select: { userId: true, trackId: true, levelId: true },
            },
          },
        });
        if (!sprint) return reply.code(404).send({ error: 'Sprint not found' });
        if (sprint.assignment.userId !== user.id && user.role !== 'admin') {
          return reply.code(403).send({ error: 'Forbidden' });
        }

        // Pagination: accept `cursor` (task id) and `limit` (default 20, max 50).
        const body = (request.body as Record<string, unknown>) ?? {};
        const limit = Math.min(
          Math.max(typeof body.limit === 'number' ? body.limit : 20, 1),
          50,
        );
        const cursor = typeof body.cursor === 'string' ? body.cursor : undefined;

        const where: Record<string, unknown> = { sprintId: id };
        if (cursor) {
          (where as Record<string, unknown>).id = { gt: cursor };
        }

        // Build task rows with submission summary for the current user.
        const tasks = await prisma.sprintTask.findMany({
          where,
          orderBy: { createdAt: 'asc' },
          take: limit + 1, // +1 to detect hasMore
          include: {
            track: { select: { id: true, name: true } },
            submissions: {
              where: { userId: user.id },
              include: {
                review: {
                  select: {
                    id: true,
                    score: true,
                    verdict: true,
                    createdAt: true,
                  },
                },
              },
              orderBy: { submittedAt: 'desc' },
            },
          },
        });

        const hasMore = tasks.length > limit;
        const page = hasMore ? tasks.slice(0, limit) : tasks;
        const lastItem = page[page.length - 1];

        const items = page.map((t) => {
          const latest = t.submissions[0];
          return {
            id: t.id,
            trackId: t.trackId,
            trackName: t.track.name,
            ticketTemplateId: t.ticketTemplateId,
            externalId: t.externalId,
            title: t.title,
            brief: t.brief,
            type: t.type,
            priority: t.priority,
            status: t.status,
            acceptanceCriteria: t.acceptanceCriteria,
            resources: t.resources,
            dueAt: t.dueAt,
            createdAt: t.createdAt,
            hasSubmission: latest != null,
            lastReviewScore: latest?.review?.score ?? null,
            lastReviewVerdict: latest?.review?.verdict ?? null,
            lastSubmittedAt: latest?.submittedAt ?? null,
          };
        });

        return reply.send({
          tasks: items,
          hasMore,
          cursor: hasMore && lastItem ? lastItem.id : null,
        });
      } catch (err) {
        request.log.error({ err }, 'POST /sprints/:id/tasks failed');
        return reply.code(500).send({ error: 'Failed to load tasks' });
      }
    },
  );

  // ==========================================================
  // GET /sprints/:id/standups
  // Returns the chronological list of standup exchanges (manager
  // prompt + persona reply) for the active sprint. Used by the
  // "standups" tab in SprintPage to show the daily rhythm.
  // ==========================================================
  app.get<{ Params: { id: string } }>(
    '/:id/standups',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      try {
        const user = await getInternalUser(request);
        if (!user) return reply.code(401).send({ error: 'User not provisioned' });

        const { id } = request.params;
        const sprint = await prisma.sprint.findFirst({
          where: { id, assignment: { userId: user.id } },
        });
        if (!sprint) return reply.code(404).send({ error: 'sprint_not_found' });

        const threads = await prisma.thread.findMany({
          where: {
            userId: user.id,
            sprintId: sprint.id,
            context: { path: ['kind'], equals: 'standup' },
          },
          include: {
            messages: {
              orderBy: { createdAt: 'asc' },
              include: {
                persona: { select: { id: true, name: true, kind: true } },
              },
            },
          },
          orderBy: { createdAt: 'asc' },
        });

        // Group messages by thread. Each thread = one standup day.
        const standups = threads.map((t) => {
          const ctx = (t.context ?? {}) as { day?: number; sprintOrdinal?: number };
          return {
            id: t.id,
            createdAt: t.createdAt,
            day: ctx.day ?? null,
            manager: t.messages[0]?.persona
              ? {
                  id: t.messages[0].persona.id,
                  name: t.messages[0].persona.name,
                  role: t.messages[0].persona.kind,
                }
              : null,
            messages: t.messages.map((m) => ({
              id: m.id,
              role: m.role,
              content: m.content,
              createdAt: m.createdAt,
            })),
          };
        });

        return reply.send({ sprintId: sprint.id, standups });
      } catch (err) {
        request.log.error({ err }, 'GET /sprints/:id/standups failed');
        return reply.code(500).send({ error: 'Failed to load standups' });
      }
    },
  );

  // ==========================================================
  // POST /sprints/:id/ceremonies/:ceremonyName
  // ==========================================================
  app.post<{ Params: { id: string; ceremonyName: string } }>(
    '/:id/ceremonies/:ceremonyName',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      try {
        const user = await getInternalUser(request);
        if (!user) return reply.code(401).send({ error: 'User not provisioned' });

        const { id, ceremonyName } = request.params;
        const normalizedName = CEREMONY_NAMES.find(
          (c) => c.toLowerCase() === ceremonyName.toLowerCase(),
        );
        if (!normalizedName) {
          return reply.code(400).send({
            error: 'Unknown ceremony',
            accepted: CEREMONY_NAMES,
          });
        }

        // Load sprint + ownership + track + company + personas.
        const sprint = await prisma.sprint.findUnique({
          where: { id },
          include: {
            assignment: {
              include: {
                track: {
                  include: {
                    company: { include: { personas: true } },
                  },
                },
              },
            },
          },
        });
        if (!sprint) return reply.code(404).send({ error: 'Sprint not found' });
        if (sprint.assignment.userId !== user.id && user.role !== 'admin') {
          return reply.code(403).send({ error: 'Forbidden' });
        }

        // Look up the ceremony definition for this company.
        const ceremony = await prisma.sprintCeremony.findFirst({
          where: {
            companyId: sprint.assignment.track.companyId,
            name: normalizedName,
          },
        });

        // Resolve the manager persona for this company.
        const managerPersona = sprint.assignment.track.company.personas.find(
          (p) => p.kind === 'manager',
        );

        // Switch on ceremony type.
        switch (normalizedName) {
          case 'Sprint Planning': {
            // Set startedAt if not already set.
            if (!sprint.startedAt) {
              await prisma.sprint.update({
                where: { id },
                data: { startedAt: new Date() },
              });
              // W6.1B: fire sprint.started scenario (first planning only).
              try {
                const { trigger } = await import('../services/scenario-scheduler.js');
                await trigger(
                  sprint.assignment.track.company.slug,
                  'sprint.started',
                  {
                    userId: sprint.assignment.userId,
                    vars: {
                      userId: sprint.assignment.userId,
                      trackSlug: sprint.assignment.track.slug,
                      levelName: '',
                    },
                  },
                );
              } catch (scErr) {
                request.log.warn(
                  { err: scErr },
                  'W6.1B sprint.started scenario failed',
                );
              }
            }
            // Optionally post a system message.
            if (managerPersona) {
              try {
                await createSystemThread(
                  sprint.assignment.userId,
                  managerPersona.id,
                  sprint.id,
                  `Sprint Planning triggered for Sprint ${sprint.ordinal}.`,
                );
              } catch {
                // Non-fatal.
              }
            }
            return reply.send({
              triggered: true,
              ceremony: normalizedName,
              sprintId: sprint.id,
              startedAt: sprint.startedAt ?? new Date(),
            });
          }

          case 'Daily Standup': {
            // Find or create a standup-scoped thread for this user+sprint
            // so each day's standup has its own message row and the history
            // endpoint can return them. The thread is tagged with
            // `context.kind === 'standup'` and bound to this sprint.
            let standupThreadId: string | null = null;
            if (managerPersona) {
              const existing = await prisma.thread.findFirst({
                where: {
                  userId: user.id,
                  personaId: managerPersona.id,
                  sprintId: sprint.id,
                  context: { path: ['kind'], equals: 'standup' },
                },
              });
              if (existing) {
                standupThreadId = existing.id;
              } else {
                const created = await prisma.thread.create({
                  data: {
                    userId: user.id,
                    personaId: managerPersona.id,
                    sprintId: sprint.id,
                    context: {
                      kind: 'standup',
                      sprintOrdinal: sprint.ordinal,
                      day: sprintDay(sprint),
                    },
                  },
                });
                standupThreadId = created.id;
              }
            }

            // Post a standup prompt to the manager — now routed through
            // the standup thread so the reply lives next to the prompt.
            let messageId: string | null = null;
            if (managerPersona) {
              try {
                const result = await persona.sendMessage(managerPersona.id, {
                  userId: user.id,
                  personaId: managerPersona.id,
                  text: 'Run daily standup: ask for yesterday, today, blockers.',
                  threadId: standupThreadId ?? undefined,
                  perCallContext: { sprintId: sprint.id, ceremony: 'Daily Standup' },
                });
                messageId = result.messageId;
              } catch {
                // Non-fatal: persona runtime may be down.
              }
            }

            // Compose a standup summary from in-sprint task state so the UI can
            // show something useful immediately (no need to wait for the
            // persona reply roundtrip).
            const taskRows = await prisma.sprintTask.findMany({
              where: { sprintId: sprint.id },
              select: { status: true },
            });
            const total = taskRows.length;
            const done = taskRows.filter((t) => t.status === 'done').length;
            const inProgress = taskRows.filter((t) => t.status === 'in_progress').length;
            const inReview = taskRows.filter((t) => t.status === 'in_review').length;
            const todo = taskRows.filter((t) => t.status === 'todo' || t.status === 'blocked').length;
            const summary = [
              `Sprint ${sprint.ordinal} — Day ${sprintDay(sprint)}`,
              `Tasks: ${done}/${total} done, ${inProgress} in progress, ${inReview} in review, ${todo} open.`,
            ].join('\n');

            return reply.send({
              triggered: true,
              ceremony: normalizedName,
              sprintId: sprint.id,
              threadId: standupThreadId,
              messageId,
              manager: managerPersona
                ? { id: managerPersona.id, name: managerPersona.name, role: managerPersona.kind }
                : null,
              summary,
            });
          }

          case 'Mid-Sprint Review': {
            const updated = await prisma.sprint.update({
              where: { id },
              data: { midSprintReviewAt: new Date() },
            });
            // Post a system message.
            if (managerPersona) {
              try {
                await createSystemThread(
                  sprint.assignment.userId,
                  managerPersona.id,
                  sprint.id,
                  'Mid-Sprint Review triggered. Please share your progress update.',
                );
              } catch {
                // Non-fatal.
              }
            }
            return reply.send({
              triggered: true,
              ceremony: normalizedName,
              sprintId: sprint.id,
              midSprintReviewAt: updated.midSprintReviewAt,
            });
          }

          case 'Sprint Review': {
            // Compute demo items: tasks the user completed (status=done) in
            // this sprint. The tech-lead will give a score per item.
            const doneTasks = await prisma.sprintTask.findMany({
              where: { sprintId: sprint.id, status: 'done' },
              select: { id: true, externalId: true, title: true },
              orderBy: { createdAt: 'asc' },
            });

            // Find or create a `sprint_review` thread so the manager + tech
            // lead replies are queryable as a review transcript.
            // Prisma's JSON `path` filter doesn't include `equals` in this
            // build, so we list + filter in JS — fine at this scale.
            let reviewThreadId: string | null = null;
            if (managerPersona) {
              const candidates = await prisma.thread.findMany({
                where: {
                  userId: user.id,
                  personaId: managerPersona.id,
                  sprintId: sprint.id,
                },
              });
              const existing = candidates.find(
                (t) =>
                  (t.context as { kind?: string } | null)?.kind ===
                  'sprint_review',
              );
              if (existing) {
                reviewThreadId = existing.id;
              } else {
                const created = await prisma.thread.create({
                  data: {
                    userId: user.id,
                    personaId: managerPersona.id,
                    sprintId: sprint.id,
                    context: {
                      kind: 'sprint_review',
                      sprintOrdinal: sprint.ordinal,
                      demoItemCount: doneTasks.length,
                    },
                  },
                });
                reviewThreadId = created.id;
              }
            }

            // Post a system message prompting the user to present completed work.
            if (managerPersona && reviewThreadId) {
              try {
                await prisma.message.create({
                  data: {
                    threadId: reviewThreadId,
                    userId: user.id,
                    personaId: managerPersona.id,
                    role: 'system',
                    content: `Sprint Review for Sprint ${sprint.ordinal}. Demo items: ${doneTasks.map((t) => t.externalId).join(', ') || 'none'}.`,
                  },
                });
                await prisma.thread.update({
                  where: { id: reviewThreadId },
                  data: { lastMessageAt: new Date() },
                });
              } catch {
                // Non-fatal.
              }
            }

            return reply.send({
              triggered: true,
              ceremony: normalizedName,
              sprintId: sprint.id,
              threadId: reviewThreadId,
              demoItems: doneTasks.map((t) => ({
                id: t.id,
                externalId: t.externalId,
                title: t.title,
              })),
            });
          }

          case 'Retrospective': {
            // Compute final score and close the sprint.
            const tasks = await prisma.sprintTask.findMany({
              where: { sprintId: sprint.id },
              include: {
                submissions: {
                  where: { userId: user.id },
                  include: { review: true },
                },
              },
            });

            const reviews: { score: number }[] = [];
            for (const t of tasks) {
              for (const s of t.submissions) {
                if (s.review) reviews.push({ score: s.review.score });
              }
            }

            const finalScore =
              reviews.length > 0
                ? Math.round(
                    (reviews.reduce((sum, r) => sum + r.score, 0) / reviews.length) *
                      10,
                  ) / 10
                : null;

            // Velocity proxy: count of done tasks + P0/P1 bonus.
            const allDone = tasks.filter((t) => t.status === 'done').length;
            const highPriorityDone = tasks.filter(
              (t) => t.status === 'done' && (t.priority === 'P0' || t.priority === 'P1'),
            ).length;
            const velocity = tasks.length > 0 ? allDone + highPriorityDone : null;

            const completed = await prisma.sprint.update({
              where: { id },
              data: {
                status: 'completed',
                completedAt: new Date(),
                finalScore,
                velocity,
              },
            });

            // Auto-create the next sprint.
            const nextOrdinal = sprint.ordinal + 1;
            const sprintDurationMs =
              sprint.endsAt.getTime() - sprint.startedAt.getTime();
            let nextSprint = null;
            try {
              nextSprint = await prisma.sprint.create({
                data: {
                  assignmentId: sprint.assignmentId,
                  ordinal: nextOrdinal,
                  endsAt: new Date(Date.now() + sprintDurationMs),
                },
              });
            } catch {
              // If a sprint for this ordinal already exists, ignore.
            }

            // Post retro trigger to manager thread.
            if (managerPersona) {
              try {
                await createSystemThread(
                  sprint.assignment.userId,
                  managerPersona.id,
                  sprint.id,
                  `Sprint ${sprint.ordinal} retrospective. Please share your feedback on what went well and what to improve.`,
                );
              } catch {
                // Non-fatal.
              }
            }

            return reply.send({
              triggered: true,
              ceremony: normalizedName,
              sprint: {
                id: completed.id,
                status: completed.status,
                completedAt: completed.completedAt,
                finalScore: completed.finalScore,
                velocity: completed.velocity,
              },
              nextSprint: nextSprint
                ? {
                    id: nextSprint.id,
                    ordinal: nextSprint.ordinal,
                    endsAt: nextSprint.endsAt,
                  }
                : null,
            });
          }

          default:
            return reply.code(400).send({ error: 'Unhandled ceremony' });
        }
      } catch (err) {
        request.log.error({ err }, 'POST /sprints/:id/ceremonies/:ceremonyName failed');
        return reply.code(500).send({ error: 'Ceremony trigger failed' });
      }
    },
  );

  // ==========================================================
  // POST /sprints/:id/ceremonies/:ceremonyName/submit-notes
  // Body: { threadId: string, text: string }
  // Forwards the user's demo walkthrough text to the manager persona
  // via persona-runtime and persists both the user message and the
  // assistant reply in the same thread so the transcript is queryable.
  // We only honor ceremonyName === "Sprint Review" for now.
  // ==========================================================
  app.post<{
    Params: { id: string; ceremonyName: string };
    Body: { threadId: string; text: string };
  }>(
    '/:id/ceremonies/:ceremonyName/submit-notes',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      try {
        const user = await getInternalUser(request);
        if (!user) return reply.code(401).send({ error: 'User not provisioned' });

        // Only the Sprint Review ceremony takes notes — other ceremonies
        // don't have a separate submit step.
        if (request.params.ceremonyName.toLowerCase() !== 'sprint review') {
          return reply.code(400).send({ error: 'submit_notes_unsupported_for_ceremony' });
        }

        const { threadId, text } = request.body ?? ({} as { threadId?: string; text?: string });
        if (!threadId || !text || text.trim().length < 4) {
          return reply.code(400).send({ error: 'threadId and text required' });
        }

        // Verify the user owns this thread.
        const thread = await prisma.thread.findUnique({ where: { id: threadId } });
        if (!thread || thread.userId !== user.id) {
          return reply.code(404).send({ error: 'thread_not_found' });
        }

        // Persist the user message first so the transcript is durable
        // even if the persona runtime is down.
        await prisma.message.create({
          data: {
            threadId,
            userId: user.id,
            personaId: thread.personaId,
            role: 'user',
            content: text,
          },
        });
        await prisma.thread.update({
          where: { id: threadId },
          data: { lastMessageAt: new Date() },
        });

        // Forward to persona-runtime for the manager reply.
        let messageId: string | null = null;
        try {
          const result = await persona.sendMessage(thread.personaId, {
            userId: user.id,
            personaId: thread.personaId,
            text,
            threadId,
            perCallContext: {
              sprintId: request.params.id,
              ceremony: 'Sprint Review',
            },
          });
          messageId = result.messageId;
        } catch {
          // Non-fatal: persona runtime may be down.
        }

        return reply.send({ ok: true, threadId, messageId });
      } catch (err) {
        request.log.error({ err }, 'POST submit-notes failed');
        return reply.code(500).send({ error: 'Submit failed' });
      }
    },
  );

  // ==========================================================
  // POST /sprints/:id/retro
  // ==========================================================
  app.post<{ Params: { id: string } }>(
    '/:id/retro',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      try {
        const user = await getInternalUser(request);
        if (!user) return reply.code(401).send({ error: 'User not provisioned' });

        const { id } = request.params;
        const body = request.body as Record<string, unknown>;

        const wentWell = Array.isArray(body.wentWell)
          ? (body.wentWell as string[])
          : [];
        const toImprove = Array.isArray(body.toImprove)
          ? (body.toImprove as string[])
          : [];
        const actionItems = Array.isArray(body.actionItems)
          ? (body.actionItems as Array<{ text: string; owner?: string; dueDate?: string }>)
          : [];

        if (wentWell.length === 0 && toImprove.length === 0) {
          return reply.code(400).send({
            error: 'Retro must include at least one item in wentWell or toImprove',
          });
        }

        // Verify sprint exists and user has access.
        const sprint = await prisma.sprint.findUnique({
          where: { id },
          include: {
            assignment: {
              include: {
                track: { include: { company: { include: { personas: true } } } },
              },
            },
          },
        });
        if (!sprint) return reply.code(404).send({ error: 'Sprint not found' });
        if (sprint.assignment.userId !== user.id && user.role !== 'admin') {
          return reply.code(403).send({ error: 'Forbidden' });
        }

        const retroJson = {
          wentWell,
          toImprove,
          actionItems: actionItems.map((ai) => ({
            text: ai.text,
            owner: ai.owner ?? null,
            dueDate: ai.dueDate ?? null,
          })),
          submittedAt: new Date().toISOString(),
          submittedBy: user.id,
        };

        // Append retro content to the manager check-in text field
        // (Sprint has no dedicated retro column, so we store it here).
        const retroText = JSON.stringify(retroJson, null, 2);
        const updated = await prisma.sprint.update({
          where: { id },
          data: {
            managerCheckIn:
              sprint.managerCheckIn != null
                ? `${sprint.managerCheckIn}\n\n--- RETRO ---\n${retroText}`
                : `--- RETRO ---\n${retroText}`,
          },
        });

        // Post the retro as a system message in the manager thread so the
        // persona can respond.
        const managerPersona = sprint.assignment.track.company.personas.find(
          (p) => p.kind === 'manager',
        );
        let threadId: string | null = null;
        let messageId: string | null = null;
        if (managerPersona) {
          try {
            const thread = await createSystemThread(
              user.id,
              managerPersona.id,
              sprint.id,
              `Sprint ${sprint.ordinal} Retrospective:\n\n` +
                `**Went well:** ${wentWell.join('; ')}\n` +
                `**To improve:** ${toImprove.join('; ')}\n` +
                `**Action items:** ${actionItems.map((a) => a.text).join('; ')}`,
            );
            threadId = thread.id;
            messageId = thread.lastMessageId;
          } catch {
            // Non-fatal.
          }
        }

        return reply.code(201).send({
          ok: true,
          sprintId: sprint.id,
          retro: retroJson,
          threadId,
          messageId,
        });
      } catch (err) {
        request.log.error({ err }, 'POST /sprints/:id/retro failed');
        return reply.code(500).send({ error: 'Retro submission failed' });
      }
    },
  );

  // ==========================================================
  // POST /promotion-interviews/:id/start
  // ==========================================================
  app.post<{ Params: { id: string } }>(
    '/promotion-interviews/:id/start',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      try {
        const user = await getInternalUser(request);
        if (!user) return reply.code(401).send({ error: 'User not provisioned' });

        const { id } = request.params;

        const interview = await prisma.promotionInterview.findUnique({
          where: { id },
          include: {
            assignment: {
              include: {
                track: { include: { company: { include: { personas: true } } } },
              },
            },
            levelFrom: true,
            levelTo: true,
          },
        });
        if (!interview) return reply.code(404).send({ error: 'Interview not found' });
        if (interview.userId !== user.id && user.role !== 'admin') {
          return reply.code(403).send({ error: 'Forbidden' });
        }
        if (interview.decision !== 'pending') {
          return reply.code(400).send({ error: 'Interview already finalized' });
        }

        // Build the interview transcript with the first question.
        // Embed startedAt as metadata in the first transcript entry.
        const firstQuestion = buildInterviewQuestion(0, interview.levelFrom, interview.levelTo);

        const firstEntry: InterviewTurn = {
          ...firstQuestion,
          timestamp: new Date().toISOString(),
          meta: { startedAt: new Date().toISOString() },
        };

        const updated = await prisma.promotionInterview.update({
          where: { id },
          data: {
            transcript: [firstEntry] as unknown as never,
          },
        });

        return reply.send({
          interviewId: updated.id,
          turnIndex: 0,
          totalTurns: INTERVIEW_TURNS,
          question: firstQuestion.question,
          finished: false,
        });
      } catch (err) {
        request.log.error({ err }, 'POST /promotion-interviews/:id/start failed');
        return reply.code(500).send({ error: 'Failed to start interview' });
      }
    },
  );

  // ==========================================================
  // POST /promotion-interviews/:id/turn
  // ==========================================================
  app.post<{ Params: { id: string } }>(
    '/promotion-interviews/:id/turn',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      try {
        const user = await getInternalUser(request);
        if (!user) return reply.code(401).send({ error: 'User not provisioned' });

        const { id } = request.params;
        const body = request.body as { answer?: string };
        const answer = (body.answer ?? '').trim();
        if (!answer) {
          return reply.code(400).send({ error: 'Answer is required' });
        }

        const interview = await prisma.promotionInterview.findUnique({
          where: { id },
          include: {
            assignment: {
              include: {
                track: { include: { company: { include: { personas: true } } } },
              },
            },
            levelFrom: true,
            levelTo: true,
          },
        });
        if (!interview) return reply.code(404).send({ error: 'Interview not found' });
        if (interview.userId !== user.id && user.role !== 'admin') {
          return reply.code(403).send({ error: 'Forbidden' });
        }
        if (interview.decision !== 'pending') {
          return reply.code(400).send({ error: 'Interview already finalized' });
        }

        const transcript = (interview.transcript as unknown as InterviewTurn[]) ?? [];
        const currentTurn = transcript.length; // how many Q&A pairs so far

        if (currentTurn >= INTERVIEW_TURNS) {
          return reply.code(400).send({ error: 'Interview already completed' });
        }

        // Attempt to call the persona-runtime interviewer endpoint.
        let scoredAnswer: number;
        let lastPerAxisScores: Record<string, number> | null = null;
        let lastInterviewerFeedback: string | null = null;
        const interviewerPersona = interview.assignment.track.company.personas.find(
          (p) => p.kind === 'interviewer',
        );

        if (interviewerPersona) {
          try {
            const res = await fetch(
              `${PERSONA_RUNTIME_URL}/persona/interview/${interviewerPersona.id}/turn`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  userId: user.id,
                  applicationId: interview.assignment.applicationId,
                  studentReply: answer,
                }),
              },
            );
            if (res.ok) {
              const body = (await res.json()) as {
                score?: number;
                perAxisScores?: Record<string, number>;
                feedback?: string;
              };
              scoredAnswer = typeof body.score === 'number' ? body.score : heuristicScore(answer);
              if (body.perAxisScores) lastPerAxisScores = body.perAxisScores;
              if (typeof body.feedback === 'string' && body.feedback.trim()) {
                lastInterviewerFeedback = body.feedback.trim();
              }
            } else {
              scoredAnswer = heuristicScore(answer);
            }
          } catch {
            scoredAnswer = heuristicScore(answer);
          }
        } else {
          scoredAnswer = heuristicScore(answer);
        }

        // Record the answer turn.
        const answerEntry: InterviewTurn & { perAxisScores?: Record<string, number> } = {
          role: 'user',
          content: answer,
          timestamp: new Date().toISOString(),
          score: scoredAnswer,
          ...(lastPerAxisScores ? { perAxisScores: lastPerAxisScores } : {}),
        };

        // Generate the next question (or a closing message if last turn).
        const nextTurnIndex = currentTurn + 1;
        let nextEntry: InterviewTurn;

        if (nextTurnIndex >= INTERVIEW_TURNS) {
          // This was the last answer — next is the closing message.
          const avgScore =
            transcript
              .filter((t) => t.role === 'user' && typeof t.score === 'number')
              .concat(answerEntry)
              .reduce((s, t) => s + (t.score ?? 0), 0) /
            INTERVIEW_TURNS;
          const decision: 'pass' | 'fail' = avgScore >= INTERVIEW_PASS_THRESHOLD ? 'pass' : 'fail';

          // Prefer the persona-runtime's own feedback line (in-character).
          // Fall back to a generic message only if persona-runtime did not
          // provide one (e.g. persona is missing or call failed).
          const closingFromPersona =
            lastInterviewerFeedback && lastInterviewerFeedback.length > 0
              ? lastInterviewerFeedback
              : decision === 'pass'
              ? `Congratulations! You scored an average of ${Math.round(avgScore)}/100. You have passed the promotion interview.`
              : `Thank you for completing the interview. Your average score was ${Math.round(avgScore)}/100. Unfortunately, this does not meet the passing threshold of ${INTERVIEW_PASS_THRESHOLD}. Keep practicing and try again next cycle.`;

          nextEntry = {
            role: 'persona',
            content: closingFromPersona,
            timestamp: new Date().toISOString(),
            decision,
          };

        // Embed completedAt in the last transcript entry's metadata.
        const finalizedEntry: InterviewTurn & { meta?: Record<string, unknown> } = {
          ...nextEntry,
          timestamp: new Date().toISOString(),
          meta: { completedAt: new Date().toISOString() },
        };

        const finalTranscript = [...transcript, answerEntry, finalizedEntry];
        await prisma.promotionInterview.update({
          where: { id },
          data: {
            transcript: finalTranscript as unknown as never,
            score: Math.round(avgScore * 10) / 10,
            decision: decision === 'pass' ? 'pass' : 'fail',
          },
        });

          return reply.send({
            interviewId: id,
            turnIndex: nextTurnIndex,
            totalTurns: INTERVIEW_TURNS,
            question: null,
            finished: true,
            decision,
            score: Math.round(avgScore * 10) / 10,
            ...(lastPerAxisScores ? { perAxisScores: lastPerAxisScores } : {}),
          });
        }

        // Not the last turn — generate next question.
        nextEntry = buildInterviewQuestion(
          nextTurnIndex,
          interview.levelFrom,
          interview.levelTo,
        );

        const updatedTranscript = [...transcript, answerEntry, nextEntry];
        const updated = await prisma.promotionInterview.update({
          where: { id },
          data: {
            transcript: updatedTranscript as unknown as never,
          },
        });

        return reply.send({
          interviewId: updated.id,
          turnIndex: nextTurnIndex,
          totalTurns: INTERVIEW_TURNS,
          question: nextEntry.question,
          finished: false,
        });
      } catch (err) {
        request.log.error({ err }, 'POST /promotion-interviews/:id/turn failed');
        return reply.code(500).send({ error: 'Interview turn failed' });
      }
    },
  );

  // ==========================================================
  // POST /promotion-interviews/:id/finalize
  // ==========================================================
  app.post<{ Params: { id: string } }>(
    '/promotion-interviews/:id/finalize',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      try {
        const user = await getInternalUser(request);
        if (!user) return reply.code(401).send({ error: 'User not provisioned' });

        const { id } = request.params;

        const interview = await prisma.promotionInterview.findUnique({
          where: { id },
          include: {
            assignment: true,
            levelTo: true,
          },
        });
        if (!interview) return reply.code(404).send({ error: 'Interview not found' });
        if (interview.userId !== user.id && user.role !== 'admin') {
          return reply.code(403).send({ error: 'Forbidden' });
        }
        if (interview.decision !== 'pending') {
          return reply.code(400).send({ error: 'Interview already finalized' });
        }

        // If the interview hasn't been scored yet (3 turns not completed),
        // compute from transcript.
        const transcript = (interview.transcript as unknown as InterviewTurn[]) ?? [];
        const userTurns = transcript.filter((t) => t.role === 'user');
        const avgScore =
          userTurns.length > 0
            ? userTurns.reduce((s, t) => s + (t.score ?? 0), 0) / userTurns.length
            : 0;

        const decision: 'pass' | 'fail' =
          avgScore >= INTERVIEW_PASS_THRESHOLD ? 'pass' : 'fail';

        // Update interview (completedAt stored in transcript metadata).
        const finalized = await prisma.promotionInterview.update({
          where: { id },
          data: {
            decision,
            score: Math.round(avgScore * 10) / 10,
          },
        });

        let newAssignment = null;

        if (decision === 'pass') {
          // 1. Mark old assignment as completed.
          await prisma.roleAssignment.update({
            where: { id: interview.assignmentId },
            data: {
              status: 'completed',
              endDate: new Date(),
            },
          });

          // 2. Create new RoleAssignment at next level (if available).
          if (interview.levelTo) {
            try {
              newAssignment = await prisma.roleAssignment.create({
                data: {
                  userId: user.id,
                  applicationId: interview.assignment.applicationId,
                  trackId: interview.assignment.trackId,
                  levelId: interview.levelTo.id,
                  status: 'active',
                },
              });

              // Create Sprint 1 for the new assignment.
              await prisma.sprint.create({
                data: {
                  assignmentId: newAssignment.id,
                  ordinal: 1,
                  endsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
                },
              });
            } catch {
              // If next level doesn't exist or creation fails, skip.
              newAssignment = null;
            }
          }

          // 3. Award promotion XP.
          await prisma.xPLedger.create({
            data: {
              userId: user.id,
              delta: PROMOTION_XP_BONUS,
              reason: 'promotion_passed',
              refType: 'promotion',
              refId: interview.id,
            },
          });
        }

        return reply.send({
          interviewId: finalized.id,
          decision: finalized.decision,
          score: finalized.score,
          completedAt: new Date().toISOString(),
          newAssignment: newAssignment
            ? {
                id: newAssignment.id,
                trackId: newAssignment.trackId,
                levelId: newAssignment.levelId,
                status: newAssignment.status,
              }
            : null,
        });
      } catch (err) {
        request.log.error({ err }, 'POST /promotion-interviews/:id/finalize failed');
        return reply.code(500).send({ error: 'Finalize failed' });
      }
    },
  );
};

// ============================================================
// Interview helpers
// ============================================================

interface InterviewTurn {
  role: 'persona' | 'user' | 'system';
  content: string;
  timestamp?: string;
  score?: number;
  question?: string;
  decision?: 'pass' | 'fail';
  meta?: Record<string, unknown>;
}

/** Heuristic scorer: keyword-based 0-100 scoring (used when persona runtime is unavailable). */
function heuristicScore(answer: string): number {
  const lower = answer.toLowerCase();
  let score = 50; // baseline

  // Positive signals.
  const positiveSignals = [
    { pattern: /i would|i'll|i plan to|approach|strategy/gi, weight: 8 },
    { pattern: /test|tests|testing/gi, weight: 6 },
    { pattern: /document|docs|documentation/gi, weight: 4 },
    { pattern: /review|feedback|iterate/gi, weight: 5 },
    { pattern: /team|collaborat|communicat/gi, weight: 5 },
    { pattern: /risk|mitigat|edge.case|error.handling/gi, weight: 7 },
    { pattern: /performance|optimiz|scalab/gi, weight: 6 },
    { pattern: /security|auth|validat/gi, weight: 6 },
  ];

  // Negative signals.
  const negativeSignals = [
    { pattern: /don't know|not sure|no idea|haven't/gi, weight: -10 },
    { pattern: /skip|ignore|quick hack|quickfix/gi, weight: -8 },
    { pattern: /copy.paste|borrow/gi, weight: -5 },
  ];

  for (const sig of positiveSignals) {
    const matches = lower.match(sig.pattern);
    if (matches) score += sig.weight * Math.min(matches.length, 3);
  }
  for (const sig of negativeSignals) {
    const matches = lower.match(sig.pattern);
    if (matches) score += sig.weight * Math.min(Math.abs(sig.weight), matches.length);
  }

  // Longer, structured answers score higher (up to a cap).
  const wordCount = answer.split(/\s+/).length;
  if (wordCount >= 50) score += 5;
  if (wordCount >= 100) score += 5;

  return Math.max(0, Math.min(100, score));
}

/** Build a question object for a given turn index. */
function buildInterviewQuestion(
  turnIndex: number,
  levelFrom: { id: string; name: string; ordinal: number },
  levelTo: { id: string; name: string; ordinal: number } | null,
): InterviewTurn & { question: string } {
  const questions: string[] = [
    `You are currently a ${levelFrom.name}. Describe how you would approach a complex feature that requires cross-team collaboration and spans multiple sprints.`,
    `What does being a ${levelTo?.name ?? 'senior'} engineer mean to you? Describe the technical and leadership skills you believe are essential at this level.`,
    `You receive feedback that your recent PR has significant design issues. Walk me through how you would respond, what questions you'd ask, and how you'd iterate toward a solution.`,
  ];

  const question = questions[turnIndex] ?? questions[questions.length - 1] ?? '';

  return {
    role: 'persona',
    content: question,
    timestamp: new Date().toISOString(),
    question,
  };
}

/** Create a system-thread message (reusable helper). */
async function createSystemThread(
  userId: string,
  personaId: string,
  sprintId: string,
  content: string,
): Promise<{ id: string; lastMessageId: string | null }> {
  const thread = await prisma.thread.create({
    data: {
      userId,
      personaId,
      sprintId,
      context: { kind: 'ceremony' },
    },
  });

  const message = await prisma.message.create({
    data: {
      userId,
      personaId,
      threadId: thread.id,
      role: 'system',
      content,
    },
  });

  return { id: thread.id, lastMessageId: message.id };
}

export default sprintsRoutes;
