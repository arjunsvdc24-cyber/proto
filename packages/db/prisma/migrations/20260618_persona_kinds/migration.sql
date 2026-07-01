-- Bring the Postgres PersonaKind enum into sync with schema.prisma.
-- The init baseline captured an older subset; later persona work added
-- pm, peer, and compliance_officer.
ALTER TYPE "PersonaKind" ADD VALUE IF NOT EXISTS 'pm';
ALTER TYPE "PersonaKind" ADD VALUE IF NOT EXISTS 'peer';
ALTER TYPE "PersonaKind" ADD VALUE IF NOT EXISTS 'compliance_officer';
