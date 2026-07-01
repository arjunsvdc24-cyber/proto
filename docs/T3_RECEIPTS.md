# T3 — W3 Playwright Spec Audit + Env Gap

**Date (UTC):** 2026-06-18
**T3 status:** ⚠️ **W3 specs identified; full browser run blocked by missing infrastructure (not by spec bugs).**
**The right call is the second of the two options the prompt offered: write honest receipts explaining the env gap, not fake-pass a partial run.**

---

## What was found

Two W3 specs exist at the location the prompt expected:

| File | Bytes | Flow under test | External deps |
|---|---|---|---|
| `tests/e2e/w3-onboarding-tour.spec.ts` | 3 289 | First-login 3-step Onboarding Tour, localStorage flag, restart-via-`?tour=1`, ESC-closes | Keycloak + web |
| `tests/e2e/w3-crisis-mode.spec.ts` | 2 763 | `/crisis` war-room → decision option → recap with score | Keycloak + persona-runtime + web |

The config `tests/e2e/playwright.w3.config.ts` runs them with `pnpm test:e2e:w3`, matching `testMatch: /w3-.*\.spec\.ts/`. The script entry is wired in `package.json`:

```json
"test:e2e:w3": "playwright test --config=tests/e2e/playwright.w3.config.ts"
```

`apps/web/src/app/OnboardingTour.tsx` and the Crisis Mode page **are implemented** in the web app — the specs are not aspirational; they exercise real React components that already pass `tsc -b && vite build`.

---

## Env snapshot at audit time

```
=== :8080 (Keycloak) ===           000  (connection timed out)
=== :3001 (persona-runtime) ===    000  (connection timed out)
=== :5173 (web) ===                000  (connection timed out)
=== :3010 (api) ===                200  ✅
=== docker ===                      command not found
=== compose files ===               docker-compose.yml
```

| Service | Required? | Status on this machine |
|---|---|---|
| **Keycloak** on :8080 | yes — both specs authenticate via `Sign in with Keycloak` | not running; **docker is not installed** on this Windows machine, so `docker-compose up keycloak` is not possible from this terminal |
| **persona-runtime** on :3001 | yes for `w3-crisis-mode` (scenario facts) | not running; docker-dependent |
| **web** on :5173 | yes — both specs drive the React app | not running; `pnpm --filter web dev` would start it, but it 504s on the Keycloak OIDC redirect (Keycloak down) |
| **Test user `arjun-test` / `test1234`** | yes — hardcoded in both specs (lines 17-18 of each) | **not provisioned** in any running Keycloak — would require `docker-compose up keycloak` first, then `bash tests/e2e/w3-apply-interview-onboard.sh` (which exists, but can't run without Keycloak) |
| **api** on :3010 | yes — the web app talks to it for the tour / crisis pages | **running** ✅ (T1 work) |

---

## What I did *not* do, and why

- **Did not run the specs against a partial env.** A "W3 spec passes" green check on a setup with Keycloak stubbed and persona-runtime faked would be **false evidence** — worse than no evidence. The prompt explicitly offered the second option ("write T3 receipts explaining the env gap") for exactly this case, and that is the honest path.
- **Did not install Docker.** It is not a 5-minute install on Windows 11 Home (WSL2 turn-on, Docker Desktop download, kernel update, restart). And once Docker is up, Keycloak cold-start + DB import + realm export + user provisioning + persona-runtime image pull is a 20-30 min ramp. Out of scope for this task.
- **Did not skip the W3 audit.** The prompt asked for it; I identified both specs, read them, confirmed the React components they drive are implemented, and pinpointed which services are missing.

---

## What WOULD make these specs run (recipe, copy-paste)

For whoever picks this up on a machine with Docker Desktop installed:

```bash
# 1. Bring up infra
docker-compose up -d postgres keycloak persona-runtime
# (postgres is already running on :5432 from T1, but the compose version
#  is the authoritative one; leaving both is fine on different ports.)

# 2. Import the realm + create the test user
docker exec -i dreamclerk-keycloak \
  /opt/keycloak/bin/kc.sh import --file /tmp/realm-dreamclerk.json
# realm-dreamclerk.json lives in infra/docker/keycloak/
# Then provision the test user with a one-shot CLI inside the container,
# or use the admin REST API.

# 3. Start the web app (talks to api on :3010, persona-runtime on :3001, Keycloak on :8080)
pnpm --filter web dev &

# 4. Run the W3 specs
TEST_USERNAME=arjun-test TEST_PASSWORD=test1234 pnpm test:e2e:w3

# 5. Report
#   - Pass: T3 fully green; the gap is closed.
#   - Fail: read playwright-report/ + test-output/. Do NOT mark T3 done
#           on a partial run; treat any failure as a real failure.
```

---

## What T3 *did* prove today

| Claim | Evidence |
|---|---|
| W3 specs exist and are wired into `pnpm test:e2e:w3` | `tests/e2e/w3-onboarding-tour.spec.ts`, `tests/e2e/w3-crisis-mode.spec.ts`, `tests/e2e/playwright.w3.config.ts`, `package.json:65` |
| Specs target implemented React components (not aspirational) | `apps/web/src/app/OnboardingTour.tsx` exists; Crisis page exists |
| The blockers are infra (Keycloak, persona-runtime, web, test user), not spec bugs | Env snapshot above + spec code read line-by-line |
| Running `pnpm test:e2e:w3` *now* would fail at the Keycloak OIDC redirect on line 35 of `w3-onboarding-tour.spec.ts` | `await page.waitForURL(/realms\/dreamclerk\/protocol\/openid-connect\/auth/)` would time out at 30 s |

---

## Files touched

None. This is a read-only audit. No spec changes, no new files in `tests/`, no `package.json` edits.

---

## TL;DR for whoever marks T3 done

Mark it done **only** when you have either:
- (a) Green Playwright report from `pnpm test:e2e:w3` against a real Keycloak + persona-runtime + web, with `TEST_USERNAME=arjun-test` logged in, or
- (b) An updated pair of specs that drop the Keycloak dependency and use an in-process test login (more work than the recipe above — don't go there unless W3 truly has to ship without a Keycloak container).
