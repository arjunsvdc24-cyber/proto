-- Migration: W2 user + profile additions
-- Adds fields needed by the Keycloak OIDC auth flow.

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "preferredUsername" TEXT,
  ADD COLUMN IF NOT EXISTS "givenName"         TEXT,
  ADD COLUMN IF NOT EXISTS "familyName"        TEXT,
  ADD COLUMN IF NOT EXISTS "roles"             TEXT[] NOT NULL DEFAULT ARRAY['student']::TEXT[];

ALTER TABLE "profiles"
  ADD COLUMN IF NOT EXISTS "trackPreferences"  TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Company: add fields needed by /companies browse endpoint.

ALTER TABLE "companies"
  ADD COLUMN IF NOT EXISTS "domain"        TEXT,
  ADD COLUMN IF NOT EXISTS "description"   TEXT,
  ADD COLUMN IF NOT EXISTS "voice"         TEXT,
  ADD COLUMN IF NOT EXISTS "isPublished"   BOOLEAN NOT NULL DEFAULT FALSE;

-- Backfill domain for any existing rows so NOT NULL semantics hold for the API.
UPDATE "companies" SET "domain" = 'SaaS' WHERE "domain" IS NULL;
UPDATE "companies" SET "voice"  = 'ship-fast' WHERE "voice" IS NULL;
ALTER TABLE "companies"
  ALTER COLUMN "domain" SET NOT NULL;
