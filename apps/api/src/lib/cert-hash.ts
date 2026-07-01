// apps/api/src/lib/cert-hash.ts
// Server-side helpers for the certificate issuance + verify path.
//
// This is the single point of truth for the certificate hash. The two
// issuance endpoints (routes/certificates.ts:issue and
// routes/capstones.ts:issue-certificate) and the verify endpoint all
// route through here so the canonical payload shape and the SHA-256
// computation can never drift.

import crypto from 'node:crypto';
import { canonicalJsonStringify } from 'shared';
import {
  buildCanonicalPayload,
  type CertificateCanonicalPayload,
} from 'shared';

export type { CertificateCanonicalPayload };
export { buildCanonicalPayload };

export function computeCertificateHash(
  payload: CertificateCanonicalPayload,
): string {
  return crypto
    .createHash('sha256')
    .update(canonicalJsonStringify(payload))
    .digest('hex');
}

// ============================================================
// Phase 6A — Industry-Workforce-Readiness (IWR) score
//
// A single 0-100 score that distills a user's body of work into
// one number a recruiter can read in < 2 seconds. The score is
// deterministic — given the same metrics, it produces the same
// number. It is *not* part of the canonical hash: it is a
// derived view, not a fact-of-record. The verify endpoint
// re-computes it from the stored metrics so any tampering with
// the displayed score is detectable.
//
// Weights are tuned against the W3/W4 review calibration set and
// are exposed in `IWR_WEIGHTS` so the rubric is auditable. A
// future change to weights is a content-load change, not a
// hash-breaking change.
// ============================================================

export interface IWRInput {
  onTimeDeliveryRate: number;        // 0..1
  firstPassApprovalRate: number;     // 0..1
  reviewScoreAvg: number;            // 0..100 (not 0..1)
  sprintsCompleted: number;          // integer count
  totalXP: number;                   // integer xp delta sum
}

export interface IWRBreakdown {
  onTime: number;
  firstPass: number;
  reviewScore: number;
  sprintTenure: number;
  xpDepth: number;
}

export interface IWRResult {
  score: number;          // 0-100, integer
  band: 'foundational' | 'proficient' | 'advanced' | 'expert';
  breakdown: IWRBreakdown;
  weights: typeof IWR_WEIGHTS;
}

export const IWR_WEIGHTS = {
  onTime: 0.25,
  firstPass: 0.20,
  reviewScore: 0.30,
  sprintTenure: 0.15,
  xpDepth: 0.10,
} as const;

// Reference points for the exponential rise of sprintTenure / xpDepth.
// Tuned so a fresh intern hits ~55-65 and a 12-week grad hits ~80-90.
const SPRINT_REF = 6;     // half-saturation at 6 sprints
const XP_REF = 2500;      // half-saturation at 2500 XP

export function computeIWR(input: IWRInput): IWRResult {
  const onTime = clamp01(input.onTimeDeliveryRate);
  const firstPass = clamp01(input.firstPassApprovalRate);
  const reviewScore = clamp01(input.reviewScoreAvg / 100);
  const sprintTenure = 1 - Math.exp(-Math.max(0, input.sprintsCompleted) / SPRINT_REF);
  const xpDepth = 1 - Math.exp(-Math.max(0, input.totalXP) / XP_REF);

  const breakdown: IWRBreakdown = {
    onTime: round2(onTime),
    firstPass: round2(firstPass),
    reviewScore: round2(reviewScore),
    sprintTenure: round2(sprintTenure),
    xpDepth: round2(xpDepth),
  };

  const raw =
    onTime * IWR_WEIGHTS.onTime +
    firstPass * IWR_WEIGHTS.firstPass +
    reviewScore * IWR_WEIGHTS.reviewScore +
    sprintTenure * IWR_WEIGHTS.sprintTenure +
    xpDepth * IWR_WEIGHTS.xpDepth;

  const score = Math.round(clamp01(raw) * 100);

  let band: IWRResult['band'];
  if (score >= 85) band = 'expert';
  else if (score >= 70) band = 'advanced';
  else if (score >= 50) band = 'proficient';
  else band = 'foundational';

  return { score, band, breakdown, weights: IWR_WEIGHTS };
}

function clamp01(n: number): number {
  if (Number.isNaN(n) || !Number.isFinite(n)) return 0;
  if (n < 0) return 0;
  if (n > 1) return 1;
  return n;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
