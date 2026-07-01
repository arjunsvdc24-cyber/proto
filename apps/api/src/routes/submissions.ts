// apps/api/src/routes/submissions.ts
// Submit work, execute code via judge0, trigger Tech Lead persona review,
// award XP, mark task done, and update sprint velocity (week 4).
//
// Routes:
//   POST  /                — submit work for a SprintTask
//   GET   /mine            — list the authenticated user's recent submissions
//   GET   /:id             — fetch a single submission (with its AIReview)

import type { FastifyPluginAsync } from 'fastify';
import { SubmissionPayloadSchema } from 'shared';
import { prisma, awardXP, hasXPFor } from 'db';

// ============================================================
// Config
// ============================================================

const PERSONA_RUNTIME_URL =
  process.env.PERSONA_RUNTIME_URL ?? 'http://localhost:3001';
import { JUDGE0_URL, runOnJudge0, type CodeExecutionResult } from '../services/judge0.js';

// File extension → judge0 language_id (CE 1.13 stable IDs)
const LANGUAGE_BY_EXT: Record<string, number> = {
  js: 63,   // JavaScript (Node.js 12.14.0)
  py: 71,   // Python (3.8.1)
  ts: 74,   // TypeScript
  go: 60,   // Go (1.13.5)
  java: 62, // Java (OpenJDK 13.0.1)
  sql: 82,  // SQL (SQLite 3.27.2)
};

const CODE_EXTENSIONS = Object.keys(LANGUAGE_BY_EXT);

const RUBRIC_TEMPLATE = {
  correctness: 5,
  codeQuality: 5,
  tests: 5,
  docs: 5,
};

// ============================================================
// Error sentinels
// ============================================================

/**
 * Raised when submission evaluation can't proceed because the runtime
 * dependencies (judge0, persona-runtime) are not configured. Bubbles up to
 * the route as a 503 so the client knows the result is honest, not a
 * silent fallback.
 */
export class SubmissionExecutionUnavailable extends Error {
  override readonly name = 'SubmissionExecutionUnavailable';
}

// ============================================================
// Logging (inline so we don't depend on the fastify instance at module scope)
// ============================================================

function appLogWarn(message: string): void {
  if (process.env.NODE_ENV !== 'test') {
    // eslint-disable-next-line no-console
    console.warn(`[submissions] ${message}`);
  }
}

// ============================================================
// Judge0 client — see services/judge0.ts. This file imports
// `runOnJudge0` from there; keep the import at the top.
// ============================================================

function getExtension(filePath: string): string | null {
  const idx = filePath.lastIndexOf('.');
  if (idx === -1 || idx === filePath.length - 1) return null;
  return filePath.slice(idx + 1).toLowerCase();
}

async function executeSubmissionFiles(
  files: { path: string; content: string }[],
): Promise<{ combinedOutput: string; combinedStderr: string; exitCode: number | null }> {
  if (!JUDGE0_URL) {
    throw new SubmissionExecutionUnavailable(
      'JUDGE0_URL is not configured; code execution is unavailable in this environment. ' +
        'Set JUDGE0_URL in the API environment to enable submission evaluation.',
    );
  }

  const codeFiles = files.filter((f) => {
    const ext = getExtension(f.path);
    return ext !== null && CODE_EXTENSIONS.includes(ext);
  });

  if (codeFiles.length === 0) {
    return {
      combinedOutput: '[judge0] no executable files in submission',
      combinedStderr: '',
      exitCode: 0,
    };
  }

  const stdoutBlocks: string[] = [];
  const stderrBlocks: string[] = [];
  let firstNonZeroExit: number | null = null;

  for (const f of codeFiles) {
    const ext = getExtension(f.path)!;
    const languageId = LANGUAGE_BY_EXT[ext] ?? 0;
    stdoutBlocks.push(`\n=== ${f.path} (${ext}) ===`);
    try {
      const result = await runOnJudge0(f.content, languageId);
      if (result.output) stdoutBlocks.push(result.output);
      if (result.stderr) stderrBlocks.push(`[${f.path}] ${result.stderr}`);
      if (result.exitCode !== 0 && firstNonZeroExit === null) {
        firstNonZeroExit = result.exitCode;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      stderrBlocks.push(`[${f.path}] judge0 error: ${msg}`);
      if (firstNonZeroExit === null) firstNonZeroExit = 1;
    }
  }

  return {
    combinedOutput: stdoutBlocks.join('\n').trim(),
    combinedStderr: stderrBlocks.join('\n').trim(),
    exitCode: firstNonZeroExit ?? 0,
  };
}

// ============================================================
// Persona Runtime → Tech Lead review
// ============================================================

interface TechLeadReviewOutcome {
  personaId: string;
  score: number;
  rubric: Record<string, number>;
  comments: string;
  verdict: 'Approved' | 'NeedsChanges' | 'Rejected';
  viaFallback: boolean;
}

function clampScore(s: number): number {
  if (Number.isNaN(s)) return 0;
  return Math.max(0, Math.min(100, s));
}

function verdictFromScore(s: number): 'Approved' | 'NeedsChanges' | 'Rejected' {
  if (s >= 70) return 'Approved';
  if (s >= 40) return 'NeedsChanges';
  return 'Rejected';
}

function fallbackReview(personaId: string, reason: string): TechLeadReviewOutcome {
  return {
    personaId,
    // Honest: a fallback review is a 0, not a 50. We never want a user to
    // see "Approved" (or even a misleading 50) for code that the persona
    // runtime never actually saw. The front-end surfaces `viaFallback: true`
    // so the worker can retry.
    score: 0,
    rubric: {
      correctness: 0,
      codeQuality: 0,
      tests: 0,
      docs: 0,
    },
    comments: `[fallback review] ${reason}`,
    verdict: 'NeedsChanges',
    viaFallback: true,
  };
}

async function runTechLeadReview(args: {
  userId: string;
  companyId: string;
  files: { path: string; content: string }[];
  notes?: string;
  execOutput: string;
  execStderr: string;
}): Promise<TechLeadReviewOutcome> {
  const personaRow = await prisma.persona.findFirst({
    where: { kind: 'tech_lead', companyId: args.companyId },
  });

  if (!personaRow) {
    // No persona at all. The system has no way to honestly review work, so
    // surface a typed error that the route converts into 503 — the
    // submission is preserved in the DB and the user can retry.
    const anyPersona = await prisma.persona.findFirst({
      where: { companyId: args.companyId },
    });
    if (!anyPersona) {
      throw new SubmissionExecutionUnavailable(
        `No personas configured for company ${args.companyId}; cannot review submission.`,
      );
    }
    // We have personas but no tech_lead. Use the generic one explicitly
    // and flag the result as a fallback so it is visible in the UI.
    return fallbackReview(
      anyPersona.id,
      'No tech_lead persona for this company — used generic fallback',
    );
  }

  try {
    const res = await fetch(
      `${PERSONA_RUNTIME_URL}/persona/tech_lead/${personaRow.id}/review`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: args.userId,
          artifact: {
            files: args.files,
            notes: args.notes,
            type: 'submission',
            execOutput: args.execOutput || undefined,
            execStderr: args.execStderr || undefined,
          },
          rubric: RUBRIC_TEMPLATE,
        }),
      },
    );
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`persona-runtime ${res.status}: ${text.slice(0, 500)}`);
    }
    const body = (await res.json()) as {
      score: number;
      rubric?: Record<string, number>;
      comments: string;
      verdict?: 'Approved' | 'NeedsChanges' | 'Rejected';
    };

    return {
      personaId: personaRow.id,
      score: clampScore(body.score),
      rubric: body.rubric ?? { ...RUBRIC_TEMPLATE },
      comments: body.comments ?? '',
      verdict: body.verdict ?? verdictFromScore(body.score),
      viaFallback: false,
    };
  } catch (err) {
    if (err instanceof SubmissionExecutionUnavailable) throw err;
    const reason = err instanceof Error ? err.message : String(err);
    appLogWarn(`tech_lead review failed, using fallback: ${reason}`);
    return fallbackReview(personaRow.id, `tech_lead review failed: ${reason}`);
  }
}

// ============================================================
// XP calculation
// ============================================================

function computeXpDelta(score: number): number {
  // base 10 XP for submission, bonus up to 20 based on score (0-100)
  const bonus = Math.round((score / 100) * 20);
  return 10 + bonus;
}

// ============================================================
// Sprint velocity update
// ============================================================

async function maybeUpdateSprintVelocity(sprintId: string): Promise<void> {
  const [tasks, sprint] = await Promise.all([
    prisma.sprintTask.findMany({ where: { sprintId } }),
    prisma.sprint.findUnique({ where: { id: sprintId } }),
  ]);
  if (!sprint) return;
  if (tasks.length === 0) return;

  const allDone = tasks.every((t) => t.status === 'done');
  if (!allDone) return;

  // story points proxy: 1 point per task + 1 bonus for each P0/P1 done
  const basePoints = tasks.length;
  const bonusPoints = tasks.filter(
    (t) => t.priority === 'P0' || t.priority === 'P1',
  ).length;
  const velocity = basePoints + bonusPoints;

  await prisma.sprint.update({
    where: { id: sprintId },
    data: { velocity, completedAt: new Date() },
  });
}

// ============================================================
// Helpers
// ============================================================

async function resolveInternalUserId(
  keycloakSub: string,
): Promise<{ id: string; role: string } | null> {
  const user = await prisma.user.findUnique({
    where: { keycloakSub },
    select: { id: true, role: true },
  });
  return user;
}

// ============================================================
// Route plugin
// ============================================================

const submissionsRoutes: FastifyPluginAsync = async (app) => {
  // Map to Fastify's httpErrors helper at plugin scope so the catch
  // blocks below can throw 503 / 500 / 401 with a single call.
  const httpErrors = app.httpErrors;

  // ----------------------------------------------------------------
  // POST /submissions
  // ----------------------------------------------------------------
  app.post('/', { preHandler: app.authenticate }, async (request, reply) => {
    const authUser = request.authUser;
    if (!authUser) {
      return reply.code(401).send({ error: 'Unauthenticated' });
    }

    // 1) Validate payload
    const parsed = SubmissionPayloadSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: 'Invalid payload', issues: parsed.error.issues });
    }
    const payload = parsed.data;

    try {
      // 2) Resolve internal User from Keycloak sub
      const user = await resolveInternalUserId(authUser.keycloakSub);
      if (!user) {
        return reply.code(401).send({ error: 'User not provisioned' });
      }

      // 3) Verify task exists, and pull the companyId via track
      const task = await prisma.sprintTask.findUnique({
        where: { id: payload.taskId },
        include: { track: true, sprint: true },
      });
      if (!task) {
        return reply.code(404).send({ error: 'SprintTask not found' });
      }

      // 4) Persist the Submission (files stored as a path→content map)
      const fileMap: Record<string, string> = {};
      for (const f of payload.files) {
        fileMap[f.path] = f.content;
      }

      const submission = await prisma.submission.create({
        data: {
          taskId: task.id,
          userId: user.id,
          files: fileMap,
          notes: payload.notes ?? null,
        },
      });

      // W6.1B: fire ticket.committed scenario (PR opened).
      try {
        const company = await prisma.company.findUnique({
          where: { id: task.track.companyId },
          select: { slug: true },
        });
        if (company) {
          const { trigger } = await import('../services/scenario-scheduler.js');
          await trigger(company.slug, 'ticket.committed', {
            userId: user.id,
            vars: { userId: user.id, trackSlug: task.track.slug, levelName: '' },
          });
        }
      } catch (scErr) {
        appLogWarn(
          `scenario ticket.committed failed: ${scErr instanceof Error ? scErr.message : String(scErr)}`,
        );
      }

      // W6.2A: record ticket_history event for this submission.
      try {
        const { recordTicketEvent } = await import('../services/ticket-history.js');
        await recordTicketEvent({
          taskId: task.id,
          userId: user.id,
          kind: 'committed',
          actorId: user.id,
          note: payload.notes ?? null,
          meta: { submissionId: submission.id },
        });
      } catch (histErr) {
        appLogWarn(
          `ticket_history committed failed: ${histErr instanceof Error ? histErr.message : String(histErr)}`,
        );
      }

      // W4: award XP for submitting (guarded against duplicate writes on retry).
      // XP failure is non-fatal — submission must still succeed.
      try {
        const alreadyAwarded = await hasXPFor({
          userId: user.id,
          reason: 'task_submitted',
          refType: 'submission',
          refId: submission.id,
        });
        if (!alreadyAwarded) {
          await awardXP({
            userId: user.id,
            reason: 'task_submitted',
            refType: 'submission',
            refId: submission.id,
            submissionId: submission.id,
          });
        }
      } catch (xpErr) {
        appLogWarn(
          `xp_award_failed on submission: ${xpErr instanceof Error ? xpErr.message : String(xpErr)}`,
        );
      }

      // 5) Execute code via judge0.
      // The submission row is already created above, so a hard failure here
      // (e.g. JUDGE0_URL not configured) must surface to the client as 503
      // rather than be silently masked — otherwise users would receive a
      // 50/100 fallback "Approved" review for code that was never run.
      const exec = await executeSubmissionFiles(payload.files).catch(
        (err: unknown) => {
          if (err instanceof SubmissionExecutionUnavailable) {
            appLogWarn(`submission execution unavailable: ${err.message}`);
            throw httpErrors.serviceUnavailable(err.message);
          }
          appLogWarn(
            `judge0 execution threw: ${err instanceof Error ? err.message : String(err)}`,
          );
          return {
            combinedOutput: '',
            combinedStderr: `[judge0] execution error: ${err instanceof Error ? err.message : String(err)}`,
            exitCode: 1,
          };
        },
      );

      if (
        exec.combinedOutput ||
        exec.combinedStderr ||
        exec.exitCode !== null
      ) {
        await prisma.submission.update({
          where: { id: submission.id },
          data: {
            execOutput: exec.combinedOutput || null,
            execStderr: exec.combinedStderr || null,
            execExitCode: exec.exitCode,
          },
        });
      }

      // 6) Tech Lead review (fallback if no persona or runtime fails)
      const reviewOutcome = await runTechLeadReview({
        userId: user.id,
        companyId: task.track.companyId,
        files: payload.files,
        notes: payload.notes,
        execOutput: exec.combinedOutput,
        execStderr: exec.combinedStderr,
      }).catch((err: unknown) => {
        if (err instanceof SubmissionExecutionUnavailable) {
          appLogWarn(`persona-runtime unavailable: ${err.message}`);
          throw httpErrors.serviceUnavailable(err.message);
        }
        throw err;
      });

      // 7) Store the review
      const review = await prisma.aIReview.create({
        data: {
          submissionId: submission.id,
          personaId: reviewOutcome.personaId,
          rubric: reviewOutcome.rubric as object,
          score: reviewOutcome.score,
          verdict: reviewOutcome.verdict,
          comments: reviewOutcome.comments,
        },
      });

      // 8) Award XP
      const xpDelta = computeXpDelta(reviewOutcome.score);
      const xp = await prisma.xPLedger.create({
        data: {
          userId: user.id,
          delta: xpDelta,
          reason: 'task_submitted',
          refType: 'submission',
          refId: submission.id,
          submissionId: submission.id,
        },
      });

      // 9) Mark task as done
      await prisma.sprintTask.update({
        where: { id: task.id },
        data: { status: 'done' },
      });

      // W6.1B: fire ticket.merged scenario on Approved verdict (PR merged).
      if (reviewOutcome.verdict === 'Approved') {
        try {
          const company = await prisma.company.findUnique({
            where: { id: task.track.companyId },
            select: { slug: true },
          });
          if (company) {
            const { trigger } = await import('../services/scenario-scheduler.js');
            await trigger(company.slug, 'ticket.merged', {
              userId: user.id,
              vars: { userId: user.id, trackSlug: task.track.slug, levelName: '' },
            });
          }
        } catch (scErr) {
          appLogWarn(
            `scenario ticket.merged failed: ${scErr instanceof Error ? scErr.message : String(scErr)}`,
          );
        }
        // W6.2A: record merged event in ticket_history.
        try {
          const { recordTicketEvent } = await import('../services/ticket-history.js');
          await recordTicketEvent({
            taskId: task.id,
            userId: user.id,
            kind: 'merged',
            actorId: user.id,
            note: `Score ${reviewOutcome.score}, verdict Approved`,
            meta: { score: reviewOutcome.score, submissionId: submission.id },
          });
        } catch (histErr) {
          appLogWarn(
            `ticket_history merged failed: ${histErr instanceof Error ? histErr.message : String(histErr)}`,
          );
        }
      } else if (reviewOutcome.verdict === 'NeedsChanges' || reviewOutcome.verdict === 'Rejected') {
        // Record changes_requested event for the portfolio "received feedback" view.
        try {
          const { recordTicketEvent } = await import('../services/ticket-history.js');
          await recordTicketEvent({
            taskId: task.id,
            userId: user.id,
            kind: 'changes_requested',
            actorId: user.id,
            note: `Score ${reviewOutcome.score}, verdict ${reviewOutcome.verdict}`,
            meta: { score: reviewOutcome.score, submissionId: submission.id },
          });
        } catch (histErr) {
          appLogWarn(
            `ticket_history changes_requested failed: ${histErr instanceof Error ? histErr.message : String(histErr)}`,
          );
        }
      }

      // 10) Update sprint velocity if all tasks in the sprint are done
      try {
        await maybeUpdateSprintVelocity(task.sprintId);
      } catch (err) {
        appLogWarn(
          `velocity update failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      }

      // 11) Return the review + submission
      return reply.code(201).send({
        submission: {
          id: submission.id,
          taskId: submission.taskId,
          userId: submission.userId,
          submittedAt: submission.submittedAt,
          execOutput: exec.combinedOutput || null,
          execStderr: exec.combinedStderr || null,
          execExitCode: exec.exitCode,
        },
        review: {
          id: review.id,
          score: review.score,
          verdict: review.verdict,
          comments: review.comments,
          rubric: reviewOutcome.rubric,
          viaFallback: reviewOutcome.viaFallback,
        },
        xp: { id: xp.id, delta: xp.delta },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      appLogWarn(`POST /submissions failed: ${message}`);
      return reply.code(500).send({ error: 'Submission failed', message });
    }
  });

  // ----------------------------------------------------------------
  // GET /submissions/mine
  // ----------------------------------------------------------------
  app.get('/mine', { preHandler: app.authenticate }, async (request, reply) => {
    const authUser = request.authUser;
    if (!authUser) {
      return reply.code(401).send({ error: 'Unauthenticated' });
    }

    try {
      const user = await resolveInternalUserId(authUser.keycloakSub);
      if (!user) {
        return reply.code(401).send({ error: 'User not provisioned' });
      }

      const submissions = await prisma.submission.findMany({
        where: { userId: user.id },
        orderBy: { submittedAt: 'desc' },
        take: 50,
        include: {
          task: {
            select: {
              id: true,
              title: true,
              externalId: true,
              status: true,
              type: true,
              priority: true,
            },
          },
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
      });

      return reply.send({ submissions });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return reply.code(500).send({ error: 'Failed to load submissions', message });
    }
  });

  // ----------------------------------------------------------------
  // GET /submissions/:id
  // ----------------------------------------------------------------
  app.get<{ Params: { id: string } }>('/:id', { preHandler: app.authenticate }, async (request, reply) => {
    const authUser = request.authUser;
    if (!authUser) {
      return reply.code(401).send({ error: 'Unauthenticated' });
    }

    const { id } = request.params;
    if (!id) {
      return reply.code(400).send({ error: 'Missing submission id' });
    }

    try {
      const user = await resolveInternalUserId(authUser.keycloakSub);
      if (!user) {
        return reply.code(401).send({ error: 'User not provisioned' });
      }

      const submission = await prisma.submission.findUnique({
        where: { id },
        include: {
          task: {
            select: {
              id: true,
              title: true,
              brief: true,
              externalId: true,
              status: true,
              type: true,
              priority: true,
              dueAt: true,
              track: { select: { id: true, name: true, companyId: true } },
            },
          },
          review: true,
          user: {
            select: { id: true, name: true, email: true },
          },
        },
      });

      if (!submission) {
        return reply.code(404).send({ error: 'Submission not found' });
      }

      // Non-admins can only see their own submissions
      if (submission.userId !== user.id && user.role !== 'admin') {
        return reply.code(403).send({ error: 'Forbidden' });
      }

      return reply.send({ submission });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return reply.code(500).send({ error: 'Failed to load submission', message });
    }
  });
};

export default submissionsRoutes;
