-- W6.2A: TicketHistory table — append-only audit log of every state change
-- to a SprintTask (ticket). Powers the portfolio "what did I work on" view
-- and the capstone "evidence of work" submission.
--
-- Append-only: rows are never updated or deleted. New rows are added on each
-- event (created, opened, committed, review-requested, approved, changes-requested,
-- merged, done, etc.).

CREATE TYPE "TicketEventKind" AS ENUM (
  'created',
  'committed',
  'review_requested',
  'approved',
  'changes_requested',
  'merged',
  'completed',
  'reopened',
  'note'
);

CREATE TABLE "ticket_history" (
  "id"        TEXT NOT NULL,
  "taskId"    TEXT NOT NULL,
  "userId"    TEXT NOT NULL,
  "kind"      "TicketEventKind" NOT NULL,
  "actorId"   TEXT,
  "note"      TEXT,
  "metaJson"  JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ticket_history_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ticket_history_taskId_createdAt_idx"
  ON "ticket_history" ("taskId", "createdAt" DESC);

CREATE INDEX "ticket_history_userId_createdAt_idx"
  ON "ticket_history" ("userId", "createdAt" DESC);

ALTER TABLE "ticket_history"
  ADD CONSTRAINT "ticket_history_taskId_fkey"
  FOREIGN KEY ("taskId") REFERENCES "sprint_tasks"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ticket_history"
  ADD CONSTRAINT "ticket_history_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
