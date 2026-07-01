# W8 Retrospective — Dogfood + Soft Launch

> **Sprint:** W8 (2026-06-14 → 2026-06-15)
> **Theme:** End-to-end verification + dev-tooling hardening
> **Completion:** 23/23 E2E dogfood checks passing ✅

---

## What we shipped

| Item | Notes |
|------|-------|
| Dev auth bypass (`dev:<sub>`) | `NODE_ENV !== 'production'` only; auto-provisions DB user |
| `/submissions` auth preHandler fixed | All 3 routes (POST /, GET /mine, GET /:id) gated |
| `/sprints/check-promotion-eligibility` | Moved static route before `/:id` parametric — Fastify radix fix |
| `/promotion-interviews/:id/...` | Same radix fix |
| E2E dogfood script (23 steps) | `pnpm test:e2e` — full journey: register → apply → sprint → submit → promote → capstone → cert → verify |
| Certificate hash bug fixed | `Date` objects serialized as `{}` by `canonicalJsonStringify`; now handled correctly |
| Cert hash mismatch bug fixed | Issue-time `new Date()` vs DB-read-back `Date()` ms precision; now compute hash AFTER insert from the persisted row |
| `pnpm test:e2e` in root `package.json` | One-command entry point |
| Runbook (`docs/runbook.md`) | Onboarding + troubleshooting for future AI sessions and contributors |
| Smoke test (`infra/scripts/smoke-test.ts`) | 24 checks for W4-W7 endpoint surface |

---

## What went well

- **Dev token bypass** was the right call for W8. Without it we would have spent
  days bootstrapping Keycloak just to smoke-test the API. The format `dev:sub:…`
  is human-readable and trivially extendable.
- **Fastify radix tree** bitten once, fixed three times. The pattern is clear
  now: any static subpath under a parametric parent (e.g. `/sprints/:id` and
  `/sprints/check-…`) must be registered first.
- **Certificate hash integrity** caught two distinct bugs:
  1. `Date` objects being serialized incorrectly in `canonicalJsonStringify`
  2. JS `new Date()` microsecond precision vs PostgreSQL precision — the fix
     of computing hash AFTER insert is the correct pattern and should be
     followed for any future hash-on-create flows.
- **E2E dogfood** is now the golden test. It caught 6 bugs in 6 runs. The
  cleanest way to validate the full platform end-to-end without a real LLM.

---

## What didn't go well

| Issue | Root cause | Mitigation |
|-------|-----------|------------|
| EADDRINUSE on port 3010 | Old `tsx` process not killed on rebuild | Add a `stop` script or use `nodemon` with `--signal SIGINT` |
| `psql` not found | Git Bash on Windows doesn't have Postgres bin in PATH | Document `export PATH` in runbook (done) |
| Submissions route had no `preHandler` | Agent forgot to add `{ preHandler: app.authenticate }` | Lint rule or template for new route files |
| Capstone review returned `tier: null, passed: false` when persona-runtime 500'd | Fallback score was 50 (below 60 threshold) | Either raise fallback score for E2E, or accept `tier: null` gracefully |
| Stale Prisma caching after code changes | Windows file locking + tsx caching | Kill + restart service after code change (documented in runbook) |
| Persona runtime not running with the right env | Need to manually restart services | `pnpm dev` with turbo would auto-watch all packages |

---

## Bugs found + fixed

| # | Bug | Where | Fix |
|---|-----|-------|-----|
| 1 | Dev token rejected as "jwt malformed" | `apps/api/src/plugins/auth.ts` | Added `dev:` branch in `verifyAccessToken` |
| 2 | `Cannot access 'u' before initialization` | auth plugin | Moved `const u` declaration before console.log |
| 3 | Dev user not auto-provisioned | auth plugin | Added auto-upsert on successful dev token auth |
| 4 | `/submissions` returning 401 | `routes/submissions.ts` | Added `preHandler: app.authenticate` to all 3 routes |
| 5 | `Route POST:/sprints/check-promotion-eligibility not found` | `routes/sprints.ts` | Moved static route before `/:id` |
| 6 | `Date` → `{}` in `canonicalJsonStringify` | `packages/shared/src/index.ts` | Added `value instanceof Date` branch |
| 7 | Cert verify hash_mismatch | `routes/certificates.ts` | Compute hash AFTER DB insert from persisted row |
| 8 | `/promotion-interviews/:id/...` 404 | same as #5 | Radix fix + test |

---

## Open questions

1. **Persona fallback score** — should fallback reviews assign a configurable
   score (e.g. 65 instead of 50) so they don't silently fail promotion gates?
2. **Port conflicts on Windows** — should we use a `.env` file in the repo
   with per-service ports, rather than relying on env vars?
3. **Typecheck strictness** — we have `tsc --noEmit` passing but no `strict`
   mode yet. Should W9 enable `strict: true`?
4. **Standard Map content depth** — Nexara has 2 tracks (backend, frontend).
   For the soft launch, do we need all 6 non-technical tracks before
   onboarding real users?

---

## What's next

| Week | Deliverable |
|------|-------------|
| W9   | VaultX company content set (standards Map passing) |
| W10  | Multi-cohort admin dashboard (analytics) |
| W11  | Portfolio PDF export |
| W12  | Beta invite system + first 50 real users |
| W13  | Production deploy (Docker compose → Vercel + Railway) |
| W14  | LinkedIn badge integration + ATS verification API |

---

*E2E dogfood status: 23/23 passing*
*Production blockers: 0*
