-- 2026-06-19: Add missing starterFiles column to sprint_tasks.
--
-- The 20260618_persona_kinds migration was created the same day
-- `starterFiles Json?` was added to the SprintTask model in schema.prisma,
-- but its migration.sql only covers the PersonaKind enum values. The
-- column was never created in the DB, so any `prisma.sprintTask.create()`
-- call that does not pass `starterFiles` works (column is nullable), but
-- any insert or update that *does* set `starterFiles` fails with:
--   The column `sprint_tasks.starterFiles` does not exist
--
-- This migration is the missing piece. Safe to apply because:
--   - The column is `JSONB` (matches Prisma `Json?`).
--   - Nullable, so no backfill is required.
--   - Idempotent: `IF NOT EXISTS` keeps re-runs harmless.

ALTER TABLE "sprint_tasks" ADD COLUMN IF NOT EXISTS "starterFiles" JSONB;
