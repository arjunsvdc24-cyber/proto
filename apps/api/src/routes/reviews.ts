// apps/api/src/routes/reviews.ts
// AI reviews surfaced to web (week 4)
//
// GET /reviews/:id — fetch a single AI review. The :id may be either:
//   - the AIReview.id (cuid), or
//   - the submissionId (since reviews are 1:1 with submissions)
//
// We try AIReview.id first; if no match, fall back to submissionId.
// The response is the review shape the RecruiterPage / SubmissionDetail
// components expect.

import type { FastifyPluginAsync } from 'fastify';
import { prisma } from 'db';

const reviewsRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Params: { id: string } }>('/:id', async (request, reply) => {
    const { id } = request.params;

    // Helper to attach the persona + submission task view to a review
    // without repeating the same nested-select block twice. SprintTask has
    // its own `track` field (and Sprint does not), so the company/track
    // name comes from task.track, not task.sprint.track.
    const includeShape = {
      persona: {
        select: {
          id: true,
          kind: true,
          name: true,
          voicePresetKey: true,
        },
      },
      submission: {
        select: {
          id: true,
          taskId: true,
          userId: true,
          submittedAt: true,
          execExitCode: true,
          task: {
            select: {
              id: true,
              externalId: true,
              title: true,
              track: { select: { name: true, company: { select: { name: true } } } },
              sprint: {
                select: {
                  ordinal: true,
                  assignment: { select: { id: true, userId: true } },
                },
              },
            },
          },
        },
      },
    } as const;

    // 1) Try the AIReview id first.
    let review = await prisma.aIReview.findUnique({
      where: { id },
      include: includeShape,
    });

    // 2) Fall back to submissionId (1:1 with AIReview).
    if (!review) {
      review = await prisma.aIReview.findUnique({
        where: { submissionId: id },
        include: includeShape,
      });
    }

    if (!review) {
      return reply.code(404).send({ error: 'review_not_found' });
    }

    return reply.send({
      review: {
        id: review.id,
        score: review.score,
        verdict: review.verdict,
        comments: review.comments,
        rubric: review.rubric,
        llmTokensIn: review.llmTokensIn,
        llmTokensOut: review.llmTokensOut,
        createdAt: review.createdAt,
        persona: review.persona,
        submission: {
          id: review.submission.id,
          submittedAt: review.submission.submittedAt,
          execExitCode: review.submission.execExitCode,
          task: review.submission.task
            ? {
                id: review.submission.task.id,
                externalId: review.submission.task.externalId,
                title: review.submission.task.title,
                // SprintTask.track is the direct relation; Sprint doesn't
                // have a track, so we read track/company from the task.
                track: review.submission.task.track?.name ?? null,
                company: review.submission.task.track?.company?.name ?? null,
                sprintOrdinal: review.submission.task.sprint?.ordinal ?? null,
                assignmentId: review.submission.task.sprint?.assignment?.id ?? null,
                userId: review.submission.task.sprint?.assignment?.userId ?? null,
              }
            : null,
        },
      },
    });
  });
};

export default reviewsRoutes;
