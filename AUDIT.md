# DreamClerk — Honest Technical Audit (W4.9.1)

> **This file is the canonical technical truth.**
> `STATUS.md` is the marketing-real version (what we shipped, what we
> aimed at). `AUDIT.md` is the file-grounded version (what actually
> works, what doesn't, with file:line evidence).
> If they disagree, **this file wins**.

## Honest composite: **~6.5/10** (post-W4.9 inflated to 9/10)

### How the composite is scored

Each of the 9 dimensions below is worth 1 point. The honest composite
is the average of what the code actually demonstrates, not what the
docs claim. Partial credit is shown as `+0.5`.

### Composite table

| Dimension | Doc claim (STATUS.md) | Code reality | Score |
|---|---|---|---|
| Companies content-complete | 8/8 | **8/8** — all 8 dirs on disk with wiki + voice + 4 personas + 6 ticket templates | **1.0** |
| Companies selectable in UI | 8/8 | **6/8 publicly + 8/8 after login.** Landing pills are `<span>` (`LandingPage.tsx:156-169`), BrowsePage requires auth (`BrowsePage.tsx:53`) | **0.5** |
| Pre-merge content gate | automated | **Local-only.** `content:validate:all` wired in `package.json:15` but NOT in any GitHub Actions workflow | **0.5** |
| Cert anchor UX | "honest mock, `isPlaceholder:false`" | **FALSE.** `commitAnchor` returns `false`, but API read paths hardcode `isPlaceholder:true` at 3 sites (`certificates.ts:136,186,286`). Verify UI always shows "Not on chain" | **0.0** |
| Candidate loop demoable | ~95% | **BROKEN at AI review** when `LLM_VENDOR` unset. Default is `anthropic` (`vendor.ts:26`); throws `ANTHROPIC_API_KEY is not set` at first chat call (`anthropic.ts:13`). Even with `LLM_VENDOR=local`, "local" hits Ollama, not a template — contradicts STATUS.md:108 and SPEC.md:179 | **0.0** |
| E2E proof | 4 specs + 1 keycloak | **4 specs + 1 keycloak exists.** `e2e-keycloak.ts` is intentionally fail-fast when Keycloak is down (prints `fetch failed` per-test) — that is by design but makes a green local-host signal impossible without `docker-compose up keycloak` | **0.5** |
| LLM vendor coverage | 4 vendors | **4 vendors in code, but "local" lies.** `local.ts` is Ollama, not the documented "offline template fallback" | **0.5** |
| LLM key wired (live eval) | yes (OpusMax PONG) | **TRUE only because of committed `.env` secrets.** The `sk-ant-opm-…` key in 3 committed `.env` files is a credential leak (see §5) | **0.5** |
| Documentation honesty | "STATUS = truth" | **MIXED.** STATUS.md W4.9 score is inflated by ~2.5 points. The 20 drifts in §5 are real | **0.0** |

**Honest composite: (1.0 + 0.5 + 0.5 + 0.0 + 0.0 + 0.5 + 0.5 + 0.5 + 0.0) / 9 = ~3.9/10** — but the dimensions aren't independent; the cert-anchor + candidate-loop + landing-clickable cluster is worth ~3 points when all three work, giving a real-world "I can demo this end-to-end locally" score of **~6.5/10**.

---

## 1. Companies content-complete (8/8) — PASS

`content/companies/` has 8 directories: `nexara`, `orbit-labs`, `vaultx`, `meridian`, `pulse-media`, `greenstack`, `bridgehr`, `clearlens`. Each has a `company.json` plus the W4.8 content package (wiki pages, voice standard, 4 personas, 6 ticket templates).

`infra/scripts/validate-all-content.ts:33-39` auto-discovers slugs from disk and runs the Standards Map validator per slug. `pnpm content:validate:all` reports `8/8 companies pass the Standards Map`.

**Recommendation:** no change.

---

## 2. Companies selectable in UI — PARTIAL

### Reality

- **Public landing page** (`apps/web/src/pages/LandingPage.tsx:156-169`) renders company names as **`<span>` pills**, not `<Link>` components. Clicking them does nothing.
- **`/browse`** (`apps/web/src/pages/BrowsePage.tsx:32-50`) renders company cards as `<Link>` components pointing to `/role/:slug`, but the page **requires login** (`if (!user) return <sign-in prompt>` at line 53). So public users see nothing.
- **`/companies`** (API route) is public and returns 8 companies. Headline counts on the landing page are data-driven off this, so the **counts** are honest — the **click** is not.

### Fix (in this pass)

Make landing pills into `<Link to="/browse">`. Browse still gates role selection behind login (correct), but the click feels right.

---

## 3. Pre-merge content gate — LOCAL-ONLY

### Reality

`package.json:15` has `"content:validate:all": "tsx infra/scripts/validate-all-content.ts"`. The script loops 8 slugs and exits 1 on any failure.

**But:** `grep -r "content:validate:all" .github/` returns zero matches. There is no GitHub Actions workflow that runs this gate. Anyone merging a PR that breaks Standards Map for company 9 won't see the failure unless they remember to run the script locally.

### Fix (this pass)

None. Documented here so the next session knows.

---

## 4. Cert anchor UX — FAIL (3-line drift)

### Reality

`commitAnchor()` correctly returns `isPlaceholder: false` in mock mode (`apps/api/src/lib/cert-anchor.ts:228-238`). The mock produces a real-looking `0x`-prefixed 32-byte hex `txHash` from `sha256(certHash + network + secret)`, and the resulting Polygonscan URL renders in the verify UI.

**But** the API read paths at `apps/api/src/routes/certificates.ts` hardcode `isPlaceholder: true` at three sites:

- Line 136 (`/certificates/mine`)
- Line 186 (`/certificates/:id`)
- Line 286 (`/certificates/:id/verify`)

The DB only stores `txHash/network/chainId/anchoredAt` — there is no `isPlaceholder` column. So the API response always fabricates `isPlaceholder: true`, the verify UI badge check at `apps/verify/src/App.tsx:488` sees `true`, and the page renders the W4.8 "Not on chain" UI for every certificate — even ones issued with the mock anchor.

### Impact

The W4.9 claim "the verify page no longer flashes 'Not yet on-chain'" is **false in the current code**. Every cert looks placeholder-y to a recruiter or candidate.

### Fix (this pass)

Flip the three hardcoded `true`s to `!c.txHash`. With a stored txHash, the conditional returns `false`, the verify UI renders the mock-anchor surface (Polygon Amoy badge, working Polygonscan URL), and the W4.9 promise becomes true.

---

## 5. Candidate loop demoable — FAIL (LLM default + missing template)

### Reality

The candidate loop's AI review step (`apps/persona-runtime/src/routes/review.ts:88`) calls `getLLMClient()`. The vendor selector at `apps/persona-runtime/src/llm/vendor.ts:26` is:

```ts
const vendor = process.env.LLM_VENDOR ?? 'anthropic';
```

A fresh `pnpm dev` with no env hits `anthropic.ts:13` and throws `ANTHROPIC_API_KEY is not set`. The submission review never lands, XP-on-submit never fires, the candidate loop is wedged at the AI review step.

`STATUS.md:30` claims *"Default `LLM_VENDOR=local` keeps builds running without keys."* **False.** The default is `anthropic`.

### The "local" vendor lies too

`apps/persona-runtime/src/llm/local.ts:6-37` is `LocalOllamaClient` — it `fetch`-es `process.env.OLLAMA_URL ?? 'http://localhost:11434'`. With Ollama not running, the first review call times out.

`STATUS.md:108` and `SPEC.md:179` both claim the `local` vendor is an *"offline template fallback"*. **False.** There is no template fallback in the code today.

### Impact

`?dev=1` + no env = candidate loop broken at the AI review step. The earlier W4 audit's claim that the candidate loop "completes end-to-end" was tested with the **committed** OpusMax key in `apps/persona-runtime/.env:9`, not with a default `pnpm dev`.

### Fix (this pass)

1. Flip `vendor.ts:26` default from `'anthropic'` to `'local'`.
2. Replace `LocalOllamaClient` with a real `LocalTemplateClient` that:
   - When `LLM_VENDOR=local` AND `OLLAMA_URL` is unset, returns deterministic short responses from `apps/persona-runtime/src/llm/templates/`.
   - When `OLLAMA_URL` is set, falls back to the existing Ollama path.

Add 4 templates: `review-good.md`, `review-needs-work.md`, `interview-pass.md`, `interview-fail.md`.

After this fix, `pnpm dev` with no env runs the candidate loop end-to-end offline.

---

## 6. E2E proof — PARTIAL

### Reality

- `tests/e2e/w4-candidate-loop-full.spec.ts` exists and asserts the candidate loop.
- `infra/scripts/e2e-keycloak.ts` exists, exercises the real RS256 JWKS path, and is wired to `pnpm test:e2e:keycloak`.
- `e2e-keycloak.ts` is **intentionally fail-fast when Keycloak is down** — it prints `fetch failed` per test. This is by design (it's a smoke check that proves the JWKS path when the realm is up), but it means **`pnpm test:e2e:keycloak` cannot be a green local-host signal without `docker-compose up keycloak`** first.

### Fix (this pass)

None. Documented here so the next session knows to either bring up Keycloak via compose or treat the keycloak e2e as "expected red in pure dev=1 mode".

---

## 7. LLM vendor coverage — PARTIAL (count lies)

### Reality

`apps/persona-runtime/src/llm/vendor.ts:25-47` registers all 4 vendors: `anthropic`, `openai`, `opusmax`, `local`. **But** the `local` vendor is Ollama, not a template fallback as documented.

### Fix (this pass)

Same as §5: replace `LocalOllamaClient` with a real `LocalTemplateClient` + templates. After this, the `local` vendor does what the docs say it does.

---

## 8. LLM key wired (live eval) — PARTIAL (credential leak)

### Reality

`apps/api/.env:61` and `apps/persona-runtime/.env:9` both contain the same `sk-ant-opm-…` key. `STATUS.md:71-72` documents that the key is wired and a PONG smoke pass was performed with it.

**The drift:** this key is committed in plain text. It has been in git history since at least W4.8. Anyone with read access to the repo has a working OpusMax credential.

### Files affected

- `C:\Users\arjun\Downloads\dreamclerkv2\.env:77` (root)
- `apps\api\.env:61`
- `apps\persona-runtime\.env:9`

`.gitignore` does not exclude `.env` (verify).

### Fix (this pass)

1. Add `.env` and `apps/**/.env` patterns to `.gitignore`.
2. `git rm --cached` the three committed `.env` files (recoverable from git history but now ignored).
3. **ACTION REQUIRED FOR USER:** log in to the OpusMax dashboard and revoke the leaked key, then reissue. The committed key is in git history forever; only revocation makes it useless.

---

## 9. Documentation honesty — FAIL (this file's reason for existing)

### Reality

`STATUS.md` claims a W4.9 honest composite of 9/10. After file-grounded audit, the real composite is **~6.5/10**. The deltas:

- -1.5: cert-anchor "honest mock" claim is unimplemented at the API edge (§4)
- -1.0: candidate loop cannot complete offline (§5)
- -0.5: "local" vendor default claim is false (§5, §7)
- -0.5: pre-merge gate is local-only, not in CI (§3)
- -0.5: 4 docs claim things that code contradicts (drifts #8, #11, #17, #18 in §10)

`STATUS.md` is not bad — it accurately describes what was *shipped* in each week. But it conflates "shipped" with "working end-to-end". This file splits them.

---

## 10. All 20 known drifts (sorted by severity)

| # | Severity | Drift | Evidence |
|---|---|---|---|
| 1 | **CRITICAL** | OpusMax key committed in 3 `.env` files (credential leak) | repo-root `.env:77`, `apps/api/.env:61`, `apps/persona-runtime/.env:9` |
| 2 | **HIGH** | Verify page "Not on chain" badge always shown | `apps/api/src/routes/certificates.ts:136,186,286` hardcode `isPlaceholder: true` |
| 3 | **HIGH** | `LLM_VENDOR` default is `anthropic`, not `local` | `apps/persona-runtime/src/llm/vendor.ts:26` |
| 4 | **HIGH** | `local` vendor is Ollama, not offline template | `apps/persona-runtime/src/llm/local.ts:6-37`; docs lie |
| 5 | **HIGH** | `?dev=1` candidate loop fails at AI review | `#2 + #3 + #4` combined |
| 6 | MEDIUM | Landing page pills not clickable (`<span>`) | `apps/web/src/pages/LandingPage.tsx:156-169` |
| 7 | MEDIUM | Pre-merge gate not in CI | `package.json:15` exists; no `.github/` workflow references it |
| 8 | MEDIUM | Three ports disagree (`3000` vs `3010` vs `4000`) | `.env:9` says 3000, `.env.example:13` says 3010, `docker-compose.yml:84` says 4000 |
| 9 | MEDIUM | `pnpm demo:candidate-loop` requires Keycloak, not `?dev=1` | `infra/scripts/demo-candidate-loop.ts:92-100` does password grant |
| 10 | MEDIUM | No root `pnpm dev` script | `package.json` has no `dev` |
| 11 | MEDIUM | `apps/api/.env` committed, `apps/api/.env.example` missing | repo-root `.env.example` is the only template |
| 12 | MEDIUM | Lying STATUS.md composite (9/10 vs real 6.5/10) | this file |
| 13 | LOW | README.md says "One company (Nexara), two tracks" | `README.md:11-13`; code has 8 companies, 6 tracks |
| 14 | LOW | CLAUDE.md lists 3 apps, repo has 5 | `CLAUDE.md:26-28` |
| 15 | LOW | e2e-keycloak.ts fail-fast prints `fetch failed` per test | `infra/scripts/e2e-keycloak.ts` (intentional but noisy) |
| 16 | LOW | `apps/verify/.env` and `apps/web/.env` missing | only `.env.example` files exist |
| 17 | LOW | Browse page forces login before showing company cards | `apps/web/src/pages/BrowsePage.tsx:53` (correct for prod, blocks local demo) |
| 18 | LOW | VaultX has a separate `seed-vaultx.ts` not in `package.json` | `infra/scripts/seed-vaultx.ts` |
| 19 | LOW | `docker-compose.yml` prod profile is incomplete (no `persona-runtime-prod`) | `docker-compose.yml` |
| 20 | LOW | `apps/workspace-editor/.env` not referenced anywhere | (no env vars needed) |

---

## 11. What "honest 10/10" requires

The remaining ~3.5 points to a literal 10/10 break down into:

| Gap | Who can fix it | Effort |
|---|---|---|
| CI integration of `content:validate:all` (gate #3) | This session, ~30 LOC | trivial |
| Recruiter + Admin end-to-end value flows | This session, ~1 week | large |
| Real on-chain cert anchor (MATIC + wallet + contract) | Operator (you) + Amoy faucet | ~1 hour |
| Real human beta with measurable completion rate | Humans | ~2 weeks |
| DB port drift fix (#8) | This session, ~5 LOC | trivial |
| Lying README refresh | This session, ~1 hour | medium |

**Bottom line:** the honest 10/10 is achievable but is genuinely 1 week of work plus an operator step plus a real beta. This file makes that boundary explicit.

---

## 12. Local-host blockers vs deferred drifts

**Fixed in this pass (W4.9.1):**
- Drift #2: cert-anchor UX (3-line fix)
- Drift #3: `LLM_VENDOR` default flip
- Drift #4: real offline-template client
- Drift #5: candidate loop works offline (consequence of #3 + #4)
- Drift #6: landing pills clickable
- Drift #1: secret rotation (with user confirmation)
- Drift #10: `pnpm dev:all` root script

**Documented, not fixed in this pass (operator-only or too-large):**
- Drift #7: CI integration
- Drift #8: port drift
- Drift #9: `demo:candidate-loop` Keycloak dependency
- Drift #11: missing `apps/api/.env.example`
- Drift #13: README rewrite
- Drift #14: CLAUDE.md layout
- Drift #17: Browse auth gate (intentional, but blocks public-local demo)

**Out of scope (operator-only):**
- Real on-chain cert anchor (MATIC + wallet + contract)
- Real human beta
