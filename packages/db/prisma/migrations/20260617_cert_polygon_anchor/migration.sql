-- W6.5.7 — Polygon testnet anchor (Amoy) for certificate integrity.
--
-- Adds four columns to `certificates` so the verify endpoint can surface a
-- public, on-chain-pointer reference for every issued certificate. The
-- anchor is recorded at issue time; txHash is a deterministic placeholder
-- until a real signer key is configured in production. The columns are
-- nullable so existing rows remain valid.
--
-- See apps/api/src/lib/cert-anchor.ts for the anchoring logic and
-- apps/web/src/pages/CertsPage.tsx for the verify-page UI.

ALTER TABLE "certificates"
  ADD COLUMN "chainId"        INTEGER,
  ADD COLUMN "network"        TEXT,
  ADD COLUMN "txHash"         TEXT,
  ADD COLUMN "anchoredAt"     TIMESTAMP(3);

-- Add an index on txHash for the (rare) case of looking up a certificate
-- by its on-chain pointer — e.g. a recruiter pasting a polygonscan URL.
CREATE INDEX "certificates_txHash_idx" ON "certificates" ("txHash");
