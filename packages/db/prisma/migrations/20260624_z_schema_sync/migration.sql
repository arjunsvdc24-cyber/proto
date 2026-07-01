-- Schema sync — adds columns that exist in schema.prisma but were never
-- migrated. Caught by `pnpm db:seed` failing with P2022 on
-- `companies.embeds` during the W8-final bring-up audit.
--
-- Why: the W2 user-profile migration was renamed to sort after baseline
-- (init_baseline must run first because it creates `users` / `companies`),
-- but the W2 migration only added user/profile columns — it never added
-- the `embeds` column that the Company model has had for several weeks.
-- This migration closes the gap.
--
-- The W5 chat/mail/calendar migration also uses TypeScript-style types
-- (String/Boolean) instead of Postgres types (TEXT/BOOLEAN); that has
-- already been fixed in-place in this audit, no schema change needed.

ALTER TABLE "companies"
  ADD COLUMN IF NOT EXISTS "embeds" JSONB;
