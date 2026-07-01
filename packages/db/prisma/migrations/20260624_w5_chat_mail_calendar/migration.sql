-- ============================================================
-- DreamClerk W5.1A: chat-as-center (channels, mail, calendar)
-- Migration date: 20260624
-- ============================================================
-- Source of truth: ../../SPEC.md + plans/make-a-plan-to-bubbly-gray.md §7A
-- Per migration policy: additive only, applies cleanly on top of 20260616_init_baseline.

-- ============================================================
-- 1. ENUMS
-- ============================================================

CREATE TYPE "ChannelKind" AS ENUM (
  'general',
  'tickets',
  'incidents',
  'pr',
  'security',
  'random',
  'welcome',
  'track'
);

CREATE TYPE "ChannelMemberRole" AS ENUM ('member', 'admin');

CREATE TYPE "ChannelMessageKind" AS ENUM (
  'chat',
  'system',
  'teaching',
  'scenario',
  'ticket',
  'review',
  'announcement'
);

CREATE TYPE "MailKind" AS ENUM ('hr', 'client', 'leadership', 'peer', 'system');

CREATE TYPE "CalendarEventKind" AS ENUM (
  'standup',
  'one_on_one',
  'sprint_review',
  'promotion_interview',
  'ceremony',
  'crisis',
  'training',
  'social'
);

-- ============================================================
-- 2. CHANNELS
-- ============================================================

CREATE TABLE "channels" (
  "id"          TEXT          NOT NULL,
  "companyId"   TEXT          NOT NULL,
  "slug"        TEXT          NOT NULL,
  "name"        TEXT          NOT NULL,
  "kind"        "ChannelKind" NOT NULL DEFAULT 'general',
  "description" TEXT,
  "isPrivate"   BOOLEAN       NOT NULL DEFAULT false,
  "trackId"     TEXT,
  "createdAt"   TIMESTAMP(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3)  NOT NULL,
  CONSTRAINT "channels_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "channels_companyId_slug_key" ON "channels"("companyId", "slug");
CREATE INDEX "channels_companyId_kind_idx" ON "channels"("companyId", "kind");
CREATE INDEX "channels_companyId_isPrivate_idx" ON "channels"("companyId", "isPrivate");
CREATE INDEX "channels_trackId_idx" ON "channels"("trackId");

ALTER TABLE "channels" ADD CONSTRAINT "channels_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "channels" ADD CONSTRAINT "channels_trackId_fkey"
  FOREIGN KEY ("trackId") REFERENCES "role_tracks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ============================================================
-- 3. CHANNEL MEMBERS
-- ============================================================

CREATE TABLE "channel_members" (
  "id"         TEXT             NOT NULL,
  "channelId"  TEXT             NOT NULL,
  "userId"     TEXT             NOT NULL,
  "role"       "ChannelMemberRole" NOT NULL DEFAULT 'member',
  "joinedAt"   TIMESTAMP(3)        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastReadAt" TIMESTAMP(3),
  CONSTRAINT "channel_members_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "channel_members_channelId_userId_key" ON "channel_members"("channelId", "userId");
CREATE INDEX "channel_members_userId_channelId_idx" ON "channel_members"("userId", "channelId");

ALTER TABLE "channel_members" ADD CONSTRAINT "channel_members_channelId_fkey"
  FOREIGN KEY ("channelId") REFERENCES "channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "channel_members" ADD CONSTRAINT "channel_members_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ============================================================
-- 4. CHANNEL MESSAGES
-- ============================================================

CREATE TABLE "channel_messages" (
  "id"              TEXT                 NOT NULL,
  "channelId"       TEXT                 NOT NULL,
  "authorUserId"    TEXT,
  "authorPersonaId" TEXT,
  "body"            TEXT                   NOT NULL,
  "kind"            "ChannelMessageKind"   NOT NULL DEFAULT 'chat',
  "parentMessageId" TEXT,
  "meta"            JSONB,
  "createdAt"       TIMESTAMP(3)           NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "editedAt"        TIMESTAMP(3),
  CONSTRAINT "channel_messages_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "channel_messages_channelId_createdAt_idx" ON "channel_messages"("channelId", "createdAt" DESC);
CREATE INDEX "channel_messages_authorUserId_createdAt_idx" ON "channel_messages"("authorUserId", "createdAt" DESC);
CREATE INDEX "channel_messages_authorPersonaId_createdAt_idx" ON "channel_messages"("authorPersonaId", "createdAt" DESC);
CREATE INDEX "channel_messages_parentMessageId_idx" ON "channel_messages"("parentMessageId");

ALTER TABLE "channel_messages" ADD CONSTRAINT "channel_messages_channelId_fkey"
  FOREIGN KEY ("channelId") REFERENCES "channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "channel_messages" ADD CONSTRAINT "channel_messages_authorUserId_fkey"
  FOREIGN KEY ("authorUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "channel_messages" ADD CONSTRAINT "channel_messages_authorPersonaId_fkey"
  FOREIGN KEY ("authorPersonaId") REFERENCES "personas"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "channel_messages" ADD CONSTRAINT "channel_messages_parentMessageId_fkey"
  FOREIGN KEY ("parentMessageId") REFERENCES "channel_messages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ============================================================
-- 5. MAIL
-- ============================================================

CREATE TABLE "mail" (
  "id"         TEXT      NOT NULL,
  "companyId"  TEXT,
  "fromUserId" TEXT      NOT NULL,
  "toUserId"   TEXT      NOT NULL,
  "subject"    TEXT      NOT NULL,
  "body"       TEXT        NOT NULL,
  "kind"       "MailKind"  NOT NULL DEFAULT 'system',
  "isRead"     BOOLEAN     NOT NULL DEFAULT false,
  "sentAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "readAt"     TIMESTAMP(3),
  CONSTRAINT "mail_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "mail_toUserId_sentAt_idx" ON "mail"("toUserId", "sentAt" DESC);
CREATE INDEX "mail_toUserId_isRead_sentAt_idx" ON "mail"("toUserId", "isRead", "sentAt" DESC);
CREATE INDEX "mail_fromUserId_sentAt_idx" ON "mail"("fromUserId", "sentAt" DESC);
CREATE INDEX "mail_companyId_sentAt_idx" ON "mail"("companyId", "sentAt" DESC);

ALTER TABLE "mail" ADD CONSTRAINT "mail_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "mail" ADD CONSTRAINT "mail_fromUserId_fkey"
  FOREIGN KEY ("fromUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "mail" ADD CONSTRAINT "mail_toUserId_fkey"
  FOREIGN KEY ("toUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ============================================================
-- 6. CALENDAR EVENTS
-- ============================================================

CREATE TABLE "calendar_events" (
  "id"                 TEXT                 NOT NULL,
  "companyId"          TEXT                 NOT NULL,
  "kind"               "CalendarEventKind"    NOT NULL DEFAULT 'standup',
  "title"              TEXT                 NOT NULL,
  "description"        TEXT,
  "startsAt"           TIMESTAMP(3)           NOT NULL,
  "endsAt"             TIMESTAMP(3)           NOT NULL,
  "attendeeUserIds"   TEXT[]                 NOT NULL DEFAULT ARRAY[]::TEXT[],
  "createdByUserId"    TEXT,
  "createdByPersonaId" TEXT,
  "sourceTicketId"     TEXT,
  "sourceSubmissionId" TEXT,
  "createdAt"          TIMESTAMP(3)           NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "calendar_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "calendar_events_companyId_startsAt_idx" ON "calendar_events"("companyId", "startsAt");
CREATE INDEX "calendar_events_startsAt_idx" ON "calendar_events"("startsAt");

ALTER TABLE "calendar_events" ADD CONSTRAINT "calendar_events_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "calendar_events" ADD CONSTRAINT "calendar_events_createdByUserId_fkey"
  FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "calendar_events" ADD CONSTRAINT "calendar_events_createdByPersonaId_fkey"
  FOREIGN KEY ("createdByPersonaId") REFERENCES "personas"("id") ON DELETE SET NULL ON UPDATE CASCADE;
