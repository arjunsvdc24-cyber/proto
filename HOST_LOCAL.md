# HOST_LOCAL.md — run DreamClerk locally in 5 terminals

> **Read first:** This is the only supported local-host recipe as of W4.9.1.
> If `pnpm dev:all` is installed and the Postgres is running, you can
> collapse this to 2 terminals. Otherwise, the 5-terminal recipe below
> is the safest path to a working end-to-end loop.

## TL;DR

```bash
# Terminal 0 (one-time): install + start Postgres + migrate + seed
pnpm install
# (see §1 for Postgres — local install on :5433, or docker-compose on :5432)
pnpm db:migrate
pnpm db:seed

# Terminal 1: API           → http://localhost:3010
cd apps/api && pnpm dev

# Terminal 2: Persona-Runtime → http://localhost:3001
cd apps/persona-runtime && pnpm dev

# Terminal 3: Web (SPA)      → http://localhost:5173
cd apps/web && pnpm dev

# Terminal 4: Verify page    → http://localhost:5174
cd apps/verify && pnpm dev

# Terminal 5 (optional): Workspace editor
cd apps/workspace-editor && pnpm dev
```

Or, after running `pnpm install` once:

```bash
# 2-terminal alternative (after Postgres is up):
pnpm dev:all   # runs all 5 apps via concurrently
```

Then visit **http://localhost:5173** to walk the candidate loop.

---

## 1. Postgres — pick one

The repo's `infra/docker-compose.yml` and your local install will fight
for port 5432. **Pick one and stick with it** for the session.

### Option A — local Postgres on :5433 (current default in `.env.example`)

This is what the env file points to. If you already have a local PG on
:5432, just set up a second instance on :5433, then:

```bash
createdb -h localhost -p 5433 -U postgres dreamclerk
createuser -h localhost -p 5433 -U postgres -P dreamclerk
# password: dreamclerk_dev
```

### Option B — docker-compose on :5432 (no local PG needed)

```bash
docker compose -f infra/docker-compose.yml up -d postgres
# wait ~3s for the healthcheck
```

If you go with Option B, override `DATABASE_URL` in the root `.env`
to use port 5432 (the compose file's default).

---

## 2. Migrate + seed (one-time per DB)

```bash
pnpm db:migrate
pnpm db:seed
pnpm db:seed:user     # creates test Keycloak user (requires Keycloak up)
```

`pnpm db:seed` populates 8 companies, 14 tracks, and 8×4 personas. The
`pnpm content:validate:all` gate is a separate concern; run it after
editing any `content/companies/<slug>/` file.

---

## 3. The 5 terminals (or 1 if you use `dev:all`)

| # | App | Default port | What you'll see |
|---|---|---|---|
| 1 | `apps/api` | **3010** | Fastify logs, `/health` → 200 |
| 2 | `apps/persona-runtime` | **3001** | Express logs, LLM calls |
| 3 | `apps/web` | **5173** | Vite, hot-reload, public landing |
| 4 | `apps/verify` | **5174** | Vite, the public verify page |
| 5 | `apps/workspace-editor` | **5175** | Vite, the in-platform IDE |

> **Port drift is real (see AUDIT.md drift #8).** The root `.env`
> example uses 3010, the committed `.env` previously said 3000, and
> `docker-compose.yml` maps 4000. **Use 3010** — that's the env
> example's number and what `apps/api` actually listens on in dev.

---

## 4. The candidate loop in 30 seconds

1. Open http://localhost:5173 (public landing)
2. Click any company pill — they now route to `/browse` (W4.9.1 fix)
3. Sign in via `?dev=1` (top-right "Use dev login" button)
4. Pick a track → accept the offer → Day 1 onboarding
5. Open the first task → write any 400+-char message → submit
6. The AI review fires (`LocalTemplateClient` returns Approved on
   long structured submissions, NeedsChanges otherwise)
7. XP updates, sprint 1/3 marked complete, "Next sprint" available

If you see **"Not on chain"** on a cert, that means
`CERT_ANCHOR_*` env vars weren't set. With them unset, the
**mock** anchor path runs, the `commitAnchor()` lib returns
`isPlaceholder: false` and a deterministic txHash, and the verify
page now shows the **Polygon Amoy** badge correctly (W4.9.1 fix:
`apps/api/src/routes/certificates.ts:136,186,286` no longer
hardcode `isPlaceholder: true`).

---

## 5. LLM vendor — what runs with no env keys

As of W4.9.1, the default `LLM_VENDOR` is `local`, which dispatches:

- If `OLLAMA_URL` is **unset** → `LocalTemplateClient` (4 offline
  template files in `apps/persona-runtime/src/llm/templates/`,
  deterministic short responses, no network)
- If `OLLAMA_URL` is **set** → `LocalOllamaClient` (real local LLM)

To switch to a paid LLM, set in the root `.env`:

```
LLM_VENDOR=anthropic
ANTHROPIC_API_KEY=sk-ant-...
```

Other supported values: `openai`, `opusmax`.

---

## 6. Keycloak (only for tests that need real OIDC)

`?dev=1` mode does **not** need Keycloak — the API accepts a dev
header that bypasses JWT verification.

For the real-OIDC paths (e.g. `pnpm test:e2e:keycloak`):

```bash
docker compose -f infra/docker-compose.yml up -d keycloak
pnpm keycloak:import-realm   # prints where to click in the KC UI
pnpm keycloak:bootstrap-test-user
pnpm test:e2e:keycloak
```

Note: `e2e-keycloak.ts` is **fail-fast** when Keycloak is down. It's
intentional, not a bug. The script proves the JWKS path is wired
correctly when the realm is up. Without Keycloak, expect a sea of
`fetch failed` lines — that's the script telling you "I can't talk
to Keycloak; bring it up first."

---

## 7. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `pnpm dev:all` says "concurrently: not found" | `pnpm install` not run since W4.9.1 | `pnpm install` |
| API returns `EADDRINUSE :::3010` | Previous API still bound | `pnpm stop` (kills 3010, 3001, 5173-5175) |
| Web shows "Couldn't connect to API" | API on different port | Check root `.env` `API_PORT` |
| `?dev=1` returns 401 | API not started, or different port | `curl http://localhost:3010/health` |
| `pnpm db:migrate` says "Can't reach 5433" | Postgres not running, or on :5432 | See §1 |
| Cert page shows "Not on chain" | Expected without `CERT_ANCHOR_*` | That is the **honest** mock path; the badge says "Polygon Amoy (mock)" |
| Persona review returns `review_parse_failed` | `LLM_VENDOR=anthropic` with no key | `unset LLM_VENDOR` and restart persona-runtime |
| First chat message hangs ~30s then errors | `LLM_VENDOR=local` + Ollama running but no model | `ollama pull llama3.1` |

---

## 8. Stop everything

```bash
pnpm stop    # kills anything listening on 3010, 3001, 5173-5175
```

If you started Postgres via docker-compose:

```bash
docker compose -f infra/docker-compose.yml down
```

---

## 9. What this recipe does **not** cover

- **Recruiter / Admin flows** — those routes are stubbed in the
  schemas but the UI is not yet wired. The candidate loop is the
  only one demoable end-to-end as of W4.9.1.
- **Real on-chain anchoring** — see `docs/runbook.md §10` for the
  Amoy testnet + wallet + contract walkthrough. Without those env
  vars, the mock path runs and is labeled accordingly.
- **Production deploy** — see `infra/docker-compose.yml` and
  `docs/SPEC.md` for the prod profile gaps. Not in scope here.
