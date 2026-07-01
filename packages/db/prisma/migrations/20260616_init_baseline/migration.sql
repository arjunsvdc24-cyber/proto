-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('student', 'admin');

-- CreateEnum
CREATE TYPE "WorkspaceType" AS ENUM ('monaco', 'penpot', 'hedgedoc', 'metabase', 'chatwoot', 'jupyterlite');

-- CreateEnum
CREATE TYPE "SeniorityName" AS ENUM ('intern', 'junior', 'mid', 'senior', 'lead');

-- CreateEnum
CREATE TYPE "MncMirrorRole" AS ENUM ('primary', 'secondary', 'influence');

-- CreateEnum
CREATE TYPE "StandardCategory" AS ENUM ('culture', 'task_language', 'review_voice', 'doc_style', 'interview_style', 'change_management', 'voice');

-- CreateEnum
CREATE TYPE "PhraseContext" AS ENUM ('blocking', 'approval', 'nit', 'question', 'compliment', 'escalation', 'sign_off');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('applied', 'interviewing', 'hired', 'rejected', 'withdrawn');

-- CreateEnum
CREATE TYPE "AssignmentStatus" AS ENUM ('active', 'completed', 'paused', 'abandoned');

-- CreateEnum
CREATE TYPE "SprintStatus" AS ENUM ('active', 'completed', 'cancelled');

-- CreateEnum
CREATE TYPE "TaskType" AS ENUM ('Bug', 'Feature', 'Research', 'Improvement');

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('todo', 'in_progress', 'in_review', 'done', 'blocked');

-- CreateEnum
CREATE TYPE "TaskPriority" AS ENUM ('P0', 'P1', 'P2', 'P3');

-- CreateEnum
CREATE TYPE "ReviewVerdict" AS ENUM ('Approved', 'NeedsChanges', 'Rejected');

-- CreateEnum
CREATE TYPE "XPReason" AS ENUM ('task_submitted', 'task_approved_first_pass', 'task_approved_after_rework', 'sprint_completed', 'promotion_passed', 'crisis_resolved', 'mentor_review', 'cross_functional_collaboration', 'late_submission_penalty', 'rejected_submission_penalty', 'capstone_passed', 'capstone_distinction');

-- CreateEnum
CREATE TYPE "InterviewDecision" AS ENUM ('pass', 'fail', 'pending');

-- CreateEnum
CREATE TYPE "CapstoneTier" AS ENUM ('pass', 'merit', 'distinction');

-- CreateEnum
CREATE TYPE "PersonaKind" AS ENUM ('manager', 'tech_lead', 'interviewer', 'colleague', 'client', 'hr', 'recruiter');

-- CreateEnum
CREATE TYPE "MessageRole" AS ENUM ('user', 'persona', 'system');

-- CreateEnum
CREATE TYPE "PortfolioItemKind" AS ENUM ('submission', 'review', 'capstone', 'certificate');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'student',
    "keycloakSub" TEXT,
    "preferredUsername" TEXT,
    "givenName" TEXT,
    "familyName" TEXT,
    "roles" TEXT[] DEFAULT ARRAY['student']::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "education" TEXT,
    "skills" TEXT[],
    "domains" TEXT[],
    "trackPreferences" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "bio" TEXT,
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "companies" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "tagline" TEXT,
    "description" TEXT,
    "culture" TEXT,
    "voice" TEXT NOT NULL,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "techStack" TEXT[],
    "historyMarkdown" TEXT,
    "logoUrl" TEXT,
    "brandColor" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_wiki" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "markdown" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "company_wiki_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_tracks" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "responsibilities" TEXT[],
    "requiredSkills" TEXT[],
    "techStack" TEXT[],
    "workspaceType" "WorkspaceType" NOT NULL DEFAULT 'monaco',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_tracks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seniority_levels" (
    "id" TEXT NOT NULL,
    "trackId" TEXT NOT NULL,
    "name" "SeniorityName" NOT NULL,
    "ordinal" INTEGER NOT NULL,
    "xpRequired" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seniority_levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mnc_mirrors" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "realMnc" TEXT NOT NULL,
    "role" "MncMirrorRole" NOT NULL,
    "notes" TEXT,

    CONSTRAINT "mnc_mirrors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_standards" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "category" "StandardCategory" NOT NULL,
    "standardMarkdown" TEXT NOT NULL,
    "sourceExcerpt" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "company_standards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_phrases" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "phrase" TEXT NOT NULL,
    "context" "PhraseContext" NOT NULL,
    "realMncExample" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_phrases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ticket_templates" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "trackId" TEXT NOT NULL,
    "levelId" TEXT NOT NULL,
    "jsonTemplate" JSONB NOT NULL,
    "acceptanceCriteriaJson" JSONB NOT NULL,
    "title" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "priority" TEXT NOT NULL,
    "difficulty" INTEGER NOT NULL,
    "estimatedHours" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "performance_metrics" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "metricName" TEXT NOT NULL,
    "definition" TEXT NOT NULL,
    "mnemonicEquivalent" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "performance_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sprint_ceremonies" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "frequency" TEXT NOT NULL,
    "formatMarkdown" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sprint_ceremonies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "applications" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "trackId" TEXT NOT NULL,
    "levelId" TEXT NOT NULL,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'applied',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recruiter_interviews" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "transcript" JSONB NOT NULL,
    "score" INTEGER NOT NULL,
    "decision" "ApplicationStatus" NOT NULL,
    "feedback" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recruiter_interviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_assignments" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "trackId" TEXT NOT NULL,
    "levelId" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endDate" TIMESTAMP(3),
    "status" "AssignmentStatus" NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "role_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sprints" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "ordinal" INTEGER NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),
    "status" "SprintStatus" NOT NULL DEFAULT 'active',
    "midSprintReviewAt" TIMESTAMP(3),
    "managerCheckIn" TEXT,
    "finalScore" DOUBLE PRECISION,
    "velocity" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sprints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sprint_tasks" (
    "id" TEXT NOT NULL,
    "sprintId" TEXT NOT NULL,
    "trackId" TEXT NOT NULL,
    "ticketTemplateId" TEXT,
    "externalId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "brief" TEXT NOT NULL,
    "type" "TaskType" NOT NULL,
    "priority" "TaskPriority" NOT NULL,
    "status" "TaskStatus" NOT NULL DEFAULT 'todo',
    "acceptanceCriteria" TEXT[],
    "resources" TEXT[],
    "dueAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sprint_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "submissions" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "files" JSONB NOT NULL,
    "notes" TEXT,
    "execOutput" TEXT,
    "execStderr" TEXT,
    "execExitCode" INTEGER,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_reviews" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "personaId" TEXT NOT NULL,
    "rubric" JSONB NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "verdict" "ReviewVerdict" NOT NULL,
    "comments" TEXT NOT NULL,
    "llmTokensIn" INTEGER,
    "llmTokensOut" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "xp_ledger" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "delta" INTEGER NOT NULL,
    "reason" "XPReason" NOT NULL,
    "refType" TEXT,
    "refId" TEXT,
    "submissionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "xp_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotion_interviews" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "levelFromId" TEXT NOT NULL,
    "levelToId" TEXT NOT NULL,
    "transcript" JSONB NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "decision" "InterviewDecision" NOT NULL,
    "feedback" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,

    CONSTRAINT "promotion_interviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "capstones" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "levelId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "brief" TEXT NOT NULL,
    "rubric" JSONB NOT NULL,
    "submissionId" TEXT,
    "reviewId" TEXT,
    "passed" BOOLEAN NOT NULL DEFAULT false,
    "tier" "CapstoneTier",
    "submittedAt" TIMESTAMP(3),
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "capstones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "certificates" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "trackId" TEXT NOT NULL,
    "levelId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "capstoneId" TEXT NOT NULL,
    "tier" "CapstoneTier" NOT NULL DEFAULT 'pass',
    "metrics" JSONB NOT NULL,
    "hash" TEXT NOT NULL,
    "qrPayload" TEXT NOT NULL,
    "durationWeeks" INTEGER NOT NULL,
    "pdfUrl" TEXT,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "certificates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "certificate_verifications" (
    "id" TEXT NOT NULL,
    "certificateId" TEXT NOT NULL,
    "accessedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ipHash" TEXT,
    "userAgent" TEXT,

    CONSTRAINT "certificate_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "personas" (
    "id" TEXT NOT NULL,
    "kind" "PersonaKind" NOT NULL,
    "name" TEXT NOT NULL,
    "companyId" TEXT,
    "displayTraits" TEXT[],
    "voicePresetKey" TEXT,
    "reviewPhrasesRef" TEXT,
    "systemPrompt" TEXT NOT NULL,
    "llmVendor" TEXT NOT NULL DEFAULT 'anthropic',
    "llmModel" TEXT NOT NULL DEFAULT 'claude-sonnet-4-6',
    "temperature" DOUBLE PRECISION NOT NULL DEFAULT 0.6,
    "maxTokens" INTEGER NOT NULL DEFAULT 800,
    "memoryWindow" INTEGER NOT NULL DEFAULT 20,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "personas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "threads" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "personaId" TEXT NOT NULL,
    "sprintId" TEXT,
    "taskId" TEXT,
    "context" JSONB,
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "threads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "messages" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "personaId" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "role" "MessageRole" NOT NULL,
    "content" TEXT NOT NULL,
    "tokensIn" INTEGER,
    "tokensOut" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "persona_sessions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "personaId" TEXT NOT NULL,
    "context" JSONB,
    "history" JSONB,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastActiveAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "persona_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "portfolio_items" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "PortfolioItemKind" NOT NULL,
    "refId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "portfolio_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "token_usage" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "personaId" TEXT,
    "vendor" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "tokensIn" INTEGER NOT NULL,
    "tokensOut" INTEGER NOT NULL,
    "costCents" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "token_usage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_keycloakSub_key" ON "users"("keycloakSub");

-- CreateIndex
CREATE UNIQUE INDEX "profiles_userId_key" ON "profiles"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "companies_slug_key" ON "companies"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "company_wiki_companyId_slug_key" ON "company_wiki"("companyId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "role_tracks_companyId_slug_key" ON "role_tracks"("companyId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "seniority_levels_trackId_name_key" ON "seniority_levels"("trackId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "mnc_mirrors_companyId_realMnc_key" ON "mnc_mirrors"("companyId", "realMnc");

-- CreateIndex
CREATE INDEX "company_standards_companyId_category_idx" ON "company_standards"("companyId", "category");

-- CreateIndex
CREATE INDEX "review_phrases_companyId_context_idx" ON "review_phrases"("companyId", "context");

-- CreateIndex
CREATE INDEX "ticket_templates_companyId_trackId_levelId_idx" ON "ticket_templates"("companyId", "trackId", "levelId");

-- CreateIndex
CREATE INDEX "performance_metrics_companyId_idx" ON "performance_metrics"("companyId");

-- CreateIndex
CREATE INDEX "sprint_ceremonies_companyId_idx" ON "sprint_ceremonies"("companyId");

-- CreateIndex
CREATE INDEX "applications_userId_status_idx" ON "applications"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "recruiter_interviews_applicationId_key" ON "recruiter_interviews"("applicationId");

-- CreateIndex
CREATE UNIQUE INDEX "role_assignments_applicationId_key" ON "role_assignments"("applicationId");

-- CreateIndex
CREATE INDEX "role_assignments_userId_status_idx" ON "role_assignments"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "sprints_assignmentId_ordinal_key" ON "sprints"("assignmentId", "ordinal");

-- CreateIndex
CREATE INDEX "sprint_tasks_sprintId_status_idx" ON "sprint_tasks"("sprintId", "status");

-- CreateIndex
CREATE INDEX "submissions_taskId_userId_idx" ON "submissions"("taskId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "ai_reviews_submissionId_key" ON "ai_reviews"("submissionId");

-- CreateIndex
CREATE INDEX "xp_ledger_userId_createdAt_idx" ON "xp_ledger"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "capstones_submissionId_key" ON "capstones"("submissionId");

-- CreateIndex
CREATE UNIQUE INDEX "capstones_reviewId_key" ON "capstones"("reviewId");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_capstoneId_key" ON "certificates"("capstoneId");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_hash_key" ON "certificates"("hash");

-- CreateIndex
CREATE INDEX "certificates_userId_issuedAt_idx" ON "certificates"("userId", "issuedAt");

-- CreateIndex
CREATE INDEX "certificate_verifications_certificateId_accessedAt_idx" ON "certificate_verifications"("certificateId", "accessedAt");

-- CreateIndex
CREATE INDEX "personas_companyId_kind_idx" ON "personas"("companyId", "kind");

-- CreateIndex
CREATE INDEX "threads_userId_personaId_idx" ON "threads"("userId", "personaId");

-- CreateIndex
CREATE INDEX "messages_threadId_createdAt_idx" ON "messages"("threadId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "persona_sessions_userId_personaId_key" ON "persona_sessions"("userId", "personaId");

-- CreateIndex
CREATE INDEX "portfolio_items_userId_kind_idx" ON "portfolio_items"("userId", "kind");

-- CreateIndex
CREATE INDEX "token_usage_userId_createdAt_idx" ON "token_usage"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_wiki" ADD CONSTRAINT "company_wiki_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_tracks" ADD CONSTRAINT "role_tracks_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seniority_levels" ADD CONSTRAINT "seniority_levels_trackId_fkey" FOREIGN KEY ("trackId") REFERENCES "role_tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mnc_mirrors" ADD CONSTRAINT "mnc_mirrors_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_standards" ADD CONSTRAINT "company_standards_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_phrases" ADD CONSTRAINT "review_phrases_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_templates" ADD CONSTRAINT "ticket_templates_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_templates" ADD CONSTRAINT "ticket_templates_trackId_fkey" FOREIGN KEY ("trackId") REFERENCES "role_tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_templates" ADD CONSTRAINT "ticket_templates_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES "seniority_levels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_metrics" ADD CONSTRAINT "performance_metrics_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sprint_ceremonies" ADD CONSTRAINT "sprint_ceremonies_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_trackId_fkey" FOREIGN KEY ("trackId") REFERENCES "role_tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES "seniority_levels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruiter_interviews" ADD CONSTRAINT "recruiter_interviews_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_trackId_fkey" FOREIGN KEY ("trackId") REFERENCES "role_tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES "seniority_levels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sprints" ADD CONSTRAINT "sprints_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "role_assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sprint_tasks" ADD CONSTRAINT "sprint_tasks_sprintId_fkey" FOREIGN KEY ("sprintId") REFERENCES "sprints"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sprint_tasks" ADD CONSTRAINT "sprint_tasks_trackId_fkey" FOREIGN KEY ("trackId") REFERENCES "role_tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sprint_tasks" ADD CONSTRAINT "sprint_tasks_ticketTemplateId_fkey" FOREIGN KEY ("ticketTemplateId") REFERENCES "ticket_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "sprint_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_reviews" ADD CONSTRAINT "ai_reviews_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_reviews" ADD CONSTRAINT "ai_reviews_personaId_fkey" FOREIGN KEY ("personaId") REFERENCES "personas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "xp_ledger" ADD CONSTRAINT "xp_ledger_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "xp_ledger" ADD CONSTRAINT "xp_ledger_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "submissions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_interviews" ADD CONSTRAINT "promotion_interviews_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "role_assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_interviews" ADD CONSTRAINT "promotion_interviews_levelFromId_fkey" FOREIGN KEY ("levelFromId") REFERENCES "seniority_levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_interviews" ADD CONSTRAINT "promotion_interviews_levelToId_fkey" FOREIGN KEY ("levelToId") REFERENCES "seniority_levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_interviews" ADD CONSTRAINT "promotion_interviews_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "capstones" ADD CONSTRAINT "capstones_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "role_assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "capstones" ADD CONSTRAINT "capstones_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES "seniority_levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "role_assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_trackId_fkey" FOREIGN KEY ("trackId") REFERENCES "role_tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES "seniority_levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_capstoneId_fkey" FOREIGN KEY ("capstoneId") REFERENCES "capstones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificate_verifications" ADD CONSTRAINT "certificate_verifications_certificateId_fkey" FOREIGN KEY ("certificateId") REFERENCES "certificates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personas" ADD CONSTRAINT "personas_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "threads" ADD CONSTRAINT "threads_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "threads" ADD CONSTRAINT "threads_personaId_fkey" FOREIGN KEY ("personaId") REFERENCES "personas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_personaId_fkey" FOREIGN KEY ("personaId") REFERENCES "personas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "threads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "persona_sessions" ADD CONSTRAINT "persona_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "persona_sessions" ADD CONSTRAINT "persona_sessions_personaId_fkey" FOREIGN KEY ("personaId") REFERENCES "personas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "portfolio_items" ADD CONSTRAINT "portfolio_items_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token_usage" ADD CONSTRAINT "token_usage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

