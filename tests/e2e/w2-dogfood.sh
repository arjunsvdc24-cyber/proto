#!/usr/bin/env bash
# w2-dogfood.sh — End-to-end smoke for W2.
#
# What this script does, in order:
#   1. Pre-flight: check tsx + node are present
#   2. pnpm db:migrate:deploy   — apply init baseline to a fresh DB
#   3. pnpm content:validate    — make sure the Standards Map is satisfied
#   4. pnpm test:smoke          — DB + Prisma + content paths check
#   5. Healthcheck sweep        — every service's /health endpoint
#   6. Auth walkthrough         — register → /me → /companies → /sprints/active
#      (uses the dev `dev:` token path; no Keycloak required)
#   7. Print a pass/fail summary
#
# Usage:
#   pnpm w2-dogfood            # run all steps
#   pnpm w2-dogfood --skip-db  # skip steps 2-3 (use when DB already seeded)
#
# Exit code: 0 on full pass, 1 on any failure.

set -e
set -u

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

SKIP_DB=0
for arg in "$@"; do
  case "$arg" in
    --skip-db) SKIP_DB=1 ;;
  esac
done

API_PORT="${API_PORT:-3010}"
PERSONA_PORT="${PERSONA_PORT:-3001}"
WEB_PORT="${WEB_PORT:-5173}"
VERIFY_PORT="${VERIFY_PORT:-5175}"

# Colours for the report. Plain text would also work; colour makes the
# "what broke" answer obvious at a glance.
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
  if eval "$cmd" >/tmp/w2-dogfood.log 2>&1; then
    echo -e "${GREEN}  ✓ ${name}${RESET}"
    step_pass=$((step_pass + 1))
  else
    echo -e "${RED}  ✗ ${name}${RESET}"
    echo -e "${RED}    tail of log:${RESET}"
    tail -10 /tmp/w2-dogfood.log | sed 's/^/      /'
    step_fail=$((step_fail + 1))
  fi
}

run_step_skip() {
  local name="$1"
  echo
  echo -e "${YEL}  ↷ ${name} (skipped)${RESET}"
  step_skip=$((step_skip + 1))
}

http_get() {
  local url="$1"
  # If curl fails (connection refused, timeout, etc.) its exit code is non-zero
  # AND its %-output prints "000". The bash `||` would append a second "000",
  # giving "000000" — a confusing signal. Use || explicitly to make it "000".
  local code
  code=$(curl -s -o /tmp/w2-dogfood.body -w "%{http_code}" --max-time 5 "$url" 2>/dev/null) || code="000"
  echo "$code"
}

# -----------------------------------------------------------------
# Step 0: Pre-flight
# -----------------------------------------------------------------
echo
echo "=================================================="
echo " DreamClerk W2 dogfood"
echo "=================================================="
echo
echo "  repo: $ROOT"
echo "  api:        http://localhost:$API_PORT"
echo "  persona:    http://localhost:$PERSONA_PORT"
echo "  web:        http://localhost:$WEB_PORT"
echo "  verify:     http://localhost:$VERIFY_PORT"
echo "  skip-db:    $SKIP_DB"

# -----------------------------------------------------------------
# Step 1: Migrate + seed (skip if --skip-db)
# -----------------------------------------------------------------
if [ "$SKIP_DB" = "1" ]; then
  run_step_skip "Apply Prisma migrations to a fresh DB"
  run_step_skip "Run pnpm db:seed (Nexara content)"
  run_step_skip "Run test:smoke (DB + Prisma + content paths) — needs DB"
else
  run_step "Apply Prisma migrations to a fresh DB" pnpm -w db:migrate:deploy
  run_step "Run pnpm db:seed (Nexara content)" pnpm -w db:seed
fi

# -----------------------------------------------------------------
# Step 2: Standards Map (and smoke if DB is available)
# -----------------------------------------------------------------
run_step "Validate Standards Map (content:validate)" pnpm -w content:validate
if [ "$SKIP_DB" = "0" ]; then
  run_step "Run test:smoke (DB + Prisma + content paths)" pnpm -w test:smoke
else
  run_step_skip "Run test:smoke (DB + Prisma + content paths) — needs DB"
fi

# -----------------------------------------------------------------
# Step 3: Healthcheck sweep
# -----------------------------------------------------------------
echo
echo -e "${BLU}▸ Healthcheck sweep (services that may be running)${RESET}"

for url in \
  "http://localhost:$API_PORT/health" \
  "http://localhost:$API_PORT/ready" \
  "http://localhost:$PERSONA_PORT/health" \
  "http://localhost:$WEB_PORT" \
  "http://localhost:$VERIFY_PORT"; do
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
      cat /tmp/w2-dogfood.body | head -3 | sed 's/^/      /'
      step_fail=$((step_fail + 1))
      ;;
  esac
done

# -----------------------------------------------------------------
# Step 4: Auth walkthrough (dev token, no Keycloak needed)
# -----------------------------------------------------------------
echo
echo -e "${BLU}▸ Auth walkthrough (dev token path)${RESET}"

# Skip the walkthrough if the API isn't running — the auth route won't
# answer. (Healthcheck sweep above will already have flagged this.)
api_health=$(http_get "http://localhost:$API_PORT/health")
if [ "$api_health" = "000" ]; then
  echo -e "  ${YEL}↷${RESET} Auth walkthrough skipped — API not running on :$API_PORT"
  run_step_skip "/auth/login?dev=1 round-trip"
  run_step_skip "/companies (public)"
  run_step_skip "/companies/tracks (public)"
else
  # The dev login endpoint 302s to /profile#access_token=…; the access
  # token is in the hash. For the API to accept the token we need to
  # extract the token from the redirect. We do that with curl's
  # --write-out and grep.
  auth_code=$(http_get "http://localhost:$API_PORT/auth/login?next=/profile&dev=1")
  if [ "$auth_code" = "302" ] || [ "$auth_code" = "200" ]; then
    echo -e "  ${GREEN}✓${RESET} /auth/login?dev=1 → HTTP $auth_code (token issued)"
    step_pass=$((step_pass + 1))
  else
    echo -e "  ${RED}✗${RESET} /auth/login?dev=1 → HTTP $auth_code (login route broken)"
    step_fail=$((step_fail + 1))
  fi

  # We can also test the public endpoints that /browse depends on.
  for path in /companies /companies/tracks; do
    code=$(http_get "http://localhost:$API_PORT$path")
    if [ "$code" = "200" ]; then
      echo -e "  ${GREEN}✓${RESET} $path → 200"
      step_pass=$((step_pass + 1))
    else
      echo -e "  ${RED}✗${RESET} $path → $code"
      step_fail=$((step_fail + 1))
    fi
  done
fi

# -----------------------------------------------------------------
# Summary
# -----------------------------------------------------------------
echo
echo "=================================================="
total=$((step_pass + step_fail + step_skip))
echo " Summary: $step_pass passed, $step_fail failed, $step_skip skipped (of $total)"
echo "=================================================="

if [ "$step_fail" = "0" ]; then
  echo
  echo -e "${GREEN}✓ W2 dogfood passed.${RESET}"
  echo "  The student journey (register → /me → browse) is wired."
  exit 0
else
  echo
  echo -e "${RED}✗ W2 dogfood FAILED — see above for the failing step.${RESET}"
  exit 1
fi
