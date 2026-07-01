// apps/api/src/services/control-failure.ts
//
// W7A.1-4: stub the firing site for the `ticket.control_failure` scenario.
//
// Why this exists separately from scenario-scheduler.ts:
//   - control-failure is a domain event (a regulated ticket was deployed
//     without a 3-person sign-off, a control test failed, etc.) and the
//     scheduler just consumes it.
//   - This module is the single entry point so callers don't have to
//     construct the ctx object correctly.
//   - The actual dispatch is the same as any other trigger() call; we
//     just centralize the policy.

import { trigger } from './scenario-scheduler';

export interface ControlFailureInput {
  companySlug: string;
  ticketId: string;
  userId: string;
  trackSlug?: string;
  levelName?: string;
  reason: string; // human-readable, e.g. "missing 3-person sign-off"
  detectedBy: 'pre-deploy-gate' | 'internal-audit' | 'compliance-officer' | 'system';
}

/**
 * Fire the `ticket.control_failure` scenario for a company.
 *
 * Returns the same shape as trigger(): { fired, effects }.
 * Currently a no-op (the trigger is in the union but no scenarios have
 * been authored for it yet — that's the next W7A.2 task). This stub exists
 * so callers can wire up the firing site safely: typecheck passes, the
 * call site is real, and when scenarios are added they will fire
 * without further code changes.
 */
export async function failControl(input: ControlFailureInput) {
  return trigger(input.companySlug, 'ticket.control_failure', {
    userId: input.userId,
    trackSlug: input.trackSlug,
    levelName: input.levelName,
    vars: {
      ticketId: input.ticketId,
      reason: input.reason,
      detectedBy: input.detectedBy,
    },
  });
}
