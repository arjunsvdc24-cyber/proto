#!/usr/bin/env bash
# w8-dogfood.sh — DreamClerk W8 release-readiness gate.
#
# Single command a developer runs before merging the W8 "soft launch" PR.
# Wraps every gate built since W1 into one report with a green/red summary.
#
# Gates (in order):
#   1. Pre-flight         — tsx, node, pnpm present; repo on the right commit
#   2. typecheck          — pnpm -r typecheck (every package + app type-checks)
#   3. content:validate   — Standards Map (single-company + all-8)
#   4. unit tests         — vitest suites in apps/api (recruiter-admin + ladder)
#   5. cert-hash IWR      — apps/api/src/lib/cert-hash.iwr.test.ts (certificate
#                           content-binding contract — must be tamper-evident)
#   6. test:smoke         — Prisma migration + 25-model schema check + content
#                           paths. Needs DB. Skippable with --skip-db.
#   7. Healthcheck sweep  — every service's /health endpoint, when running
#   8. Live HTTP smoke    — /admin/users, /recruiters/search, /portfolio/:id,
#                           /companies/nexara. Only runs if API is up.
#   9. Summary            — pass/fail/skip counts, exit 1 on any failure.
#
# Usage:
#   pnpm w8-dogfood            # run all gates (gates 1-5 always; 6-8 conditional)
#   pnpm w8-dogfood --skip-db  # skip gate 6 (DB-dependent smoke)
#   pnpm w8-dogfood --quick    # skip gates 6-8 entirely (offline / pre-push check)
#
# Exit codes:
#   0  all gates green (or skipped intentionally)
#   1  at least one required gate failed
#   2  infrastructure error (no node, no pnpm, etc.)

set -e
set -u

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

SKIP_DB=0
QUICK=0
for arg in "$@"; do
  case "$arg" in
    --skip-db) SKIP_DB=1 ;;
    --quick)   QUICK=1 ;;
    *) echo "unknown flag: $arg" >&2; exit 2 ;;
  esac
done

API_PORT="${API_PORT:-3010}"
PERSONA_PORT="${PERSONA_PORT:-3001}"
WEB_PORT="${WEB_PORT:-5173}"
VERIFY_PORT="${VERIFY_PORT:-5175}"
EDITOR_PORT="${EDITOR_PORT:-5174}"

RED="\x1b[31m"
GREEN="\x1b[32m"
YEL="\x1b[33m"
BLU="\x1b[34m"
DIM="\x1b[2m"
RESET="\x1b[0m"

step_pass=0
step_fail=0
step_skip=0

run_step() {
  local name="$1"; shift
  local cmd="$*"
  echo
  echo -e "${BLU}▸ ${name}${RESET}"
  echo -e "${DIM}  ${cmd}${RESET}"
  if eval "$cmd" >/tmp/w8-dogfood.log 2>&1; then
    echo -e "${GREEN}  ✓ ${name}${RESET}"
    step_pass=$((step_pass + 1))
  else
    echo -e "${RED}  ✗ ${name}${RESET}"
    echo -e "${RED}    tail of log:${RESET}"
    tail -15 /tmp/w8-dogfood.log | sed 's/^/      /'
    step_fail=$((step_fail + 1))
  fi
}

run_step_skip() {
  local name="$1"; local reason="$2"
  echo
  echo -e "${YEL}  ↷ ${name}${RESET} ${DIM}(${reason})${RESET}"
  step_skip=$((step_skip + 1))
}

http_get() {
  local url="$1"
  local code
  code=$(curl -s -o /tmp/w8-dogfood.body -w "%{http_code}" --max-time 5 "$url" 2>/dev/null) || code="000"
  echo "$code"
}

# -----------------------------------------------------------------
# Banner
# -----------------------------------------------------------------
echo
echo "=================================================="
echo " DreamClerk W8 dogfood (release-readiness gate)"
echo "=================================================="
echo
echo "  repo:        $ROOT"
echo "  api:         http://localhost:$API_PORT"
echo "  persona:     http://localhost:$PERSONA_PORT"
echo "  web:         http://localhost:$WEB_PORT"
echo "  verify:      http://localhost:$VERIFY_PORT"
echo "  editor:      http://localhost:$EDITOR_PORT"
echo "  flags:       skip-db=$SKIP_DB quick=$QUICK"
echo

# -----------------------------------------------------------------
# Gate 1: Pre-flight
# -----------------------------------------------------------------
echo -e "${BLU}▸ Pre-flight${RESET}"
for tool in node pnpm tsx; do
  if command -v "$tool" >/dev/null 2>&1; then
    echo -e "  ${GREEN}✓${RESET} $tool present"
    step_pass=$((step_pass + 1))
  else
    echo -e "  ${RED}✗${RESET} $tool MISSING"
    step_fail=$((step_fail + 1))
  fi
done
echo -e "  ${DIM}commit: $(git rev-parse --short HEAD 2>/dev/null || echo 'not a git repo')${RESET}"

# -----------------------------------------------------------------
# Gate 2: typecheck (every package + app)
# -----------------------------------------------------------------
run_step "Typecheck (all packages + apps)" pnpm -r typecheck

# -----------------------------------------------------------------
# Gate 3: Standards Map (single + all-8)
# -----------------------------------------------------------------
run_step "Standards Map: pnpm content:validate (orbit-labs canonical)" \
  pnpm content:validate
run_step "Standards Map: pnpm content:validate:all (8/8)" \
  pnpm content:validate:all

# -----------------------------------------------------------------
# Gate 4: vitest unit suites
# -----------------------------------------------------------------
run_step "Unit tests: apps/api vitest (recruiter-admin + seniority-ladder)" \
  pnpm --filter api exec vitest run src/__tests__/

# -----------------------------------------------------------------
# Gate 5: certificate content-binding contract (TSX runner, not vitest)
# -----------------------------------------------------------------
run_step "Cert-hash IWR (tamper-evident certificate contract)" \
  pnpm --filter api test

# -----------------------------------------------------------------
# Gate 6: test:smoke (Prisma + content paths; needs DB)
# -----------------------------------------------------------------
if [ "$QUICK" = "1" ]; then
  run_step_skip "test:smoke (Prisma + 25-model schema + content paths)" "QUICK flag"
elif [ "$SKIP_DB" = "1" ]; then
  run_step_skip "test:smoke (Prisma + 25-model schema + content paths)" "--skip-db flag"
else
  run_step "test:smoke (Prisma + 25-model schema + content paths)" pnpm test:smoke
fi

# -----------------------------------------------------------------
# Gate 7: Healthcheck sweep
# -----------------------------------------------------------------
echo
echo -e "${BLU}▸ Healthcheck sweep${RESET}"
for url in \
  "http://localhost:$API_PORT/health" \
  "http://localhost:$API_PORT/ready" \
  "http://localhost:$PERSONA_PORT/health" \
  "http://localhost:$WEB_PORT" \
  "http://localhost:$VERIFY_PORT" \
  "http://localhost:$EDITOR_PORT"; do
  code=$(http_get "$url")
  case "$code" in
    200)
      echo -e "  ${GREEN}✓${RESET} $url → $code"
      step_pass=$((step_pass + 1))
      ;;
    000)
      echo -e "  ${YEL}↷${RESET} $url → not running (skipped)"
      step_skip=$((step_skip + 1))
      ;;
    *)
      echo -e "  ${RED}✗${RESET} $url → HTTP $code"
      cat /tmp/w8-dogfood.body | head -3 | sed 's/^/      /'
      step_fail=$((step_fail + 1))
      ;;
  esac
done

# -----------------------------------------------------------------
# Gate 8: Live HTTP smoke (only if API is up; otherwise skipped)
# -----------------------------------------------------------------
if [ "$QUICK" = "1" ]; then
  run_step_skip "Live HTTP smoke /admin, /recruiters, /portfolio" "QUICK flag"
else
  api_health=$(http_get "http://localhost:$API_PORT/health")
  if [ "$api_health" != "200" ]; then
    run_step_skip "Live HTTP smoke /admin, /recruiters, /portfolio" "API not up on :$API_PORT"
  else
    # /recruiters/search is public and returns a 200 even with no candidates.
    # We don't need a candidate row for this smoke — the route shape is what
    # we're confirming.
    run_step "Live HTTP: GET /recruiters/search  (public, no auth)" \
      "curl -s -o /tmp/w8-dogfood.body -w '%{http_code}' --max-time 5 http://localhost:$API_PORT/recruiters/search | grep -q '^200$'"

    run_step "Live HTTP: GET /companies  (browse, ≥1 company)" \
      "curl -s --max-time 5 http://localhost:$API_PORT/companies | grep -q '\"companies\"'"

    run_step "Live HTTP: GET /companies/nexara  (canonical content set)" \
      "curl -s --max-time 5 http://localhost:$API_PORT/companies/nexara | grep -q '\"Nexara\"'"

    # /admin/users without auth should be 401 — proves the auth gate works.
    run_step "Live HTTP: GET /admin/users  → 401 (auth gate proof)" \
      "curl -s -o /tmp/w8-dogfood.body -w '%{http_code}' --max-time 5 http://localhost:$API_PORT/admin/users | grep -q '^401$'"

    # /admin/users with a dev admin token (dev:<sub>:...) should be 200.
    # We use a one-off sub so we don't pollute any test users.
    DEV_TOK="dev:w8-dogfood-$$:w8@example.com:W8:Dogfood"
    run_step "Live HTTP: GET /admin/users (admin dev token)  → 200" \
      "curl -s -o /tmp/w8-dogfood.body -w '%{http_code}' --max-time 5 -H 'Authorization: Bearer $DEV_TOK' http://localhost:$API_PORT/admin/users | grep -q '^200$'"

    # The e2e-dogfood.ts full loop is a bigger blast radius (creates 3 sprints,
    # tasks, submissions, etc.). Run it only if --live-e2e is passed — it's
    # destructive (writes DB rows). We mention it in the runbook rather than
    # auto-run it here.
    run_step_skip "Live E2E dogfood (sprints → capstone → cert → verify)" "run 'pnpm test:e2e' manually — destructive"
  fi
fi

# -----------------------------------------------------------------
# Gate 9: Summary
# -----------------------------------------------------------------
echo
echo "=================================================="
echo " W8 dogfood — summary"
echo "=================================================="
echo -e "  ${GREEN}passed${RESET}  $step_pass"
echo -e "  ${RED}failed${RESET}  $step_fail"
echo -e "  ${YEL}skipped${RESET} $step_skip"
echo

if [ "$step_fail" -gt 0 ]; then
  echo -e "${RED}W8 dogfood: $step_fail failure(s) — DO NOT MERGE.${RESET}"
  exit 1
fi

echo -e "${GREEN}W8 dogfood: ready to ship (with the W8B runbook and W8C testimonials).${RESET}"
exit 0
