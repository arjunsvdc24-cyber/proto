-- Crisis Mode v0.1 (SPEC §10.5.5)
-- Additive — applies cleanly on top of 20260616_init_baseline.

CREATE TYPE "CrisisStatus" AS ENUM ('in_progress', 'completed', 'expired');

CREATE TABLE "crisis_sessions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "scenarioSlug" TEXT NOT NULL,
    "track" TEXT NOT NULL,
    "status" "CrisisStatus" NOT NULL DEFAULT 'in_progress',
    "decision" JSONB,
    "score" INTEGER,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "crisis_sessions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "crisis_sessions_userId_startedAt_idx" ON "crisis_sessions"("userId", "startedAt");

ALTER TABLE "crisis_sessions" ADD CONSTRAINT "crisis_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
