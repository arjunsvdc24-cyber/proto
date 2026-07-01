-- 2026-06-20: Add 'brand_lead' to PersonaKind enum.
--
-- 'partner' was already added by 20260620_partner_persona_kind earlier
-- in this same minute. This migration adds 'brand_lead' for two senior
-- IC leads (Greenstack Policy Lead, Pulse Media Brand Lead) where
-- brand voice is the primary review axis, not engineering quality.
-- Drift surfaced during a seed run on 2026-06-20 — the persona files
-- referenced a kind missing from the Postgres enum.

ALTER TYPE "PersonaKind" ADD VALUE IF NOT EXISTS 'brand_lead';