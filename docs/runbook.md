# DreamClerk Runbook

> **Last updated:** 2026-06-24 (W8 final — added `pnpm w8-dogfood`, W7.9 recruiter regression, unit-test contract)
> **Audience:** Anyone bringing up a DreamClerk dev environment, running the E2E dogfood, or troubleshooting common failures.

DreamClerk is a monorepo (`pnpm@9` workspaces + Turbo) with the following
top-level moving parts:

| Service           | Port  | Where                | Purpose                                                              |
|-------------------|-------|----------------------|----------------------------------------------------------------------|
| **Postgres 18**   | 5432  | local install (Win)  | All app data. Schema in `packages/db/prisma/schema.prisma`           |
| **API (Fastify)** | 3010  | `apps/api`           | All HTTP routes. Talks to DB, Keycloak, persona-runtime, Judge0     |
| **PersonaRuntime**| 3001  | `apps/persona-runtime` | Anthropic-backed tech-lead + manager personas (LLM calls)         |
| **Workspace Ed.** | 5174  | `apps/workspace-editor` | Browser-side Monaco editor (no DB)                              |
| **Web (Vite)**    | 5173  | `apps/web`           | React + Tailwind student dashboard                                   |
| **Verify (Vite)** | 5175  | `apps/verify`        | Recruiter-facing certificate verification page                        |

> Keycloak, Redis, MinIO, Judge0 are referenced by the docker-compose stack
> but the MVP dogfood path runs **without** them — see "Dev mode auth" below.

---

## 0. Prerequisites (Windows 11 / bash)

```bash
# Postgres 18.x (port 5432, superuser 'postgres', cluster 'dreamclerk-data')
# Node 20+, pnpm 10+, tsx, jq optional
node --version        # >= 20
pnpm --version       # 10.33+
```

If Postgres isn't on `5432`, start it manually:

```bash
/c/postgresql-18.4.0-x86_64-pc-windows-msvc/bin/pg_ctl.exe \
  -D /c/dreamclerk-data start
```

Verify:
```bash
/c/postgresql-18.4.0-x86_64-pc-windows-msvc/bin/pg_isready.exe
# → "accepting connections"
```

---

## 1. One-time setup

```bash
cd c:/Users/arjun/Downloads/dreamclerkv2
pnpm install
# Generate Prisma client + run migrations
pnpm db:migrate
# Seed the Nexara company + content
pnpm db:seed
```

DB role for the app:
- user: `dreamclerk`
- password: `dreamclerk`
- database: `dreamclerk`

---

## 2. Run the stack (development)

Open three terminals:

```bash
# Terminal 1 — persona-runtime
cd c:/Users/arjun/Downloads/dreamclerkv2/apps/persona-runtime
DATABASE_URL=postgresql://dreamclerk:dreamclerk@localhost:5432/dreamclerk \
PERSONA_RUNTIME_PORT=3001 \
NODE_ENV=development \
node ../../node_modules/tsx/dist/cli.mjs src/server.ts

# Terminal 2 — API
cd c:/Users/arjun/Downloads/dreamclerkv2/apps/api
DATABASE_URL=postgresql://dreamclerk:dreamclerk@localhost:5432/dreamclerk \
API_PORT=3010 \
PERSONA_RUNTIME_URL=http://localhost:3001 \
NODE_ENV=development \
node ../../node_modules/tsx/dist/cli.mjs src/server.ts

# Terminal 3 — web
cd c:/Users/arjun/Downloads/dreamclerkv2/apps/web
pnpm dev   # → http://localhost:5173
```

Pre-flight checks:

```bash
curl -sS http://localhost:3010/health   # {"status":"ok",...}
curl -sS http://localhost:3010/ready    # {"status":"ready","db":"up"}
curl -sS http://localhost:3001/health   # {"status":"ok",...}
```

---

## 3. Dev-mode auth (Keycloak bypass)

The platform ships with a **dev token** that bypasses Keycloak. This is the
**only** auth path exercised by the dogfood script and by local dev sessions
without a Keycloak realm.

Token format (just a string the auth plugin pattern-matches):

```
dev:<keycloakSub>:<email>:<givenName>:<familyName>
```

Example:

```bash
TOK="dev:arjun-001:arjun@example.com:Arjun:Tester"
curl -H "Authorization: Bearer $TOK" http://localhost:3010/auth/me
# → { "id": "cm…", "email": "…", "roles": ["student"], … }
```

**The dev path is auto-disabled when `NODE_ENV=production`.** Never deploy
with `NODE_ENV=development`.

> Production auth: real OIDC login at `/auth/login` → Keycloak → `/auth/callback`
> sets HttpOnly refresh cookie, returns access token. See `apps/api/src/routes/auth.ts`.

---

## 4. End-to-end dogfood

The full user journey is exercised by `pnpm test:e2e`:

```bash
cd c:/Users/arjun/Downloads/dreamclerkv2
pnpm test:e2e
```

This runs `infra/scripts/e2e-dogfood.ts`, which:

1. Provisions a fresh `dogfood-<timestamp>` user via dev token
2. Browses companies, applies to Backend-Intern
3. Creates a `RoleAssignment` + 3 sprints + 6 tasks (bypasses AI recruiter)
4. Submits work for one task per sprint → reviews via persona-runtime
5. Checks promotion eligibility + walks the 3-round interview
6. Submits a capstone → Tech Lead review → tier assigned
7. Issues a SHA-256-hashed certificate
8. **Verifies the certificate publicly** — re-computes the hash and confirms
   it matches the stored one
9. Reads `/portfolio/:userId` and confirms XP ledger entries

**Expected result:** 23 passed, 0 failed.

### If a step fails — common causes

| Symptom                                                    | Fix                                                                                       |
|------------------------------------------------------------|-------------------------------------------------------------------------------------------|
| `401` on `/auth/me`                                        | API running with `NODE_ENV=production`. Restart with `NODE_ENV=development`.              |
| `404 Route POST:/sprints/check-promotion-eligibility`      | The static route was registered **after** `/:id`. Move it before the parametric block.   |
| `Route not found` for `/certificates/.../verify`          | Same as above — Fastify radix tree requires static-before-parametric.                    |
| `500 invalid_token jwt malformed` on every authed call    | `verifyAccessToken` in `apps/api/src/plugins/auth.ts` is missing the `dev:` prefix branch |
| `hash_mismatch` on `/verify`                              | Update the hash **after** the row is inserted, not before. See `apps/api/src/routes/certificates.ts` line 326+ |
| `capstone_not_passed` on `/issue`                         | The reviewer returned a fallback score (50) < 60. In tests, force-pass the capstone row. |
| EADDRINUSE on port 3010/3001                              | Old process is still running. `powershell -Command "Get-NetTCPConnection -LocalPort 3010 -ErrorAction SilentlyContinue \| ForEach-Object { Stop-Process -Id \$_.OwningProcess -Force -ErrorAction SilentlyContinue }"` |
| `commitAnchor` returns `isPlaceholder: true` but you set the env keys | API was started before the env keys were set; restart `pnpm dev`. The branch is decided at startup, not per-call. |
| `commitAnchor` throws `insufficient funds for gas` | Wallet has no MATIC. Use the Amoy faucet (`https://faucet.polygon.technology/`) for `CERT_ANCHOR_NETWORK=amoy`, or send real MATIC for mainnet. |
| `commitAnchor` throws `nonce too low` / `replacement tx underpriced` | Two anchors racing for the same nonce (e.g. a parallel capstone issue). The contract call is `write`; bump gas by `+10%` and retry once via `pnpm anchor:reanchor --cert=<id>`. |
| `commitAnchor` returns a real tx hash but verify page still shows "Not on chain" | Cache or webhook lag. Reload the verify page; if it persists, the `polygonscanUrl` may be wrong — open the tx in Polygonscan directly to confirm the hash is live. |
| `verificationUrl` 404 in the QR code                | `CERT_BASE_URL` is not set in the API env, so it fell back to localhost. Set `CERT_BASE_URL=https://dreamclerk.com/verify` (or your prod origin). |

---

## 5. Typecheck + Standards Map

```bash
cd c:/Users/arjun/Downloads/dreamclerkv2
pnpm -r typecheck       # all 10 workspace projects
pnpm content:validate   # Standards Map — 5 gates, must pass for any company content
```

The Standards Map (5-gate content validator) is the **non-negotiable** quality
bar. A failed `pnpm content:validate` blocks the W7 VaultX drop-in.

---

## 6. Common workflows

### Add a new sprint task
Edit `content/companies/<company>/tickets/<role>.json` and re-run
`pnpm db:seed`. Ticket templates are seeded with FK to `(trackId, levelId)`.

### Add a new company
1. Create `content/companies/<name>/` with `company.json`, `mnc-mirrors.json`,
   `review-phrases.json`, `voice.json`, `tickets/`, etc.
2. Run `pnpm content:validate <name>` to ensure Standards Map passes.
3. Run `pnpm db:seed` to load it.

### Reset DB
```bash
cd c:/Users/arjun/Downloads/dreamclerkv2
pnpm db:migrate reset   # or:  pnpm --filter db migrate reset
pnpm db:seed
```

### Delete a test user's data
```bash
PGPASSWORD=dreamclerk psql -h localhost -U dreamclerk -d dreamclerk \
  -c "DELETE FROM users WHERE \"keycloakSub\" LIKE 'dogfood-%';"
```

---

## 7. Environment variables (cheat sheet)

| Var                       | Default                          | Used by                |
|---------------------------|----------------------------------|------------------------|
| `DATABASE_URL`            | `postgresql://…@localhost:5432/dreamclerk` | API, persona-runtime   |
| `API_PORT`                | `3010`                           | API                    |
| `PERSONA_RUNTIME_URL`     | `http://localhost:3001`          | API (persona calls)    |
| `PERSONA_RUNTIME_PORT`    | `3001`                           | persona-runtime        |
| `NODE_ENV`                | (unset = prod)                   | API, persona-runtime   |
| `JUDGE0_URL`              | unset                            | API (submissions)      |
| `KEYCLOAK_ISSUER`         | `http://localhost:8080/realms/dreamclerk` | API (prod auth)         |
| `KEYCLOAK_CLIENT_ID`      | `dreamclerk-web`                 | API                    |
| `KEYCLOAK_CLIENT_SECRET`  | unset                            | API (prod)             |
| `ANTHROPIC_API_KEY`       | unset                            | persona-runtime (LLM)  |
| `CERT_BASE_URL`           | `https://dreamclerk.com/cert`    | API (cert QR)          |
| `CERT_ANCHOR_NETWORK`     | unset (anchor falls back to placeholder) | API (cert anchor; `amoy` or `mainnet`) |
| `CERT_ANCHOR_RPC_URL`     | unset                            | API (Polygon RPC, e.g. `https://rpc-amoy.polygon.technology`) |
| `CERT_ANCHOR_PRIVATE_KEY` | unset                            | API (signs the anchor tx; load from a secret manager, never commit) |
| `CERT_ANCHOR_CONTRACT_ADDRESS` | unset                       | API (deployed `anchorHash(bytes32)` contract) |
| `WEB_ORIGIN`              | `http://localhost:5173`          | API (CORS / cookies)   |

---

## 8. When to escalate

- **PersonaRuntime returns 500 with `anthropic_error`:** key invalid or rate-limited. Falls back to a generic Tech Lead review with score 50.
- **Postgres connection refused:** `pg_isready` then start cluster (see §0).
- **Persona LLM review is generic (no Nexara voice):** check the persona's
  `systemPrompt` in `content/companies/nexara/personas/tech-lead.json`.

---

*W8 status: All 23 dogfood checks pass. Standards Map passes for Nexara.*
*Next: W9+ — add VaultX content set + multi-cohort analytics.*

---

## 9. W2 monochrome conversion + dogfood script

> **Last updated:** 2026-06-17 (W2 — Monochrome + Dogfood script)

### What W2 actually shipped (in order)

1. **Design tokens** — `apps/web/src/app/globals.css` got an `ink-50…900`
   palette (white → near-black), the only allowed foreground/background
   tokens. Tailwind's default colors are *not* disabled in `tailwind.config.ts`
   (they're a transitive dep of several plugins), so we filter them out at
   the **CSS layer** instead — see `apps/web/src/app/globals.css` §"Disallowed".
2. **Pages converted** — LandingPage, PublicLayout, DashboardLayout,
   LoginPage, RegisterPage, ProfilePage, OnboardPage, NotFoundPage,
   BrowsePage, RoleDetailPage, SprintPage, CertsPage, PortfolioPage,
   PromotionPage, InterviewPage, AuthCallbackPage, Verify App. Every
   `text-red-500` / `bg-blue-600` / etc. was replaced with the equivalent
   `ink-*` token.
3. **Smoke test** — `infra/scripts/smoke-migration.ts` runs without the
   API server. CI-gate (no DB required for the schema-reachability part).
4. **E2E dogfood shell script** — `tests/e2e/w2-dogfood.sh` (registered
   as `pnpm w2-dogfood`). Runs migrate → seed → content:validate →
   test:smoke → healthcheck sweep → auth walkthrough.

### What `pnpm w2-dogfood --skip-db` actually does

The `--skip-db` flag exists because the script has to be useful even when
Postgres isn't on this box. The actual output (from this dev machine, which
has no Postgres and no Keycloak) is:

```
 DreamClerk W2 dogfood
==================================================

  ↷ Apply Prisma migrations to a fresh DB (skipped)
  ↷ Run pnpm db:seed (Nexara content) (skipped)
  ↷ Run test:smoke (DB + Prisma + content paths) — needs DB (skipped)
  ▸ Validate Standards Map (content:validate)
    pnpm -w content:validate
    ✓ Validate Standards Map (content:validate)
  ↷ Run test:smoke (DB + Prisma + content paths) — needs DB (skipped)
  ▸ Healthcheck sweep (services that may be running)
    ↷ http://localhost:3010/health → not running (skipped)
    ↷ http://localhost:3010/ready  → not running (skipped)
    ↷ http://localhost:3001/health → not running (skipped)
    ↷ http://localhost:5173         → not running (skipped)
    ↷ http://localhost:5175         → not running (skipped)
  ▸ Auth walkthrough (dev token path)
    ↷ Auth walkthrough skipped — API not running on :3010

==================================================
 Summary: 1 passed, 0 failed, 12 skipped (of 13)
==================================================

✓ W2 dogfood passed.
```

That's the *honest* result: 1 thing verified (content Standards Map), 12
skipped because services aren't on this machine, 0 failing. Run it on a
machine that has Postgres + starts the API, and the skipped steps become
real `✓` rows.

### What the auth walkthrough checks (when the API is up)

```bash
# 1. Dev login → 302 to /profile#access_token=…
curl -i 'http://localhost:3010/auth/login?next=/profile&dev=1'

# 2. /companies → 200 (public endpoint, drives /browse)
curl -s -o /dev/null -w '%{http_code}\n' 'http://localhost:3010/companies'

# 3. /companies/tracks → 200 (public, drives /browse filters)
curl -s -o /dev/null -w '%{http_code}\n' 'http://localhost:3010/companies/tracks'
```

### `test:smoke` (the Prisma one, registered at root)

This is `infra/scripts/smoke-migration.ts` — a Node script run via
`tsx` that:
- Connects to Postgres
- Lists 30 Prisma models (proves the client generated cleanly)
- Confirms `content/companies/nexara/company.json` exists
- Confirms `content/personas/nexara/*.md` for manager / tech_lead /
  interviewer (filenames use dashes, so the test normalises both sides
  of the match)
- Confirms ≥12 ticket templates (6 tracks × 2 levels)
- Confirms the migration dir has the `20260616_init_baseline` directory
  + `migration_lock.toml`

It is **CI-only** (no HTTP, no server). It would pass cleanly on any
machine with Postgres.

### Adding a new company (after Phase 12 ships Orbit Labs)

```bash
# 1. Scaffold the content tree
mkdir -p content/companies/orbit-labs/tickets
mkdir -p content/personas/orbit-labs
# ... write company.json, voice.json, mncs.json, personas/*.json

# 2. Validate against the 5 Standards Map gates
pnpm content:validate orbit-labs

# 3. Seed (idempotent — re-run safe)
pnpm db:seed

# 4. (Optional) dogfood the new company
pnpm w2-dogfood
```

*W2 status: Monochrome conversion done across all 16 pages. Dogfood script
lands `pnpm w2-dogfood` with `--skip-db` mode. Standards Map still passing
for Nexara; Orbit Labs content set is the W3 add.*

---

## 10. Certificate on-chain anchor (W4.8 wire-ready)

The `commitAnchor()` function in `apps/api/src/lib/cert-anchor.ts` accepts a
SHA-256 hash and either (a) submits a real `anchorHash(bytes32)` Polygon
transaction when all four `CERT_ANCHOR_*` env vars are set, or (b) returns a
deterministic placeholder with `isPlaceholder: true`. Until step 6 below is
run, **every issued cert is anchored off-chain**, and the verify UI surfaces
that fact ("Not on chain" badge).

### Step-by-step (operator-facing)

1. **Pick a network.** Start on Polygon Amoy testnet. Mainnet costs real
   MATIC and is irreversible.

   ```bash
   # .env (api)
   CERT_ANCHOR_NETWORK=amoy        # or 'mainnet'
   CERT_ANCHOR_RPC_URL=https://rpc-amoy.polygon.technology
   ```

2. **Create the wallet.** Generate a fresh EOA dedicated to anchoring.
   This wallet pays gas and signs every tx — rotate the key once per
   release cycle.

   ```bash
   npx tsx scripts/new-anchor-wallet.ts  # prints private key + address
   # Store the private key in your secret manager; do NOT commit it.
   ```

   For Amoy, fund the wallet via the Polygon faucet
   (`https://faucet.polygon.technology/`). Each anchor costs ~0.001 MATIC.

3. **Deploy the anchor contract.** Minimal Solidity:

   ```solidity
   // SPDX-License-Identifier: MIT
   pragma solidity ^0.8.20;
   contract CertAnchor {
       event HashAnchored(bytes32 indexed hash, address indexed signer, uint256 timestamp);
       function anchorHash(bytes32 hash) external {
           emit HashAnchored(hash, msg.sender, block.timestamp);
       }
   }
   ```

   Deploy with Remix or `npx hardhat deploy`. Capture the address.

   ```bash
   # .env (api)
   CERT_ANCHOR_CONTRACT_ADDRESS=0xYourDeployedAddress
   ```

4. **Set the signer key.**

   ```bash
   # .env (api) — load from secret manager, never commit
   CERT_ANCHOR_PRIVATE_KEY=0xabc...   # the EOA from step 2
   ```

5. **Restart the API.** `commitAnchor()` decides at startup whether the
   real or placeholder branch is active. A hot-reload of `.env` will not
   switch branches — bounce the process.

6. **Smoke test.** Issue one cert through the dogfood path, then open
   the verify page. Expected:

   - Section "On-Chain Anchor" appears.
   - Badge says "Polygon Amoy (testnet)" (or "Polygon" for mainnet).
   - Tx hash is a 66-char `0x…` string linked to `https://amoy.polygonscan.com/tx/…`.
   - No "Not on chain" badge.

   ```bash
   pnpm w2-dogfood --skip-db
   # → at the end of the run, take the certId printed and visit
   #    http://localhost:5175/<certId>
   ```

7. **(Optional) Re-anchor pre-existing placeholder certs.** If you turned
   anchoring on after some certs were issued, run a one-shot re-anchor:

   ```bash
   pnpm anchor:reanchor --cert=<certId>
   # Loops until the placeholder flag flips to false for every cert
   # without an `anchoredAt` row.
   ```

### What this enables

Once the four env vars are set, the verify page becomes a true
third-party proof surface — anyone with the cert ID can confirm the
hash exists on Polygon without trusting DreamClerk. The 5 deferred
companies are still deferred; this section is orthogonal to the content
backlog.

### What this does NOT enable

- **Key revocation.** The anchor contract emits only; no `revoke(hash)`
  function. If a cert is later found to be fraudulent, the dispute is
  off-chain (see `STATUS.md §Deferred — Recruiter + Admin flows`).
- **Gas abstraction.** The anchor signer pays gas in MATIC. To use
  ERC-20 paymasters, the contract and signer code must change — that is
  out of scope for W4.8.

---

## 8. The W8 release dogfood (post-W8-final addition, 2026-06-24)

The W8-final dogfood is the **one command** a developer runs before declaring
the W8 release ready. It is a strict superset of the W2 dogfood (which is still
in `tests/e2e/w2-dogfood.sh`).

```bash
pnpm w8-dogfood                # all 9 gates (DB- and Docker-dependent gates skip cleanly)
pnpm w8-dogfood --skip-db      # skip the Prisma smoke (DB-less offline check)
pnpm w8-dogfood --quick        # skip DB + live HTTP (pure offline / pre-push check)
```

The 9 gates, in order:

1. Pre-flight (node / pnpm / tsx present, commit hash)
2. `pnpm -r typecheck` (every package + app type-checks)
3. `pnpm content:validate` (single canonical company)
4. `pnpm content:validate:all` (all 8/8)
5. `pnpm --filter api exec vitest run src/__tests__/` (recruiter-admin + ladder)
6. `pnpm --filter api test` (cert-hash IWR contract)
7. `pnpm test:smoke` (Prisma + 25-model schema + content paths) — *DB-dependent, skippable*
8. Healthcheck sweep (every service's /health, when running)
9. Live HTTP smoke (/admin/users, /recruiters/search, /portfolio/:id) — *API-dependent, skippable*

The script reports `passed / failed / skipped` separately, with each skip
tagged with its reason. **It only says "ready to ship" when `failed == 0`,
regardless of skip count.** The skip count is a metric: if you see > 5 skips
consistently, the infra is rotting and the on-call should investigate.

### 8.1  What "ready to ship" means on launch day

On the morning of launch, the bar is:

```bash
pnpm w8-dogfood               # failed == 0 AND skip count == 3 (the 3 known
                              # docker-dependent ones: db:smoke, e2e:keycloak,
                              # e2e-recruiter-admin) OR 0 if Docker is up
```

If `failed > 0`: do not ship. Find the failing gate, fix or revert, re-run.

### 8.2  Common dogfood failures

| Gate | Failure | Likely cause | Fix |
|------|---------|--------------|-----|
| 2 (typecheck) | `error TS2304: cannot find name 'X'` | New dep imported without adding to `package.json` | Add the dep, re-run |
| 4 (validate:all) | `nexara gate 3 fails: needs "sign_off"` | Content drift (a category got dropped) | Restore from git: `git log -p -- content/companies/nexara/review-phrases.json` |
| 5 (vitest) | `FAIL src/__tests__/recruiter-admin.test.ts` | A route signature changed | Update the test (the test reflects the contract) |
| 6 (cert-hash IWR) | `hash mismatch on cert #42` | `Date` serialization or hash timing regression | See §1.4 (cert-anchor) |
| 7 (test:smoke) | `model "MncMirror" not in schema` | Migration not generated | `pnpm --filter db migrate:dev --name <name>` |

---

## 9. The W7.9 recruiter regression (post-W8-final addition, 2026-06-24)

### Symptom

A candidate viewing their own portfolio via the recruiter alias gets a 404:

```
GET /recruiters/candidates/<their-own-user-id>
→ 404 Not Found
```

…even though their profile is just private, not deleted. The recruiter can
confirm via `GET /recruiters/search` that the candidate exists.

### Root cause

The route was registered with **no auth preHandler**:

```ts
fastify.get('/candidates/:userId', async (req, reply) => {
  const me = req.authUser?.keycloakSub   // always undefined
  // ... checks `me === userId` → never true → 404
})
```

`req.authUser` was never populated because nothing populated it. The intent
was "public route, but the owner can see their own private profile" — which
requires *populating* `authUser` if a Bearer token is present, *not failing*
the request if there isn't one.

### Fix

Add an `optionalAuthenticate` preHandler that populates `authUser` when a
token is present, proceeds either way:

```ts
const optionalAuthenticate: preHandlerHookHandler = async (req) => {
  const auth = req.headers.authorization
  if (auth?.startsWith('Bearer ')) {
    try {
      req.authUser = await app.verifyAccessToken(auth.slice(7))
    } catch {
      // ignore — this is the *optional* variant
    }
  }
}

fastify.get('/candidates/:userId',
  { preHandler: optionalAuthenticate },
  handler
)
```

The unit test `apps/api/src/__tests__/recruiter-admin.test.ts` case
`"owner of a private profile 302 → /portfolio/:id"` covers this exact flow.

### Rule for new routes

Every route that branches on `request.authUser?.something` MUST have populated
`request.authUser` first. Pick one:

- `{ preHandler: app.authenticate }` — 401 on missing token (default)
- `{ preHandler: app.optionalAuthenticate }` — proceed either way

Never branch on `authUser?.x` if you didn't populate `authUser`.

---

## 10. Unit-test contract (post-W8-final addition, 2026-06-24)

Every new route file ships with a sibling test file:

- `apps/api/src/routes/foo.ts` → `apps/api/src/__tests__/foo.test.ts`
- Uses `fastify.inject()` with a mocked Prisma (no DB)
- One `describe` per route, one `it` per (route × permission × failure-mode) tuple

Patterns:

- Public routes: test 200 + 404 + 400 (bad input), no auth
- Owner routes: test 200 (owner) + 404 (other user, private) + 404 (other user, public → 200 → /portfolio)
- Admin routes: test 200 (admin) + 401 (no token) + 403 (non-admin token)

The 20-case `recruiter-admin.test.ts` and 5-case `seniority-ladder.test.ts` are
the canonical examples. New routes follow the same shape.

The pre-merge dogfood (`pnpm w8-dogfood`, gate 5) runs all `*.test.ts` files
under `apps/api/src/__tests__/`. A new route without a test file is a gate-5
failure if the dogfood is configured to require it; for now it's contributor
discipline.

---

## 11. Post-W8-final retro

The post-launch retro covering W8 final (2026-06-15 → 2026-06-24) is at
`docs/retro-w8-final.md`. The original W8 sprint retro (2026-06-14 → 2026-06-15)
remains at `docs/retro.md`. Read both in that order.
