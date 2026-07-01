# W2 — Auth + Profile + Browse

This doc walks through the W2 happy path end-to-end. The W2 milestone is
considered **done** when:

1. The Keycloak realm `dreamclerk` exists in the running container.
2. The dreamclerk-web public client is configured with `directAccessGrantsEnabled=true`.
3. The API exchanges Keycloak OIDC tokens and refuses unauthenticated requests.
4. The web app can sign a user in, save their profile, and list companies.
5. The shell-script E2E in `tests/e2e/w2-auth-and-browse.sh` passes.

## One-time setup (after `docker compose up -d`)

```bash
# 1. Bring the stack up.
docker compose up -d

# 2. Apply the W2 migration (adds user preferred_username/givenName/familyName/roles,
#    profile.trackPreferences, and Company.domain/description/voice/isPublished).
pnpm db:migrate

# 3. Seed published companies (Nexara) + tracks.
pnpm db:seed

# 4. Provision the test user inside Keycloak + the local DB.
pnpm keycloak:bootstrap-test-user
# (copy the printed TEST_KEYCLOAK_SUB into your .env)
TEST_KEYCLOAK_SUB=<uuid-from-step-4> pnpm db:seed:user
```

## Run the W2 flow

```bash
# Start the API and the web app.
pnpm --filter api dev &
pnpm --filter web dev &

# In another terminal, run the E2E.
./tests/e2e/w2-auth-and-browse.sh
```

The script tests:
- `GET /health` returns ok.
- Keycloak direct-grant issues an access token.
- `GET /auth/me` without a token → 401.
- `GET /auth/me` with a token → 200 + the upserted user.
- `PUT /auth/me/skills` and `PUT /auth/me/track-preferences` round-trip.
- `GET /companies` returns at least Nexara with `openRoles > 0`.

## Browser E2E (optional)

If you've installed Playwright (`pnpm add -D -w @playwright/test`), the
spec at `tests/e2e/w2-register-profile-browse.spec.ts` walks the actual
OIDC redirect through the browser. Run with:

```bash
pnpm test:e2e:w2
```

## Files in this milestone

- `infra/docker/keycloak/realm-export.json` — Keycloak realm with the
  `dreamclerk-web` public client + 3 realm roles.
- `apps/api/src/plugins/auth.ts` — JWKS verifier; decorates `request.authUser`.
- `apps/api/src/routes/auth.ts` — login, callback, refresh, logout, /me, /me/skills, /me/track-preferences.
- `apps/api/src/routes/companies.ts` — `/companies` + `/companies/:slug` (W3 wires up role listings).
- `apps/web/src/auth/auth-context.tsx` — in-memory access token, scheduled refresh.
- `apps/web/src/pages/LoginPage.tsx` + `AuthCallbackPage.tsx` + `ProfilePage.tsx`.
- `apps/web/src/pages/BrowsePage.tsx` — calls `/companies` and renders cards.
- `infra/scripts/seed-test-user.ts` — upserts a test user row.
- `infra/scripts/bootstrap-keycloak-test-user.ts` — creates the user inside Keycloak via the admin REST API.
- `tests/e2e/w2-auth-and-browse.sh` — the shell-based E2E.

---

# W4 — Full Candidate Loop (API E2E)

W4 closes the loop from "I just signed up" → "I worked a sprint → got
a review → earned XP". The W4 milestone is **done** when this spec
passes against a live API:

```bash
pnpm test:e2e:w4
```

## What it asserts

- Keycloak password grant issues an access token.
- `GET /auth/me` → 200, returns the test user.
- `GET /sprints/active` → 200, with a sprint pre-assigned to one of
  the three live companies (Nexara, Orbit Labs, or VaultX).
- `POST /submissions` returns a submission row **and** a fully-formed
  `AIReview` (score + verdict + comments) — proving the
  `LLM_VENDOR=local` tech-lead path is wired end-to-end.
- `GET /users/me/xp` returns ≥ 2 XP ledger entries (one for
  `task_submitted`, one for the review-derived award) — proving the
  W4.3 XP wiring is live.
- `GET /certificates` and `GET /certificates/:id/verify` respond
  (200/404), proving the W4.4 certificate surface is registered.

## Prereqs (one-time)

```bash
# 1. Stack up.
docker compose up -d

# 2. Apply migrations + seed.
pnpm db:migrate
pnpm db:seed              # Nexara / Orbit Labs / VaultX + tracks
pnpm db:seed:user         # upsert the test user
pnpm keycloak:bootstrap-test-user

# 3. Assign a sprint to the test user (script lives in W4 backlog —
#    once `pnpm db:assign-test-sprint` exists, run it. Until then,
#    the spec will skip with a clear message.)
```

## Running it

```bash
# 1. Start the API with the deterministic local vendor so the
#    tech-lead review is canned and offline.
LLM_VENDOR=local pnpm --filter api dev &

# 2. Run the spec.
pnpm test:e2e:w4
```

## Files in this milestone

- `tests/e2e/w4-candidate-loop-full.spec.ts` — the API E2E spec.
- `tests/e2e/playwright.w4.config.ts` — Playwright config (no
  browser, no web dev server — just the `request` fixture).
