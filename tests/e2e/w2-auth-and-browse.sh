#!/usr/bin/env bash
# tests/e2e/w2-auth-and-browse.sh
# ============================================================
# Bash E2E for the W2 flow: register → profile → browse.
#
# Uses the public Client Credentials + Resource Owner Password
# Credentials grants to drive the API. This bypasses the browser
# OIDC redirect dance so the test is reliable in CI and runs
# without a headed browser.
#
# Prereqs:
#   - Docker stack up (`docker compose up -d`).
#   - `pnpm keycloak:bootstrap-test-user` has provisioned the test
#     user in Keycloak AND copied the printed TEST_KEYCLOAK_SUB into
#     the .env used by the API.
#   - `pnpm db:seed` has run (publishes Nexara so /companies returns
#     at least one row).
#   - `pnpm db:seed:user` has run (upserts the test user row).
#
# Usage:
#   ./tests/e2e/w2-auth-and-browse.sh
# ============================================================

set -euo pipefail

API="${API:-http://localhost:3000}"
ISSUER="${KEYCLOAK_ISSUER:-http://localhost:8080/realms/dreamclerk}"
CLIENT_ID="${KEYCLOAK_CLIENT_ID:-dreamclerk-web}"
TEST_USERNAME="${TEST_USERNAME:-arjun-test}"
TEST_PASSWORD="${TEST_PASSWORD:-test1234}"

red()   { printf '\033[31m%s\033[0m\n' "$*"; }
green() { printf '\033[32m%s\033[0m\n' "$*"; }
blue()  { printf '\033[34m%s\033[0m\n' "$*"; }

step() { blue "▶ $*"; }
ok()   { green "✓ $*"; }
die()  { red   "✗ $*"; exit 1; }

# 1) Health check
step "1/8  GET /health"
HEALTH=$(curl -fsS "$API/health")
echo "$HEALTH" | grep -q '"ok"' || die "health check failed: $HEALTH"
ok "$HEALTH"

# 2) Direct grant: exchange username/password for tokens.
#    (This is enabled by `Direct Access Grants` on the client.
#     The dreamclerk-web client has it enabled ONLY in dev profile.
#     In prod we'd use authorization_code + PKCE.)
step "2/8  Keycloak direct grant → access_token"
TOKEN_BODY=$(curl -fsS -X POST \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "grant_type=password" \
  -d "client_id=$CLIENT_ID" \
  -d "username=$TEST_USERNAME" \
  -d "password=$TEST_PASSWORD" \
  "${ISSUER%/realms/*}/realms/dreamclerk/protocol/openid-connect/token")
ACCESS_TOKEN=$(echo "$TOKEN_BODY" | python3 -c "import json,sys; print(json.load(sys.stdin)['access_token'])")
[ -n "$ACCESS_TOKEN" ] || die "no access_token"
ok "got access_token (${#ACCESS_TOKEN} chars)"

# 3) Hit /auth/callback-equivalent: the API exchanges a code normally,
#    but for the E2E we just upsert via the /auth/me path.
#    First, /auth/me should 401 without a token.
step "3/8  GET /auth/me (no token) → 401"
HTTP=$(curl -s -o /dev/null -w '%{http_code}' "$API/auth/me")
[ "$HTTP" = "401" ] || die "expected 401, got $HTTP"
ok "401 as expected"

# 4) GET /auth/me with token → 200 + user shape
step "4/8  GET /auth/me (with token) → 200"
ME=$(curl -fsS -H "Authorization: Bearer $ACCESS_TOKEN" "$API/auth/me")
echo "$ME" | python3 -c "import json,sys; u=json.load(sys.stdin); assert u['preferredUsername']=='$TEST_USERNAME', u; print('  user.email=', u['email']); print('  user.roles=', u['roles'])"
ok "/auth/me returned the upserted user"

# 5) PUT /auth/me/skills → save skills
step "5/8  PUT /auth/me/skills"
SKILLS='["TypeScript","React","Node.js","PostgreSQL"]'
HTTP=$(curl -s -o /tmp/skills.json -w '%{http_code}' -X PUT \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"skills\":$SKILLS}" \
  "$API/auth/me/skills")
[ "$HTTP" = "200" ] || die "skills PUT failed: $HTTP $(cat /tmp/skills.json)"
ok "skills saved"

# 6) PUT /auth/me/track-preferences
step "6/8  PUT /auth/me/track-preferences"
HTTP=$(curl -s -o /tmp/tracks.json -w '%{http_code}' -X PUT \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"trackPreferences":["backend","fullstack"]}' \
  "$API/auth/me/track-preferences")
[ "$HTTP" = "200" ] || die "tracks PUT failed: $HTTP $(cat /tmp/tracks.json)"
ok "track preferences saved"

# 7) GET /auth/me again → skills and tracks should be persisted
step "7/8  GET /auth/me → skills + tracks persisted"
ME2=$(curl -fsS -H "Authorization: Bearer $ACCESS_TOKEN" "$API/auth/me")
echo "$ME2" | python3 -c "
import json, sys
u = json.load(sys.stdin)
p = u.get('profile') or {}
assert 'TypeScript' in p.get('skills', []), p
assert 'backend' in p.get('trackPreferences', []), p
print('  skills=', p['skills'])
print('  trackPreferences=', p['trackPreferences'])
"
ok "skills + tracks persisted"

# 8) GET /companies → 1+ company (Nexara) with openRoles > 0
step "8/8  GET /companies → at least 1 published company"
COMPANIES=$(curl -fsS "$API/companies")
echo "$COMPANIES" | python3 -c "
import json, sys
data = json.load(sys.stdin)
cos = data.get('companies', [])
assert len(cos) >= 1, 'no companies'
print('  companies=', [c['name'] for c in cos])
launch = next((c for c in cos if c['slug'] == 'orbit-labs'), None)
assert launch, 'orbit-labs not in companies list (launch company)'
assert launch['openRoles'] >= 1, f'orbit-labs has 0 open roles: {launch}'
print('  orbit-labs.openRoles=', launch['openRoles'])
"
ok "browse returned published companies with open roles"

green "============================================================"
green "W2 E2E PASSED: register → profile → browse"
green "============================================================"
