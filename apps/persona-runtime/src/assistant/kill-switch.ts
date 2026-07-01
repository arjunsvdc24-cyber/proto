// apps/persona-runtime/src/assistant/kill-switch.ts
// Refuses assistant calls during active promotion interviews or capstones.
// This is the B2 piece: the AI cannot help you cheat on the things that matter.

import { prisma } from 'db';

export interface KillSwitchResult {
  blocked: boolean;
  reason?: 'promotion_interview' | 'capstone';
  message?: string;
}

/**
 * Check whether the AI Co-Pilot should be unavailable for this user right now.
 *
 * Rationale: the whole point of the Co-Pilot is to teach, not to do the work.
 * During a promotion interview or capstone, doing the work IS the test.
 * Allowing Co-Pilot help would invalidate the signal.
 *
 * Heuristics (the schema doesn't have an explicit `status` enum for these):
 *   - PromotionInterview: `decision === 'pending'` (interview recorded but not decided)
 *   - Capstone: `submissionId IS NULL` (capstone not yet submitted for review)
 */
export async function isAssistantBlocked(userId: string): Promise<KillSwitchResult> {
  const activeInterview = await prisma.promotionInterview.findFirst({
    where: {
      userId,
      decision: 'pending',
    },
    select: { id: true },
  });
  if (activeInterview) {
    return {
      blocked: true,
      reason: 'promotion_interview',
      message:
        'The AI Co-Pilot is unavailable during your promotion interview. This is by design — verifying you can do the work independently is the whole point.',
    };
  }

  const activeCapstone = await prisma.capstone.findFirst({
    where: {
      assignment: {
        userId,
        status: 'active',
      },
      submissionId: null,
    },
    select: { id: true },
  });
  if (activeCapstone) {
    return {
      blocked: true,
      reason: 'capstone',
      message:
        'The AI Co-Pilot is unavailable during capstone work. Your capstone must be completed independently — this is what makes the certificate meaningful.',
    };
  }

  return { blocked: false };
}