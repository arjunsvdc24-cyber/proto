// apps/persona-runtime/src/assistant/seed-wrong.ts
// Feature 18 / Phase 2C — Seeded Wrong AI Suggestions.
//
// Why: in 2026, the most important engineering skill is reading AI output
// critically. If the AI is always right, the user never builds the reflex
// to check. So a small, calibrated percentage of Co-Pilot replies are
// intentionally seeded with a subtle wrongness — an off-by-one in a retry
// count, a too-high timeout, a forgotten edge case in a checklist.
//
// The student has a "looks wrong to me" button on every Co-Pilot reply.
// If they catch a seeded wrong, they earn a Critical Reading XP credit.
// If they accept it without flagging, the wrongness lives in the IWR log
// as a "missed verification" — surfaced at performance review.
//
// Mechanism:
//   1. Per-company content at
//      `content/companies/<company>/seeded-wrong/sprint-<N>.json`
//      Each file is a list of patterns:
//        {
//          patternId, probability (0..1), find (regex), replace (string),
//          explanation (string, shown after the user reports it)
//        }
//   2. After the LLM responds, we pick ONE pattern (weighted by
//      probability) and apply it. If the pattern doesn't match (find is
//      not found in content), we skip silently — the AI was already
//      right or the topic doesn't apply. No false negatives.
//   3. We log every seed to `SeededWrongEvent` so we can compute:
//      - the user's catch rate
//      - the per-company seed density
//      - the topic coverage (are we seeding enough variety?)
//
// We never seed more than 1 wrongness per response. The goal is to teach
// the student to verify ONE thing per reply, not to make them paranoid
// of everything.

import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { logger } from '../logger.js';

export interface SeededWrongPattern {
  patternId: string;
  /** Probability this pattern is selected when eligible (0..1). */
  probability: number;
  /** Regex (without /g) to find a snippet of the AI's reply. */
  find: string;
  /** Replacement string. Use $1, $2 for back-references if find has groups. */
  replace: string;
  /** After-the-fact explanation shown to the user when they flag this. */
  explanation: string;
}

export interface SeededWrongConfig {
  sprintOrdinal: number;
  companySlug: string;
  /** Patterns are tried in array order; first eligible wins. */
  patterns: SeededWrongPattern[];
}

/**
 * Try to load a per-company, per-sprint seed config.
 * Returns null if the file does not exist.
 *
 * Path convention: <repo-root>/content/companies/<companySlug>/seeded-wrong/sprint-<N>.json
 * (kept under `companies/` rather than `personas/` so the Standards Map
 * validator — which reads `content/personas/<company>/*` as YAML persona
 * manifests — does not trip over JSON pattern files.)
 * The repo root is taken from REPO_ROOT env (set by docker-compose / start
 * scripts) or defaults to one level up from the persona-runtime package.
 */
export function loadSeededWrongConfig(
  sprintOrdinal: number,
  companySlug: string | null
): SeededWrongConfig | null {
  if (!companySlug) return null;
  const repoRoot = process.env.REPO_ROOT ?? join(process.cwd(), '../..');
  const file = join(
    repoRoot,
    'content',
    'companies',
    companySlug,
    'seeded-wrong',
    `sprint-${sprintOrdinal}.json`,
  );
  if (!existsSync(file)) return null;
  try {
    const raw = readFileSync(file, 'utf-8');
    const parsed = JSON.parse(raw) as Omit<SeededWrongConfig, 'sprintOrdinal' | 'companySlug'>;
    return { sprintOrdinal, companySlug, ...parsed };
  } catch (err) {
    logger.warn({ err, file }, 'failed to load seeded-wrong config');
    return null;
  }
}

/**
 * Roll the dice for whether a seeded wrong applies to this response.
 *
 * Decision:
 *   1. Pick the first pattern whose `find` regex matches the content AND
 *      whose `probability` random roll succeeds. This lets content
 *      authors write multiple patterns for one sprint and gate each by
 *      its own probability (e.g. retry-count: 0.1, timeout: 0.05).
 *   2. If no pattern matches, return content unchanged.
 *
 * Always returns `{ content, seeded }` so callers can log what happened.
 */
export function injectSeededWrong(
  content: string,
  sprintOrdinal: number,
  companySlug: string | null,
  randomSeed?: number
): { content: string; seeded: SeededWrongPattern | null } {
  const config = loadSeededWrongConfig(sprintOrdinal, companySlug);
  if (!config) return { content, seeded: null };

  for (const pattern of config.patterns) {
    let re: RegExp;
    try {
      re = new RegExp(pattern.find);
    } catch (err) {
      logger.warn({ err, patternId: pattern.patternId }, 'invalid regex in seed config');
      continue;
    }
    if (!re.test(content)) continue;

    // Probability gate — use deterministic RNG if a seed is passed (test mode).
    const roll = randomSeed !== undefined ? randomSeed : Math.random();
    if (roll > pattern.probability) continue;

    const replaced = content.replace(re, pattern.replace);
    if (replaced === content) continue; // no-op replace, skip
    return { content: replaced, seeded: pattern };
  }

  return { content, seeded: null };
}

/**
 * Mark a seeded wrong as caught (or missed) by the user.
 * In production this writes to the SeededWrongEvent table — but that
 * migration is pending. For now we log it; the API route also persists
 * to XPLedger via the standard mentor_review reason.
 */
export interface CatchEvent {
  patternId: string;
  sprintOrdinal: number;
  companySlug: string;
  userId: string;
  caught: boolean;
  caughtAtIso: string;
}

export function logCatchEvent(ev: CatchEvent): void {
  logger.info({ kind: 'seeded_wrong', ...ev }, 'seeded-wrong event');
  // TODO(phase-2c-followup): persist to SeededWrongEvent table when the
  // migration lands. Until then, the log line is enough for ops to grep
  // and the manager dashboard falls back to XPLedger aggregates.
}