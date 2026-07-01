// apps/persona-runtime/src/routes/review.ts
// POST /persona/review/:personaId — submission review.
//
// The tech-lead (or domain lead) persona reviews a piece of student work
// (PR, design file, doc, etc.) and returns a rubric + verdict + comments.
// Used in W4-W5 for code review / design review / doc review.

import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma, Prisma, awardXP, hasXPFor } from 'db';
import { getLLMClient } from '../llm/vendor.js';
import { assemblePersonaPrompt } from '../prompts/assemble.js';
import type { ReviewVerdict } from 'db';

const ReviewBody = z.object({
  submissionId: z.string().min(1),
});

interface ReviewResponse {
  reviewId: string;
  score: number;             // 0-100
  verdict: ReviewVerdict;
  comments: string;
  rubric: Record<string, number>;
  tokensIn: number;
  tokensOut: number;
}

const reviewRoutes: FastifyPluginAsync = async (app) => {
  app.post('/review/:personaId', async (request, reply) => {
    const { personaId } = request.params as { personaId: string };
    const parsed = ReviewBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_body', detail: parsed.error.format() });
    }
    const { submissionId } = parsed.data;

    const persona = await prisma.persona.findUnique({ where: { id: personaId } });
    if (!persona) return reply.code(404).send({ error: 'persona_not_found' });

    const submission = await prisma.submission.findUnique({
      where: { id: submissionId },
      include: { task: { include: { track: true } } },
    });
    if (!submission) return reply.code(404).send({ error: 'submission_not_found' });

    // Idempotent: if a review already exists, return it.
    const existing = await prisma.aIReview.findUnique({ where: { submissionId } });
    if (existing) {
      return reply.send({
        reviewId: existing.id,
        score: existing.score,
        verdict: existing.verdict,
        comments: existing.comments,
        rubric: existing.rubric as Record<string, number>,
        tokensIn: existing.llmTokensIn ?? 0,
        tokensOut: existing.llmTokensOut ?? 0,
      });
    }

    const rubricAxes = pickRubricForTrack(submission.task.track.slug);
    const submissionContent = [
      submission.notes ?? '',
      ...Object.values((submission.files ?? {}) as Record<string, string>).slice(0, 5),
    ].join('\n\n---\n\n');
    const { system, messages } = await assemblePersonaPrompt({
      userId: submission.userId,
      personaId,
      perCallContext: {
        taskTitle: submission.task.title,
        taskKind: submission.task.type,
        taskDescription: submission.task.brief,
        submissionType: 'code',
        submissionContent,
        rubricAxes,
      },
      history: [
        {
          role: 'user',
          content:
            `Review this submission for the task "${submission.task.title}".\n` +
            `Rubric axes: ${rubricAxes.join(', ')} (each 0-5).\n` +
            `Return STRICT JSON: {"rubric": {<axis>: <int 0-5>}, "score": <0-100 int>, "verdict": "approve"|"request_changes"|"reject", "comments": "<2-4 sentences in your voice>"}.\n` +
            `No prose outside the JSON. No markdown fences.`,
        },
      ],
    });
    const llm = await getLLMClient();
    const res = await llm.chat(
      [{ role: 'system', content: system }, ...messages],
      { temperature: 0.35, maxTokens: 600, model: persona.llmModel }
    );

    let parsedReview: { rubric: Record<string, number>; score: number; verdict: string; comments: string };
    try {
      parsedReview = JSON.parse(res.content);
    } catch {
      return reply.code(502).send({ error: 'review_parse_failed', raw: res.content });
    }
    // Normalize LLM verdict strings to the DB enum.
    const verdictMap: Record<string, ReviewVerdict> = {
      approve: 'Approved',
      approved: 'Approved',
      request_changes: 'NeedsChanges',
      changes_requested: 'NeedsChanges',
      needs_changes: 'NeedsChanges',
      reject: 'Rejected',
      rejected: 'Rejected',
    };
    parsedReview.verdict = verdictMap[parsedReview.verdict] ?? 'NeedsChanges';

    const saved = await prisma.aIReview.create({
      data: {
        submissionId,
        personaId,
        rubric: parsedReview.rubric as Prisma.InputJsonValue,
        score: parsedReview.score,
        verdict: parsedReview.verdict as ReviewVerdict,
        comments: parsedReview.comments,
        llmTokensIn: res.usage.tokensIn,
        llmTokensOut: res.usage.tokensOut,
      },
    });

    // W4: award XP based on the verdict. First-pass = +25; after-rework = +15.
    // We detect "after rework" by counting prior reviews for this submission.
    // On this code path `existing` was null (we returned early), so the only
    // other review rows are from earlier submissions of the same task.
    // Simpler signal: check for any earlier review on the same task by this user.
    try {
      if (saved.verdict === 'Approved') {
        const priorReviews = await prisma.aIReview.count({
          where: {
            submission: { userId: submission.userId, taskId: submission.taskId },
            NOT: { id: saved.id },
          },
        });
        const reason =
          priorReviews > 0 ? 'task_approved_after_rework' : 'task_approved_first_pass';
        const alreadyAwarded = await hasXPFor({
          userId: submission.userId,
          reason,
          refType: 'submission',
          refId: saved.id,
        });
        if (!alreadyAwarded) {
          await awardXP({
            userId: submission.userId,
            reason,
            refType: 'submission',
            refId: saved.id,
            submissionId,
          });
        }
      } else if (saved.verdict === 'Rejected') {
        const alreadyAwarded = await hasXPFor({
          userId: submission.userId,
          reason: 'rejected_submission_penalty',
          refType: 'submission',
          refId: saved.id,
        });
        if (!alreadyAwarded) {
          await awardXP({
            userId: submission.userId,
            reason: 'rejected_submission_penalty',
            refType: 'submission',
            refId: saved.id,
            submissionId,
          });
        }
      }
    } catch (xpErr) {
      // XP failure must not block the review response — log and move on.
      request.log.warn({ err: xpErr, submissionId }, 'xp_award_failed');
    }

    const response: ReviewResponse = {
      reviewId: saved.id,
      score: saved.score,
      verdict: saved.verdict,
      comments: saved.comments,
      rubric: parsedReview.rubric,
      tokensIn: res.usage.tokensIn,
      tokensOut: res.usage.tokensOut,
    };
    return reply.send(response);
  });
};

function pickRubricForTrack(trackSlug: string): string[] {
  switch (trackSlug) {
    case 'backend':
    case 'fullstack':
      return ['correctness', 'codeQuality', 'tests', 'docs', 'performance'];
    case 'frontend':
      return ['correctness', 'a11y', 'codeQuality', 'tests', 'visualFidelity'];
    case 'ai-ml':
    case 'data-science':
      return ['correctness', 'methodology', 'evaluation', 'docs', 'reproducibility'];
    case 'devops':
      return ['correctness', 'reliability', 'security', 'docs', 'observability'];
    case 'cybersecurity':
      return ['correctness', 'threatModel', 'remediation', 'docs', 'reproducibility'];
    case 'ui-ux':
      return ['userEmpathy', 'visualCraft', 'a11y', 'consistency', 'rationale'];
    case 'content':
      return ['clarity', 'accuracy', 'voice', 'structure', 'originality'];
    case 'product':
      return ['userInsight', 'prioritisation', 'metrics', 'alignment', 'feasibility'];
    case 'business-analyst':
    case 'consulting':
      return ['problemFraming', 'analysis', 'structure', 'recommendation', 'communication'];
    case 'marketing':
      return ['positioning', 'channelFit', 'creativity', 'measurement', 'execution'];
    case 'finance':
      return ['accuracy', 'assumptions', 'structure', 'insight', 'communication'];
    case 'hr':
      return ['policy', 'empathy', 'fairness', 'documentation', 'execution'];
    case 'customer-support':
      return ['accuracy', 'tone', 'resolution', 'escalation', 'documentation'];
    default:
      return ['correctness', 'quality', 'docs', 'effort'];
  }
}

export default reviewRoutes;
