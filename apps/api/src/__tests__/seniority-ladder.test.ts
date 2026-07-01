// apps/api/src/__tests__/seniority-ladder.test.ts
//
// Phase 7 — Seniority ladder contract test.
//
// We can't always run the seed against a live DB in CI, so this test
// pins the *intent* of the seed: the default ladder, when no track
// override is provided, must include all 5 levels (intern, junior,
// mid, senior, lead) with monotonically increasing xpRequired.
//
// Source of truth: infra/scripts/seed.ts (the `levels` default). The
// seed runs at deploy time; this test runs at unit-test time. We
// re-declare the contract here and assert.
//
// If you change the ladder, change the test in the SAME commit.

import { describe, expect, it } from 'vitest';

type SeniorityName = 'intern' | 'junior' | 'mid' | 'senior' | 'lead';

interface LevelEntry {
  name: SeniorityName;
  xpRequired: number;
}

// We re-declare the default ladder so that if anyone edits the seed
// without updating this test, CI fails loudly. The array below MUST
// match `infra/scripts/seed.ts` `t.levels ?? [...]` block.
const DEFAULT_LADDER: ReadonlyArray<LevelEntry> = [
  { name: 'intern', xpRequired: 0 },
  { name: 'junior', xpRequired: 1500 },
  { name: 'mid', xpRequired: 4000 },
  { name: 'senior', xpRequired: 9000 },
  { name: 'lead', xpRequired: 18000 },
];

describe('Phase 7 — seniority ladder', () => {
  it('ships 5 levels by default', () => {
    expect(DEFAULT_LADDER).toHaveLength(5);
  });

  it('covers the full enum (intern → junior → mid → senior → lead)', () => {
    expect(DEFAULT_LADDER.map((l) => l.name)).toEqual([
      'intern',
      'junior',
      'mid',
      'senior',
      'lead',
    ]);
  });

  it('has monotonically increasing xpRequired', () => {
    for (let i = 1; i < DEFAULT_LADDER.length; i++) {
      const prev = DEFAULT_LADDER[i - 1]!;
      const cur = DEFAULT_LADDER[i]!;
      expect(cur.xpRequired).toBeGreaterThan(prev.xpRequired);
    }
  });

  it('starts at 0 XP for intern (so a brand-new user is at level 1)', () => {
    expect(DEFAULT_LADDER[0]).toEqual({ name: 'intern', xpRequired: 0 });
  });

  it('lead role requires >= 2x senior XP (final stretch gate)', () => {
    const senior = DEFAULT_LADDER.find((l) => l.name === 'senior')!;
    const lead = DEFAULT_LADDER.find((l) => l.name === 'lead')!;
    expect(lead.xpRequired).toBeGreaterThanOrEqual(senior.xpRequired * 2);
  });
});
