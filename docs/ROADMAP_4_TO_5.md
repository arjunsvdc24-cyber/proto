# 4 → 5 Plan: From "real pieces, broken loop" to "verified student journey"

**Goal:** A real student can sign up → be interviewed → work a sprint → earn a cert → have a stranger verify it.

**Audit baseline:** 4/10 (state-of-the-world, 2026-06-18). See [[../dreamclerkv2/docs/T3_RECEIPTS.md]] for what is and isn't currently runnable.

---

## What we are NOT going to do

- "Build to 10/10" in one session. That's many sessions of work. Pretending otherwise is exactly the fake-green-check the working-style memory says to avoid.
- Skip auth. Keycloak is the bottleneck — we're going to fix it, not stub it.
- Fake-pass the W3 specs by stubbing Keycloak. They prove the loop exists; stubbed versions prove nothing.

---

## The 6 steps (in order, each one must pass before the next)

### Step 1: Docker Desktop install (admin required)

**Why this step:** Keycloak, persona-runtime, web, redis, minio, judge0 are all docker-compose services. Without Docker, none of the rest of this plan is possible.

**Commands (run as Administrator):**

```powershell
# 1.1 Verify admin
whoami                          # should show ...\Administrator (or your admin user)

# 1.2 Install Docker Desktop via winget (silent, no UAC prompts)
winget install -e --id Docker.DockerDesktop --accept-package-agreements --accept-source-agreements

# 1.3 Wait for install + WSL2 backend download + kernel update (5-10 min)
# Docker Desktop will prompt for a system restart at the end of the kernel update

# 1.4 Restart, then verify
docker --version
docker run hello-world          # smoke test
```

**Receipt:** version string + `hello-world` output. ~30-45 min cold.

**What we get:** the 5 services we need can now start: postgres, keycloak, persona-runtime, web, redis.

> **Important:** the T1 work brought up Postgres on :5432 *without* docker (using a winget-installed Postgres). That's fine for T1/T2; for W3 we need *both* — the compose-managed one (which is the authoritative stack) on the same port is a conflict. The simplest move is to **stop the winget Postgres** before `docker-compose up -d postgres`, or change the compose file's port mapping. Pick one. **Recommended: stop the winget Postgres, let compose own :5432.**

---

### Step 2: Bring up the compose stack

```powershell
cd c:\Users\arjun\Downloads\dreamclerkv2

# 2.1 Stop the winget Postgres so compose can own :5432
Stop-Service postgresql-x64-16 -ErrorAction SilentlyContinue

# 2.2 Pull images in parallel
docker-compose pull

# 2.3 Start the 5 services we need
docker-compose up -d postgres keycloak persona-runtime web redis

# 2.4 Wait for healthchecks (keycloak is the slowest, ~60-90s)
docker-compose ps                 # all should show "(healthy)" or "Up"

# 2.5 Verify each
curl -sS -m 5 http://127.0.0.1:3010/health              # api (this is the host port for compose's api; check compose file)
curl -sS -m 5 http://127.0.0.1:8080/realms/master        # keycloak realm endpoint (should return JSON, not connection-refused)
curl -sS -m 5 http://127.0.0.1:3001/health              # persona-runtime
curl -sS -m 5 http://127.0.0.1:5173/                    # web
```

**Receipt:** 4 health endpoints all 200, keycloak realm JSON resolves.

---

### Step 3: Import the Keycloak realm + provision the test user

The repo has `infra/docker/keycloak/realm-dreamclerk.json` (we verified earlier in T3). Import it, then create `arjun-test`:

```powershell
# 3.1 Import the realm (one-shot)
docker exec -i dreamclerk-keycloak /opt/keycloak/bin/kc.sh import `
  --file /tmp/realm-dreamclerk.json

# 3.2 Get an admin token
$TOKEN = (curl -sS -X POST http://127.0.0.1:8080/realms/master/protocol/openid-connect/token `
  -d "grant_type=password" -d "client_id=admin-cli" `
  -d "username=admin" -d "password=admin" | ConvertFrom-Json).access_token

# 3.3 Create the test user in the dreamclerk realm
curl -sS -X POST http://127.0.0.1:8080/admin/realms/dreamclerk/users `
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" `
  -d '{"username":"arjun-test","enabled":true,"email":"arjun-test@dreamclerk.local"}'

# 3.4 Set the password
curl -sS -X PUT http://127.0.0.1:8080/admin/realms/dreamclerk/users/<user-id>/reset-password `
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" `
  -d '{"type":"password","value":"test1234","temporary":false}'
```

**Receipt:** admin token captured, user created, password set. The W2/W3 specs hardcode `arjun-test` / `test1234`, so this user MUST exist.

---

### Step 4: Run the W3 specs for real

```powershell
cd c:\Users\arjun\Downloads\dreamclerkv2
TEST_USERNAME=arjun-test TEST_PASSWORD=test1234 pnpm test:e2e:w3
```

**Expected:** both `w3-onboarding-tour.spec.ts` and `w3-crisis-mode.spec.ts` pass.

**Likely real failures (be ready to fix, not to skip):**
- The Crisis Mode spec calls a persona-runtime endpoint for scenario facts; the JSON shape may not match. Fix the spec or the route.
- The Onboarding Tour spec uses `localStorage`; check that `apps/web/src/app/OnboardingTour.tsx` actually reads/writes the right key.
- The Keycloak client ID may not match what `apps/web` expects; reconcile.

**Receipt:** `playwright-report/` index HTML + the test-output logs. Mark T3 done here, finally.

---

### Step 5: Wire one real route end-to-end with a real session

Pick the lowest-risk, highest-leverage one. Recommendation: `GET /api/me` (returns the signed-in user's profile from the OIDC token).

```powershell
# 5.1 Sign in as arjun-test, capture the access token
$TOKEN = (curl -sS -X POST http://127.0.0.1:8080/realms/dreamclerk/protocol/openid-connect/token `
  -d "grant_type=password" -d "client_id=dreamclerk-web" `
  -d "username=arjun-test" -d "password=test1234" | ConvertFrom-Json).access_token

# 5.2 Hit the protected route
curl -sS http://127.0.0.1:3010/api/me -H "Authorization: Bearer $TOKEN"
```

**Expected:** JSON with the user's id, email, name. **If this returns 200 with real data, the loop exists.**

**Receipt:** the JSON response, plus a screenshot of `apps/web` showing the user signed in (via the same Playwright specs, or a manual Puppeteer screenshot).

---

### Step 6: Issue one real cert in the monorepo + update README

```powershell
# 6.1 Drive the cert pipeline end-to-end (not the prototype backend-mvp/, the real one)
# This is the highest-leverage piece — it ties together auth + sprints + content + the anchor pipeline.
# Likely path: a Playwright spec that signs in → completes 1 sprint → submits capstone → cert issues → verify page renders.

# 6.2 Re-run T2 against the local Hardhat node (still running from T2; if it died, restart)
# 6.3 Render the receipt + screenshot
# 6.4 Update README.md to match T1-T6 reality (not "v0.1 MVP, one company")
```

**Receipt:** the real cert PDF (or PNG, depending on what the monorepo's pipeline produces), the anchor JSON, the receipt HTML, the screenshot, and the updated README.

---

## What "done" means for this 4 → 5 step

The product goes from 4/10 to 5/10 if and only if **all six receipts above exist and are linked in `docs/T5_RECEIPTS.md`**. If any one is missing, the score stays at 4.

The 5/10 is real because:
- A student CAN sign up (Step 3+5)
- A persona CAN interview them (Step 2, persona-runtime up)
- They CAN complete a sprint (Step 5+6)
- A cert CAN be issued (Step 6)
- A stranger CAN verify it (Step 4+6, the W3 specs prove the /crisis + onboarding pages; cert-verify is a separate small spec we can add)

What's still missing at 5/10:
- The other 5 companies (still 3 content sets, not 8)
- Voice quality is structural-only, not measured
- Amoy mainnet (still Hardhat)
- External dogfooders (none yet)

That's the 5 → 6 → 7 work for subsequent sessions.

---

## When you're ready

Restart the terminal as Administrator, run Step 1, paste the output back. I'll take it from there.