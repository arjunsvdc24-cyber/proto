// apps/api/src/lib/recruiter-ranking.ts
// Pure scoring function for recruiter search results.
// Deterministic, no I/O, easy to unit-test.

export interface CandidateInput {
  /** Skills on the candidate's profile. */
  skills: string[];
  /** Track slugs the candidate is interested in. */
  trackPreferences: string[];
  /** The candidate's most recent certificate, or null if they have none. */
  latestCert: {
    tier: 'pass' | 'merit' | 'distinction' | string;
    track: string;
    level: string;
    issuedAt: Date;
  } | null;
}

export interface RankingQuery {
  /** Optional skill substring filter (lowercased). */
  skill?: string;
  /** Optional track-slug filter. */
  track?: string;
  /** Optional tier filter (only return candidates with a cert at this tier or higher). */
  tier?: 'pass' | 'merit' | 'distinction';
  /** Optional minimum score threshold (0-100). Candidates below this are dropped. */
  minScore?: number;
}

const TIER_RANK: Record<string, number> = {
  pass: 1,
  merit: 2,
  distinction: 3,
};

/** Lower-bound, deterministic, 0-100 score. */
export function scoreCandidate(c: CandidateInput, q: RankingQuery = {}): number {
  let score = 0;

  // +20 for having any cert (proves the platform pipeline works end-to-end)
  if (c.latestCert) {
    score += 20;
    // +0..30 from tier
    const tierScore = (TIER_RANK[c.latestCert.tier] ?? 0) * 10;
    score += tierScore;
  }

  // +5 per matching skill, up to 30
  if (q.skill) {
    const needle = q.skill.toLowerCase();
    const matches = c.skills.filter((s) => s.toLowerCase().includes(needle));
    score += Math.min(matches.length * 5, 30);
  } else {
    // +5 for having any skills at all (generic "is this profile populated" signal)
    if (c.skills.length > 0) score += 5;
  }

  // +20 if the candidate's track preferences include the requested track
  if (q.track) {
    if (c.trackPreferences.includes(q.track)) score += 20;
  } else if (c.trackPreferences.length > 0) {
    score += 5; // small generic bonus for any track preferences
  }

  // +30 if the latest cert is at or above the requested tier
  if (q.tier && c.latestCert) {
    const required = TIER_RANK[q.tier] ?? 0;
    const actual = TIER_RANK[c.latestCert.tier] ?? 0;
    if (actual >= required) score += 30;
  }

  return Math.max(0, Math.min(100, score));
}

/** Filter + sort. Pure: returns a new array, doesn't mutate. */
export function rankCandidates<T extends CandidateInput>(
  candidates: T[],
  q: RankingQuery = {},
): { result: T[]; scoreFor: (c: T) => number } {
  const scoreFor = (c: T) => scoreCandidate(c, q);
  const scored = candidates.map((c) => ({ c, s: scoreFor(c) }));
  const filtered = q.minScore != null ? scored.filter((x) => x.s >= (q.minScore ?? 0)) : scored;
  filtered.sort((a, b) => b.s - a.s);
  return { result: filtered.map((x) => x.c), scoreFor };
}
