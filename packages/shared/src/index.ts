// packages/shared/src/index.ts
// Cross-cutting types, enums, zod schemas

import { z } from 'zod';

// ============================================================
// Common types
// ============================================================

export const cuidSchema = z.string().regex(/^c[a-z0-9]{24}$/, 'Invalid cuid');
export const emailSchema = z.string().email();
export const urlSchema = z.string().url();

// ============================================================
// Enums
// ============================================================

export const UserRole = ['student', 'admin'] as const;
export type UserRoleType = (typeof UserRole)[number];

export const SeniorityName = ['intern', 'junior', 'mid', 'senior', 'lead'] as const;
export type SeniorityNameType = (typeof SeniorityName)[number];

export const PersonaKind = [
  'manager',
  'tech_lead',
  'interviewer',
  'colleague',
  'client',
  'hr',
  'recruiter',
  'compliance_officer',
  'pm',
  'peer',
  'partner',
  'brand_lead',
] as const;
export type PersonaKindType = (typeof PersonaKind)[number];

export const TaskType = ['Bug', 'Feature', 'Research', 'Improvement'] as const;
export type TaskTypeType = (typeof TaskType)[number];

export const TaskPriority = ['P0', 'P1', 'P2', 'P3'] as const;
export type TaskPriorityType = (typeof TaskPriority)[number];

export const TaskStatus = ['todo', 'in_progress', 'in_review', 'done', 'blocked'] as const;
export type TaskStatusType = (typeof TaskStatus)[number];

export const ApplicationStatus = ['applied', 'interviewing', 'hired', 'rejected', 'withdrawn'] as const;
export type ApplicationStatusType = (typeof ApplicationStatus)[number];

export const ReviewVerdict = z.enum(['Approved', 'NeedsChanges', 'Rejected']);
export type ReviewVerdictType = z.infer<typeof ReviewVerdict>;

export const CapstoneTier = z.enum(['pass', 'merit', 'distinction']);
export type CapstoneTierType = z.infer<typeof CapstoneTier>;

// ============================================================
// Submission schema (used by the iframe submit bridge)
// ============================================================

export const SubmissionFileSchema = z.object({
  path: z.string().min(1),
  content: z.string(),
});
export type SubmissionFile = z.infer<typeof SubmissionFileSchema>;

export const SubmissionPayloadSchema = z.object({
  taskId: cuidSchema,
  files: z.array(SubmissionFileSchema).min(1),
  notes: z.string().optional(),
});
export type SubmissionPayload = z.infer<typeof SubmissionPayloadSchema>;

// ============================================================
// Iframe postMessage contracts
// ============================================================

export const WorkspaceMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ready') }),
  z.object({ type: z.literal('filesChanged'), payload: z.array(SubmissionFileSchema) }),
  z.object({ type: z.literal('submit'), payload: SubmissionPayloadSchema }),
  z.object({ type: z.literal('saveDraft'), payload: z.array(SubmissionFileSchema) }),
  z.object({ type: z.literal('error'), payload: z.object({ message: z.string() }) }),
]);

export const ParentMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('loadFiles'), payload: z.array(SubmissionFileSchema) }),
  z.object({ type: z.literal('submitAccepted'), payload: z.object({ submissionId: cuidSchema }) }),
  z.object({ type: z.literal('submitRejected'), payload: z.object({ reason: z.string() }) }),
  z.object({ type: z.literal('reviewReady'), payload: z.object({ reviewId: cuidSchema, score: z.number(), verdict: ReviewVerdict, comments: z.string() }) }),
]);

export type WorkspaceMessage = z.infer<typeof WorkspaceMessageSchema>;
export type ParentMessage = z.infer<typeof ParentMessageSchema>;

// ============================================================
// Persona Runtime API contracts
// ============================================================

export const PersonaMessageRequestSchema = z.object({
  userId: cuidSchema,
  content: z.string().min(1),
  context: z.record(z.unknown()).optional(),
  threadId: cuidSchema.optional(),
});
export type PersonaMessageRequest = z.infer<typeof PersonaMessageRequestSchema>;

export const PersonaMessageResponseSchema = z.object({
  reply: z.string(),
  usage: z.object({ tokensIn: z.number(), tokensOut: z.number() }),
  sessionId: z.string(),
  threadId: cuidSchema,
});
export type PersonaMessageResponse = z.infer<typeof PersonaMessageResponseSchema>;

export const PersonaReviewRequestSchema = z.object({
  userId: cuidSchema,
  artifact: z.object({
    files: z.array(SubmissionFileSchema),
    notes: z.string().optional(),
    type: z.string(),
    execOutput: z.string().optional(),
    execStderr: z.string().optional(),
  }),
  rubric: z.record(z.number()).optional(),
});
export type PersonaReviewRequest = z.infer<typeof PersonaReviewRequestSchema>;

export const PersonaReviewResponseSchema = z.object({
  score: z.number().min(0).max(100),
  rubric: z.record(z.number()),
  verdict: ReviewVerdict,
  comments: z.string(),
  usage: z.object({ tokensIn: z.number(), tokensOut: z.number() }),
});
export type PersonaReviewResponse = z.infer<typeof PersonaReviewResponseSchema>;

// ============================================================
// Standards Map — 5 content validation gates
// ============================================================

export const ContentValidationGates = [
  'task_language_matches_mnc',
  'standards_referenced_are_mnc_real',
  'voice_matches_company_type',
  'fresher_would_encounter_this',
  'difficulty_calibrated_to_seniority',
] as const;
export type ContentValidationGate = (typeof ContentValidationGates)[number];

export const ContentValidationResultSchema = z.object({
  file: z.string(),
  gate: z.string(),
  passed: z.boolean(),
  message: z.string(),
});
export type ContentValidationResult = z.infer<typeof ContentValidationResultSchema>;

// ============================================================
// Certificate hash payload
// ============================================================

export const CertificateMetricsSchema = z.object({
  onTimeDeliveryRate: z.number().min(0).max(1),
  firstPassApprovalRate: z.number().min(0).max(1),
  reviewScoreAverage: z.number().min(0).max(100),
  sprintVelocityAvg: z.number(),
  totalSubmissions: z.number(),
  sprintsCompleted: z.number(),
  crisisResponseScore: z.number().nullable(),
});
export type CertificateMetrics = z.infer<typeof CertificateMetricsSchema>;

export const CertificatePayloadSchema = z.object({
  userId: cuidSchema,
  userName: z.string(),
  role: z.string(),
  company: z.string(),
  level: z.string(),
  durationWeeks: z.number(),
  startedAt: z.string(),
  endedAt: z.string(),
  metrics: CertificateMetricsSchema,
  capstoneTitle: z.string(),
  capstoneTier: CapstoneTier,
  issuedAt: z.string(),
});
export type CertificatePayload = z.infer<typeof CertificatePayloadSchema>;

// ============================================================
// Constants
// ============================================================

export const XP_REWARDS = {
  TASK_SUBMITTED: 10,
  TASK_APPROVED_FIRST_PASS: 50,
  TASK_APPROVED_AFTER_REWORK: 30,
  SPRINT_COMPLETED: 100,
  PROMOTION_PASSED: 500,
  CAPSTONE_PASSED: 300,
  CAPSTONE_DISTINCTION: 500,
  MENTOR_REVIEW: 75,
  CROSS_FUNCTIONAL: 50,
  CRISIS_RESOLVED: 200,
} as const;

export const XP_PENALTIES = {
  LATE_SUBMISSION: -25,
  REJECTED_SUBMISSION: -10,
} as const;

export const DEFAULT_SPRINT_LENGTH_DAYS = 14; // 2 weeks
export const DEFAULT_SPRINT_TASKS = 5;

export const ON_TIME_DELIVERY_THRESHOLD_FOR_PROMOTION = 0.7;
export const ON_TIME_DELIVERY_THRESHOLD_FOR_MERIT = 0.8;

// ============================================================
// Hashing utility (canonical JSON → SHA-256)
// ============================================================

export function canonicalJsonStringify(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number' || typeof value === 'boolean') return JSON.stringify(value);
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (Array.isArray(value)) {
    return '[' + value.map(canonicalJsonStringify).join(',') + ']';
  }
  // Plain object — sort keys for determinism
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return (
    '{' +
    keys
      .map((k) => JSON.stringify(k) + ':' + canonicalJsonStringify(obj[k]))
      .join(',') +
    '}'
  );
}

// ============================================================
// Certificate canonical-payload + hashing
// Used by both apps/api/src/routes/certificates.ts and
// apps/api/src/routes/capstones.ts so the two issuance paths
// produce identical hashes. Drift between them was the root
// cause of the W6 hash_mismatch bug on /verify.
//
// `buildCanonicalPayload` lives here (pure, no Node deps) so the
// payload shape is shared across the codebase. `computeCertificateHash`
// is intentionally NOT re-exported — it requires `node:crypto` and is
// only relevant on the server (apps/api). Both issuance paths in
// apps/api import it from a single helper, so they stay in lockstep.
// ============================================================

export interface CertificateCanonicalPayload {
  userId: string;
  assignmentId: string;
  trackId: string;
  levelId: string;
  companyId: string;
  capstoneId: string;
  tier: string;
  metrics: unknown;
  issuedAt: string; // ISO-8601, UTC
}

export function buildCanonicalPayload(args: {
  userId: string;
  assignmentId: string;
  trackId: string;
  levelId: string;
  companyId: string;
  capstoneId: string;
  tier: string;
  metrics: unknown;
  issuedAt: Date;
}): CertificateCanonicalPayload {
  return {
    userId: args.userId,
    assignmentId: args.assignmentId,
    trackId: args.trackId,
    levelId: args.levelId,
    companyId: args.companyId,
    capstoneId: args.capstoneId,
    tier: args.tier,
    metrics: args.metrics,
    issuedAt: args.issuedAt.toISOString(),
  };
}
