// apps/api/src/lib/cert-hash.iwr.test.ts
//
// Phase 6A — IWR contract test. Runs in plain `tsx`, no test runner.
//
// We assert the four band boundaries and a handful of canonical
// inputs so the rubric can't drift without us noticing. The IWR is
// not in the canonical hash; this is a soft contract for the
// recruiter-facing display, not for tamper-evidence.

import { computeIWR, type IWRInput } from './cert-hash';

let failures = 0;
function assertEq<T>(label: string, actual: T, expected: T) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) {
    console.error(`✗ ${label}\n   expected ${JSON.stringify(expected)}\n   got      ${JSON.stringify(actual)}`);
    failures++;
  } else {
    console.log(`✓ ${label}`);
  }
}
function assertInBand(label: string, score: number, band: string) {
  if (band === 'foundational' && score < 50) console.log(`✓ ${label} (${score}, ${band})`);
  else if (band === 'proficient' && score >= 50 && score < 70) console.log(`✓ ${label} (${score}, ${band})`);
  else if (band === 'advanced' && score >= 70 && score < 85) console.log(`✓ ${label} (${score}, ${band})`);
  else if (band === 'expert' && score >= 85) console.log(`✓ ${label} (${score}, ${band})`);
  else {
    console.error(`✗ ${label} score=${score} band=${band} (out of band range)`);
    failures++;
  }
}

// Edge case: empty metrics
{
  const r = computeIWR({ onTimeDeliveryRate: 0, firstPassApprovalRate: 0, reviewScoreAvg: 0, sprintsCompleted: 0, totalXP: 0 });
  assertEq('zero → score 0', r.score, 0);
  assertEq('zero → foundational band', r.band, 'foundational');
}

// Edge case: high intern (not pure 1.0 — the exp curve asymptotes)
//   With sprints=12/XP=5000, exp terms plateau at ~0.86, so the
//   exact "perfect" score is 97. We only assert it's in the expert
//   band and within a tight tolerance of 100.
{
  const r = computeIWR({ onTimeDeliveryRate: 1, firstPassApprovalRate: 1, reviewScoreAvg: 100, sprintsCompleted: 12, totalXP: 5000 });
  assertEq('high intern → expert band', r.band, 'expert');
  if (r.score < 95 || r.score > 100) {
    console.error(`✗ high intern expected 95-100, got ${r.score}`);
    failures++;
  } else {
    console.log(`✓ high intern in expert plateau (${r.score})`);
  }
}

// Realistic "best senior" — 30 sprints, 10k XP, 100% on-time/first-pass
{
  const r = computeIWR({ onTimeDeliveryRate: 1, firstPassApprovalRate: 1, reviewScoreAvg: 100, sprintsCompleted: 30, totalXP: 10000 });
  assertEq('best senior → score 100', r.score, 100);
  assertEq('best senior → expert band', r.band, 'expert');
}

// Realistic mid-intern
const mid: IWRInput = {
  onTimeDeliveryRate: 0.75,
  firstPassApprovalRate: 0.55,
  reviewScoreAvg: 78,
  sprintsCompleted: 4,
  totalXP: 1800,
};
{
  const r = computeIWR(mid);
  console.log(`mid intern: score=${r.score}, band=${r.band}, breakdown=${JSON.stringify(r.breakdown)}`);
  assertInBand('mid intern → in declared band', r.score, r.band);
  if (r.score < 55 || r.score > 85) {
    console.error(`✗ mid intern expected ~65, got ${r.score}`);
    failures++;
  } else {
    console.log(`✓ mid intern in plausible range (${r.score})`);
  }
}

// Weights sum to 1 (audit invariant). Pulled from a fresh
// computeIWR result so the test only depends on the public API.
{
  const r = computeIWR(mid);
  const w = r.weights;
  const total = w.onTime + w.firstPass + w.reviewScore + w.sprintTenure + w.xpDepth;
  assertEq('weights sum to 1', total, 1);
}

// Stability: same input twice → same output
{
  const a = computeIWR(mid);
  const b = computeIWR(mid);
  assertEq('deterministic', a, b);
}

// Robust to negative / NaN / out-of-range
//   Negative sprint/xp collapse to 0 (exp curve goes to 1 at 0 input).
//   Out-of-range rates clamp to [0,1]. The expected score for this
//   input is onTime=0 + firstPass=1*0.20 + reviewScore=1*0.30 = 50.
{
  const r = computeIWR({ onTimeDeliveryRate: -2, firstPassApprovalRate: 99, reviewScoreAvg: 500, sprintsCompleted: -3, totalXP: -100 });
  assertEq('clamped extremes → score 50', r.score, 50);
}
{
  const r = computeIWR({ onTimeDeliveryRate: NaN, firstPassApprovalRate: NaN, reviewScoreAvg: NaN, sprintsCompleted: NaN, totalXP: NaN });
  assertEq('NaN input → score 0', r.score, 0);
}

if (failures > 0) {
  console.error(`\n${failures} test(s) failed.`);
  process.exit(1);
}
console.log(`\n✓ all IWR contract tests pass.`);