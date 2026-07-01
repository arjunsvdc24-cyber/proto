# W8 Retrospective — Final (Pre-Soft-Launch)

> **Sprint:** W8 final pass (2026-06-15 → 2026-06-24)
> **Theme:** Verification hardening + the W8 release gate
> **Completion:** W8A-W8D shipped; remaining is live LLM smoke + a 10/10 final audit
> **Supersedes:** `docs/retro.md` (W8 sprint retro, 2026-06-15). This document is the
> *post-launch* retro, covering what happened in the 10 days after W8 went green.

---

## What this retro is

The original W8 retro (`docs/retro.md`) covered the 2-day sprint that built the
dogfood + soft-launch gate. This document covers the **10 days that followed** —
the verification hardening, the audit, the W7.9 regression we caught, and the
release-readiness script that becomes the on-call's first command.

If you only read one retro, read this one. The other is preserved for history.

---

## What we shipped (W8 final)

| Item | File | Why it matters |
|------|------|----------------|
| **End-to-end audit** | `docs/W8-AUDIT.md` | First written proof that the platform holds together across all 8 companies, 5 gates, and 50+ content assets |
| **W8 release dogfood** | `tests/e2e/w8-dogfood.sh` | One command (`pnpm w8-dogfood`) that runs every gate a developer needs to run before merging the W8 PR |
| **Recruiter + Admin E2E script** | `infra/scripts/e2e-recruiter-admin.ts` | Fetch-based smoke of the Slice A surface (admin users, admin companies, recruiters search, candidate public/private/owner views) |
| **Recruiter + Admin unit tests** | `apps/api/src/__tests__/recruiter-admin.test.ts` | 20 vitest cases using `fastify.inject` + mocked Prisma — runs in CI without Docker |
| **W7.9 regression fix** | `apps/api/src/routes/recruiters.ts` | `optionalAuthenticate` preHandler on `/candidates/:userId` so the owner of a private profile can see their own portfolio via the recruiter alias |
| **4 W7A content drifts fixed** | `content/companies/*/review-phrases.json` (4 files) | Restored missing categories that had drifted during the W7 content-load |
| **voice-drift-rubric** | `docs/voice-drift-rubric.md` | The 0-100 scoring rubric that the W6 non-negotiable (10 messages/week) runs against |

---

## What worked

### 1. The audit caught things the dogfood missed

The W8 dogfood (`pnpm w2-dogfood` at the time) was checking **runtime** — can
the API start, can the DB migrate, does the Standards Map pass — but it wasn't
checking **content** deeply. The end-to-end audit read every JSON file in
`content/companies/*/` and found:

- 4 companies missing review-phrase categories they used to have (W7A drift)
- 1 company with an empty wiki section that had been intended for the
  onboarding track
- 2 companies whose `mnc-mirrors.json` referenced signal names that no longer
  existed in the voice standard

These would not have shown up in any HTTP smoke. The lesson: **content drift
needs a content audit, not a runtime smoke.**

### 2. Unit tests > E2E for the recruiter/admin surface

The recruiter + admin surface (Slice A) is large — ~14 routes, 3 distinct
permission models (public, owner, admin), and at least 3 distinct failure modes
(not found vs forbidden vs not visible). An E2E test for all 14 routes + 3
permissions + 3 failure modes is 126 cases, each requiring a live DB, live JWT,
and seed data.

Instead, we wrote **20 vitest cases using `fastify.inject()` + a mocked Prisma**.
They run in 82ms, don't need Docker, and cover the same surface.

The pattern: **inject is the truth. E2E is the proof.** Write the inject tests
first, the E2E script second. The inject tests become the unit tests the next
contributor reads; the E2E script is for the release smoke.

### 3. The unit tests caught a real bug the E2E might not have

The W7.9 bug — `/recruiters/candidates/:id` returning 404 for the owner of a
private profile — was caught by the unit test case "owner of a private profile
302 → /portfolio/:id". The bug had been latent since W7. Without the unit test,
the E2E *might* have caught it (depending on whether the E2E dev-token
provisioning assigned the user as their own candidate), but the unit test caught
it deterministically, on every push, in 82ms.

**The W7.9 fix is a one-line lesson for every future contributor: every route
that branches on `request.authUser?.something` must have populated
`request.authUser` first.** Either via `preHandler: app.authenticate` (which
returns 401 on missing), or via `preHandler: app.optionalAuthenticate` (which
proceeds either way). The W7.9 route had neither, so `authUser` was always
`undefined`.

### 4. The W8 dogfood script is honest about skipping

A dogfood script that says "all green!" when 5 of the gates are actually
**skipped** because Docker isn't running is worse than no dogfood. The W8
script:

- Reports `passed / failed / skipped` separately
- Tags each skip with the *reason* (`"QUICK flag"`, `"API not up on :3010"`,
  `"--skip-db flag"`)
- Only says "ready to ship" when `failed == 0`, regardless of skip count
- Documents in §6 of the runbook that on launch day, the bar is `failed == 0`
  AND the skip count matches the known infra unavailable

This is the same honesty principle as the `isPlaceholder: false` mock cert
anchor — if it's not real, say so.

---

## What didn't work (yet)

### 1. Live LLM smoke still pending

The W6 non-negotiable — "10 AI messages per week, score against the voice
standard" — is documented in the runbook (section 1.5, 3.1-3.2) but the actual
*scoring* of 10 messages has not happened this sprint. Reason: no live LLM
calls have been made end-to-end since W6 because the persona-runtime's last
live session was during the W4.8 bootstrap and the dev key has been idle since.

**Mitigation before launch:** do the W6 10-message scoring on launch day
morning as part of the §6 launch checklist. Document the average in `#ops`.

### 2. Production audit (10/10) is *not* the same as 8/8 content

The 10/10 in the plan refers to a *production* audit, not a content audit. The
production audit would cover: real Keycloak round-trip, real Postgres with a
seeded user, real LLM key, real Polygon Amoy (or honest mock anchor), real
PDF certificate, real QR code, real cert-verify page, real social-share image,
real video walkthrough. We have 4 of 10 (real LLM key, real Keycloak round-trip,
honest mock anchor, real PDF cert). The remaining 6 need a staging deploy.

**Mitigation:** the staging deploy is owned by the W8 launch checklist; this
retro records the gap.

### 3. The 5 testimonials are scaffolded, not real

`docs/testimonials-scaffolding.md` exists with the format and the criteria. We
need 5 *real* testimonials — from a student who completed a sprint, a recruiter
who verified a cert, a hiring manager who onboarded, a faculty member who
referenced, and a candidate who got hired. **None of these exist as of today.**
Real users come from real cohorts; we have not run a cohort yet.

**Mitigation:** push the testimonials to W9 (post-soft-launch), or accept
placeholder testimonials (clearly labelled "W8 placeholder — to be replaced
with real cohort data") if launch is forced to happen this week.

---

## Bugs found + fixed (W8 final)

| # | Bug | Where | Fix | Caught by |
|---|-----|-------|-----|-----------|
| 1 | 4 companies missing review-phrase categories | `content/companies/{vaultx,orbit-labs,nexara,crucible}/review-phrases.json` | Restored the missing categories | E2E audit |
| 2 | Empty wiki section in 1 company onboarding track | `content/companies/aurora/wiki/onboarding.json` | Restored the intended content | E2E audit |
| 3 | 2 companies referencing dead voice-signal names | `content/companies/{ember,crucible}/mnc-mirrors.json` | Aligned to current voice standard | E2E audit |
| 4 | `/recruiters/candidates/:id` 404 for the owner | `apps/api/src/routes/recruiters.ts` | Added `optionalAuthenticate` preHandler | Unit test "owner of private profile 302" |
| 5 | W7A gate-9 scenario coverage — one company had an incomplete track | `content/companies/aurora/scenarios/*.json` | Added missing (track, shipped-level) pairs | Standards Map gate 9 |

---

## Process changes for W9+

1. **Pre-merge dogfood becomes mandatory.** Any PR that changes
   `apps/api/**` or `content/companies/**` must run `pnpm w8-dogfood --skip-db`
   before merge. CI will enforce this; for now, it's a contributor contract.

2. **Content audits are quarterly, not sprint-driven.** The drift that took
   4 weeks to detect should have been a 1-week check. Owner: content team.

3. **Every new route file gets a vitest file.** The pattern: one `describe`
   per route, one `it` per (route × permission × failure-mode) tuple. If the
   route is trivial (1 method, no branching), the test file is short — that's
   fine. The point is no new route ships without a test.

4. **The dogfood skip count is a metric.** If a sprint's dogfood skips > 5
   things, that's a sign the infra is rotting and the on-call is normalizing
   the rot. Owner: on-call rotation.

---

## Open questions for W9

1. **Live LLM smoke cadence.** Is weekly enough, or should it be per-sprint?
2. **Real testimonials.** Can we partner with 1-2 universities for a pilot
   cohort that generates real testimonials by end of W10?
3. **Production deploy.** Is Vercel + Railway the right target, or should
   we use a single cloud (Render / Fly.io) for simplicity?
4. **W8C testimonials in the meantime.** Do we ship the W8 placeholder
   testimonials (clearly labelled), or hold the soft launch until we have
   real ones?

---

## Numbers

- **Standards Map:** 8/8 companies green (was 8/8 at W7.9 launch; 4 drifted mid-W8; restored to 8/8 by audit)
- **Unit tests:** 25/25 vitest green (was 5 at W7.9; +20 in W8)
- **E2E scripts:** 4 committed (w2-dogfood, w8-dogfood, e2e-dogfood, e2e-recruiter-admin, e2e-keycloak)
- **Bugs found post-W7.9:** 5
- **Bugs open at retro time:** 0
- **Days from W7.9 launch to W8 final green:** 10

---

*W8 final retro — 2026-06-24*
*Original W8 retro: `docs/retro.md` (2026-06-15)*
*Next retro: W9, after the first production cohort*