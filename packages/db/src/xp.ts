// packages/db/src/xp.ts
// Shared XP ledger helpers.
//
// Schema (packages/db/prisma/schema.prisma):
//   model XPLedger {
//     id           String   @id @default(cuid())
//     userId       String
//     delta        Int      // positive or negative
//     reason       XPReason // enum
//     refType      String?  // e.g. "submission", "sprint", "promotion"
//     refId        String?  // foreign key string
//     submissionId String?
//     createdAt    DateTime @default(now())
//   }
//
// All XP writes across the app funnel through awardXP() so amounts and
// enum values stay aligned with STATUS.md.

import { prisma } from './index.js';
import { XPReason } from '@prisma/client';

export const XP_DELTAS = {
  task_submitted: 5,
  task_approved_first_pass: 25,
  task_approved_after_rework: 15,
  sprint_completed: 50,
  promotion_passed: 200,
  crisis_resolved: 30,
  mentor_review: 5,
  cross_functional_collaboration: 10,
  late_submission_penalty: -10,
  rejected_submission_penalty: -15,
  capstone_passed: 500,
  capstone_distinction: 250,
} as const satisfies Record<XPReason, number>;

export type AwardXPOpts = {
  userId: string;
  reason: XPReason;
  refType?: string;
  refId?: string;
  submissionId?: string;
};

/**
 * Award XP and return the created row's id. Throws on Prisma error so callers
 * see the failure loudly.
 */
export async function awardXP(opts: AwardXPOpts): Promise<string> {
  const row = await prisma.xPLedger.create({
    data: {
      userId: opts.userId,
      reason: opts.reason,
      delta: XP_DELTAS[opts.reason],
      refType: opts.refType,
      refId: opts.refId,
      submissionId: opts.submissionId,
    },
    select: { id: true },
  });
  return row.id;
}

/**
 * True iff a row already exists for (userId, reason, refType, refId).
 * Use as a guard before awarding — prevents double-counting on retries.
 */
export async function hasXPFor(opts: {
  userId: string;
  reason: XPReason;
  refType?: string;
  refId?: string;
}): Promise<boolean> {
  const count = await prisma.xPLedger.count({
    where: {
      userId: opts.userId,
      reason: opts.reason,
      refType: opts.refType,
      refId: opts.refId,
    },
  });
  return count > 0;
}

/**
 * Sum of all deltas for a user. Surfaces total XP on portfolio / profile.
 */
export async function totalXPForUser(userId: string): Promise<number> {
  const agg = await prisma.xPLedger.aggregate({
    where: { userId },
    _sum: { delta: true },
  });
  return agg._sum.delta ?? 0;
}
