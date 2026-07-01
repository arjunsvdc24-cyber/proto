@echo off
echo === Resolving all migrations as applied ===
for %%M in (20260614_w2_user_profile 20260616_init_baseline 20260617_cert_polygon_anchor 20260617_crisis_mode_v01 20260618_persona_kinds 20260619_sprint_task_starter_files 20260620_brand_lead_persona_kind) do (
  echo --- %%M ---
  docker exec -w /app/packages/db dreamclerk-api pnpm exec prisma migrate resolve --applied %%M 2>&1
)
echo === Deploy ===
docker exec -w /app/packages/db dreamclerk-api pnpm exec prisma migrate deploy 2>&1
