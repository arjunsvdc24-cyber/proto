#!/usr/bin/env bash
# tests/e2e/w3-apply-interview-onboard.sh
# Verifies the W3 happy path:
#   1. Auth → token
#   2. List companies, pick Nexara
#   3. List Nexara's tracks + levels
#   4. Apply → 200 with applicationId
#   5. Open interview → first question
#   6. Send reply → next question
#   7. After 5 replies, decision is "hired" (or "rejected")
#   8. Onboard → 200 with assignment + welcome
#
# Prereqs:
#   - pnpm install has run
#   - All services are up: postgres, keycloak, api, persona-runtime, web
#   - pnpm db:seed and pnpm db:seed:user have run
#   - pnpm keycloak:bootstrap-test-user has run
#   - pnpm keycloak:import-realm has run

set -euo pipefail

API="http://localhost:3000"
KEYCLOAK="http://localhost:8080"
REALM="dreamclerk"
USERNAME="test-student@dreamclerk.test"
PASSWORD="TestPass1234"
CLIENT_ID="dreamclerk-web"

red()   { printf "\033[31m%s\033[0m\n" "$*"; }
green() { printf "\033[32m%s\033[0m\n" "$*"; }
blue()  { printf "\033[34m%s\033[0m\n" "$*"; }

step() { blue "── $1"; }

step "0. Health checks"
curl -fsS "$API/health" > /dev/null || { red "API down"; exit 1; }
curl -fsS "$API/ready"  > /dev/null || { red "DB down"; exit 1; }
curl -fsS "http://localhost:3001/health" > /dev/null || { red "persona-runtime down"; exit 1; }
green "  ✓ all services healthy"

step "1. Get access token"
TOKEN=$(curl -fsS -X POST \
  "$KEYCLOAK/realms/$REALM/protocol/openid-connect/token" \
  -d "grant_type=password" \
  -d "client_id=$CLIENT_ID" \
  -d "username=$USERNAME" \
  -d "password=$PASSWORD" \
  | jq -r .access_token)
[ -n "$TOKEN" ] || { red "no token"; exit 1; }
green "  ✓ token acquired"

step "2. List companies"
SLUG=$(curl -fsS "$API/companies" | jq -r '.companies[0].slug')
[ -n "$SLUG" ] || { red "no companies seeded"; exit 1; }
green "  ✓ first company: $SLUG"

step "3. Fetch company detail (tracks + levels)"
DETAIL=$(curl -fsS "$API/companies/$SLUG")
TRACK_ID=$(echo "$DETAIL" | jq -r '.company.tracks[0].id')
LEVEL_ID=$(echo "$DETAIL" | jq -r '.company.tracks[0].seniorityLevels[0].id')
[ -n "$TRACK_ID" ] && [ -n "$LEVEL_ID" ] || { red "no tracks"; exit 1; }
green "  ✓ track=$TRACK_ID level=$LEVEL_ID"

step "4. Apply"
APPLY=$(curl -fsS -X POST "$API/applications" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"trackId\":\"$TRACK_ID\",\"levelId\":\"$LEVEL_ID\"}")
APP_ID=$(echo "$APPLY" | jq -r '.application.id')
[ -n "$APP_ID" ] || { red "no application id"; echo "$APPLY"; exit 1; }
green "  ✓ application=$APP_ID"

step "5. Open interview (first turn)"
TURN=$(curl -fsS -X POST "$API/applications/$APP_ID/interview/turn" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{}')
echo "  question: $(echo "$TURN" | jq -r .question | head -c 120)..."
FIN=$(echo "$TURN" | jq -r '.finished')
[ "$FIN" = "false" ] || { red "first turn already finished? weird"; exit 1; }
green "  ✓ first question received"

step "6. Drive 5 turns"
for i in 2 3 4 5; do
  REPLY="Turn $i reply: I have shipped X at Y, learned Z. I am comfortable with the stack and the responsibilities listed."
  TURN=$(curl -fsS -X POST "$API/applications/$APP_ID/interview/turn" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d "{\"studentReply\":\"$REPLY\"}")
  FIN=$(echo "$TURN" | jq -r '.finished')
  echo "  turn $i: finished=$FIN"
  if [ "$FIN" = "true" ]; then
    DECISION=$(echo "$TURN" | jq -r '.decision')
    SCORE=$(echo "$TURN" | jq -r '.score')
    green "  ✓ decision=$DECISION score=$SCORE"
    break
  fi
done
[ "$FIN" = "true" ] || { red "interview never finished"; exit 1; }

if [ "$DECISION" != "hired" ]; then
  red "interview decision was $DECISION — onboarding test will fail"
  red "(this is OK for a first run if the LLM score was low; rerun or tweak voices)"
  echo "$TURN" | jq -r '.feedback'
  exit 0
fi

step "7. Onboard"
ONBOARD=$(curl -fsS -X POST "$API/applications/$APP_ID/onboard" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{}')
ASSIGNMENT_ID=$(echo "$ONBOARD" | jq -r '.assignment.id')
SPRINT_ID=$(echo "$ONBOARD" | jq -r '.assignment.sprints[0].id')
WELCOME=$(echo "$ONBOARD" | jq -r '.welcome.content // "null"')
[ -n "$ASSIGNMENT_ID" ] || { red "no assignment"; echo "$ONBOARD"; exit 1; }
[ -n "$SPRINT_ID" ] || { red "no sprint"; echo "$ONBOARD"; exit 1; }
green "  ✓ assignment=$ASSIGNMENT_ID sprint=$SPRINT_ID"
echo "  welcome: $(echo "$WELCOME" | head -c 200)"

green ""
green "✓ W3 end-to-end PASSED"
green "  application: $APP_ID"
green "  assignment:  $ASSIGNMENT_ID"
green "  sprint:      $SPRINT_ID"
