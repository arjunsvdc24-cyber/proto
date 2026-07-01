// apps/persona-runtime/src/assistant/iwr-log.ts
// Independent Work Ratio (IWR) tracking.
//
// Every Co-Pilot call is logged. For each submission, we count how many
// Co-Pilot calls happened in the 24h before the submission was created.
// If zero, the submission is "independent". Otherwise it's "assisted".
//
// The aggregate IWR (0.0 - 1.0) lives on the Certificate. It's a public
// signal that says: "this person's work was mostly their own."

import { prisma } from 'db';

export interface IWRComputeResult {
  iwr: number;
  assistLevel: 'independent' | 'assisted';
  assistCount: number;
}

const ASSIST_WINDOW_HOURS = 24;

/**
 * Persist a single Co-Pilot call. This is what gets counted later when
 * computing the user's IWR for a submission.
 */
export async function logAssistCall(
  userId: string,
  prompt: string,
  response: string,
  options?: { submissionId?: string; sprintOrdinal?: number }
): Promise<void> {
  await prisma.submissionAssistLog.create({
    data: {
      userId,
      submissionId: options?.submissionId ?? null,
      sprintOrdinal: options?.sprintOrdinal ?? null,
      prompt,
      response,
    },
  });
}

/**
 * Compute IWR for a submission: count of assist logs in the 24h before
 * the submission's submittedAt. assistLevel is "independent" iff 0.
 *
 * iwr formula: 1.0 - min(assists / 5, 1.0)
 * 5 calls in 24h ≈ heavy co-pilot usage; clamps to IWR 0.0.
 */
export async function computeSubmissionIWR(
  userId: string,
  submissionId: string
): Promise<IWRComputeResult> {
  const submission = await prisma.submission.findUnique({
    where: { id: submissionId },
    select: { submittedAt: true },
  });
  if (!submission) {
    return { iwr: 1.0, assistLevel: 'independent', assistCount: 0 };
  }

  const windowStart = new Date(submission.submittedAt.getTime() - ASSIST_WINDOW_HOURS * 3_600_000);
  const assistCount = await prisma.submissionAssistLog.count({
    where: {
      userId,
      createdAt: { gte: windowStart, lte: submission.submittedAt },
    },
  });

  const iwr = Math.max(0, 1.0 - assistCount / 5);
  const assistLevel: 'independent' | 'assisted' = assistCount === 0 ? 'independent' : 'assisted';

  return { iwr, assistLevel, assistCount };
}

/**
 * Aggregate IWR for a user's whole certificate — average across all their
 * submissions, weighted by completion. Called when the cert is issued.
 */
export async function computeCertificateIWR(userId: string): Promise<number> {
  const submissions = await prisma.submission.findMany({
    where: { userId },
    select: { id: true },
  });
  if (submissions.length === 0) return 1.0;

  let total = 0;
  for (const s of submissions) {
    const { iwr } = await computeSubmissionIWR(userId, s.id);
    total += iwr;
  }
  return Math.round((total / submissions.length) * 100) / 100;
}