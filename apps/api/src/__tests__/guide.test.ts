// apps/api/src/__tests__/guide.test.ts
//
// Phase W4.9 — guide persona contract test.
//
// We re-implement the matching logic in this file (mirroring the one
// in apps/api/src/routes/guide.ts) so we can pin the *intent* of the
// keyword scoring without booting Fastify. The acceptance criteria:
//
//   1. Each known query must route to a specific expected entry id.
//   2. Garbage / unmatched queries must return matched=false with
//      score=0.
//   3. The peak-match tiebreaker must resolve ties to the entry with
//      the strongest single keyword overlap (so "tell me about the
//      certificate" wins what-is-certificate, not what-is-dreamclerk,
//      even though dreamclerk also scores 0.60 from the token "about").
//
// If you change the matching function in guide.ts, change this test
// in the SAME commit and explain why.

import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

interface GuideEntry {
  id: string;
  topic: string;
  keywords: string[];
  what: string;
  why: string;
  how: string;
  links: { label: string; href: string }[];
}

// ---- Mirror of route logic (kept in sync) ----
function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

const STOPWORDS = new Set([
  'what', 'how', 'is', 'are', 'the', 'a', 'an', 'of', 'to', 'for', 'i',
  'do', 'can', 'does', 'tell', 'me', 'about', 'on', 'in', 'it', 'this',
  'that', 'we', 'you', 'your', 'get', 'be', 'with', 'from', 'or',
]);

function buildKeywordDocFreq(entries: GuideEntry[]): Map<string, number> {
  const df = new Map<string, number>();
  for (const e of entries) {
    const seen = new Set(e.keywords.map((k) => k.toLowerCase()));
    for (const k of seen) {
      df.set(k, (df.get(k) ?? 0) + 1);
    }
  }
  return df;
}

function scoreEntry(
  query: string,
  entry: GuideEntry,
  keywordDocFreq: Map<string, number>,
): { score: number; peak: number; canonicalHits: number; specificity: number; topicMatches: number; meaningfulHits: number } {
  const q = tokenize(query);
  if (q.length === 0) return { score: 0, peak: 0, canonicalHits: 0, specificity: 0, topicMatches: 0, meaningfulHits: 0 };
  const kws = entry.keywords.map((k) => k.toLowerCase());
  const idTokens = new Set(entry.id.toLowerCase().split(/[-_]/));
  const topicLower = (entry.topic ?? '').toLowerCase();
  const whatLower = (entry.what ?? '').toLowerCase();
  let weightedHits = 0;
  let peak = 0;
  let canonicalHits = 0;
  let specificity = 0;
  let topicMatches = 0;
  let meaningfulHits = 0;
  for (const token of q) {
    let best = 0;
    for (const k of kws) {
      if (k === token) {
        best = Math.max(best, 3.0);
      } else if (k.startsWith(token) || token.startsWith(k)) {
        const shorter = Math.min(k.length, token.length);
        if (shorter >= 4) best = Math.max(best, 2.0);
      } else if (k.includes(token) || token.includes(k)) {
        const shorter = Math.min(k.length, token.length);
        if (shorter >= 4) best = Math.max(best, 1.0);
      }
    }
    weightedHits += best;
    if (best > peak) peak = best;
    if (best >= 3.0 && idTokens.has(token)) canonicalHits++;
    if (best >= 3.0) {
      const df = keywordDocFreq.get(token) ?? 1;
      specificity += 1 / df;
    }
    if (
      !STOPWORDS.has(token) &&
      token.length >= 3 &&
      (topicLower.includes(token) || whatLower.includes(token))
    ) {
      topicMatches++;
    }
    if (best >= 3.0 && !STOPWORDS.has(token)) meaningfulHits++;
  }
  if (entry.topic && query.toLowerCase().includes(entry.topic.toLowerCase())) {
    weightedHits += 1.5;
    if (1.5 > peak) peak = 1.5;
    if (Array.from(idTokens).some((t) => t.length >= 3 && entry.topic.toLowerCase().includes(t))) {
      canonicalHits++;
    }
  }
  return { score: weightedHits / q.length, peak, canonicalHits, specificity, topicMatches, meaningfulHits };
}

function bestMatch(entries: GuideEntry[], query: string): GuideEntry | null {
  const df = buildKeywordDocFreq(entries);
  let best: GuideEntry | null = null;
  let bestScore = 0;
  let bestPeak = 0;
  let bestCanonical = 0;
  let bestSpecificity = 0;
  let bestTopicMatches = 0;
  let bestMeaningful = 0;
  for (const e of entries) {
    const { score: s, peak, canonicalHits, specificity, topicMatches, meaningfulHits } = scoreEntry(query, e, df);
    if (
      s > bestScore ||
      (s === bestScore && peak > bestPeak) ||
      (s === bestScore && peak === bestPeak && canonicalHits > bestCanonical) ||
      (s === bestScore && peak === bestPeak && canonicalHits === bestCanonical && specificity > bestSpecificity) ||
      (s === bestScore && peak === bestPeak && canonicalHits === bestCanonical && specificity === bestSpecificity && meaningfulHits > bestMeaningful) ||
      (s === bestScore && peak === bestPeak && canonicalHits === bestCanonical && specificity === bestSpecificity && meaningfulHits === bestMeaningful && topicMatches > bestTopicMatches)
    ) {
      bestScore = s;
      bestPeak = peak;
      bestCanonical = canonicalHits;
      bestSpecificity = specificity;
      bestTopicMatches = topicMatches;
      bestMeaningful = meaningfulHits;
      best = e;
    }
  }
  return bestScore > 0 ? best : null;
}

const entries: GuideEntry[] = JSON.parse(
  readFileSync(resolve(process.cwd(), '../../content/guide/entries.json'), 'utf8'),
);

describe('guide matching', () => {
  it('loads at least 8 curated entries', () => {
    expect(entries.length).toBeGreaterThanOrEqual(8);
    for (const e of entries) {
      expect(e.id).toBeTruthy();
      expect(e.topic).toBeTruthy();
      expect(e.keywords.length).toBeGreaterThan(0);
      expect(e.what).toBeTruthy();
      expect(e.why).toBeTruthy();
      expect(e.how).toBeTruthy();
    }
  });

  // (query, expected entry id) — pin the routing table so future edits
  // to keywords can't silently change the product surface.
  const cases: [string, string][] = [
    ['what is dreamclerk', 'what-is-dreamclerk'],
    ['how do I get hired', 'how-to-get-hired'],
    ['tell me about the certificate', 'what-is-certificate'],
    ['how do I get the certificate', 'what-is-certificate'],
    ['voice drift', 'voice-drift'],
    ['how do I stop voice drift', 'voice-drift'],
    ['what is XP', 'what-is-xp-promotion'],
    ['XP and promotions', 'what-is-xp-promotion'],
    ['how does the workspace work', 'how-workspace-works'],
    ['standards map', 'what-is-standards-map'],
    ['what is the 5 gate validator', 'what-is-standards-map'],
    ['is it real', 'is-it-real'],
    ['how are the companies different', 'how-companies-differ'],
    ['nexara vs vaultx', 'how-companies-differ'],
  ];

  for (const [q, expected] of cases) {
    it(`"${q}" → ${expected}`, () => {
      const m = bestMatch(entries, q);
      expect(m?.id).toBe(expected);
    });
  }

  it('returns null for unmatched garbage', () => {
    const m = bestMatch(entries, 'asdkjfhlaksjdfh qwerty');
    expect(m).toBeNull();
  });

  it('every entry has at least one deep link', () => {
    // A guide answer that points nowhere isn't useful — pin the
    // "every entry launches the user into the real product" contract.
    for (const e of entries) {
      expect(e.links.length).toBeGreaterThanOrEqual(1);
      for (const l of e.links) {
        expect(l.href).toMatch(/^\//); // internal route, not external
      }
    }
  });
});