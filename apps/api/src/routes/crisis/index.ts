// apps/api/src/routes/crisis/index.ts
// ============================================================
// Crisis Mode v0.1 (SPEC §10.5.5)
// ============================================================
// Timed scenario drill: 15 min, one decision, one score.
// State machine: in_progress -> completed (user finished early)
//                       \-> expired   (timer ran out without decide)
//
// One in-flight session per user at a time. Once a session
// resolves, the user can start another (we don't gate, but the
// certificate pulls the best-of-all-time score).
// ============================================================

import type { FastifyPluginAsync } from 'fastify';
import type { Prisma } from 'db';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { prisma } from 'db';
import { getUserIdFromAuth } from '../../services/auth-helpers.js';
import { XP_REWARDS } from 'shared';

// ---------- Scenario loader ----------

// Crisis scenarios live at <repo>/content/crisis-scenarios. In dev, when the
// API is launched via `pnpm dev` from /app/apps/api, process.cwd() is
// /app/apps/api — so /content/crisis-scenarios would resolve to
// /app/apps/api/content/crisis-scenarios and miss. In production the API runs
// from /app and /content is correct. We walk up one directory if the local
// lookup fails so the same code works in both shapes.
function resolveScenariosDir(): string {
  const fromCwd = join(process.cwd(), 'content', 'crisis-scenarios');
  if (existsSync(fromCwd)) return fromCwd;
  const fromParent = join(process.cwd(), '..', '..', 'content', 'crisis-scenarios');
  if (existsSync(fromParent)) return fromParent;
  return fromCwd; // surface the original error path so the 500 is meaningful
}

const SCENARIOS_DIR = resolveScenariosDir();

type DecisionOption = {
  id: string;
  label: string;
  rationaleHint: string;
  score: number;
  feedback: string;
};

type Scenario = {
  slug: string;
  track: string;
  title: string;
  durationMinutes: number;
  company: string;
  voice: string;
  brief: string;
  facts: string[];
  decisions: DecisionOption[];
  voiceRules: string[];
  relatedStandard: string;
};

function loadScenario(slug: string): Scenario {
  const file = join(SCENARIOS_DIR, `${slug}.json`);
  const raw = readFileSync(file, 'utf-8');
  return JSON.parse(raw) as Scenario;
}

function listScenarioSlugs(): string[] {
  return readdirSync(SCENARIOS_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.replace(/\.json$/, ''));
}

// ---------- Validation ----------

const StartBodySchema = z.object({
  slug: z.string().min(1).optional(), // if omitted, pick first available
});

const DecideBodySchema = z.object({
  decisionId: z.string().min(1),
  rationale: z.string().max(2000).optional(),
});

// ---------- Helpers ----------

function computeScore(
  scenario: Scenario,
  decisionId: string,
  finishedEarly: boolean
): { score: number; option: DecisionOption | null } {
  const option = scenario.decisions.find((d) => d.id === decisionId) ?? null;
  if (!option) return { score: 0, option: null };
  // Small bonus for finishing before the buzzer (≤ 15% of base score).
  const earlyBonus = finishedEarly ? Math.round(option.score * 0.15) : 0;
  return { score: Math.min(100, option.score + earlyBonus), option };
}

async function resolveSession(userId: string, sessionId: string) {
  const session = await prisma.crisisSession.findUnique({ where: { id: sessionId } });
  if (!session) return null;
  if (session.userId !== userId) return null;
  return session;
}

// ---------- Routes ----------

const crisisRoutes: FastifyPluginAsync = async (app) => {
  // 1. Start a new crisis session
  app.post('/start', { onRequest: [app.authenticate] }, async (request, reply) => {
    const userId = await getUserIdFromAuth(request);
    const parsed = StartBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_body', detail: parsed.error.flatten() });

    // Refuse if there's already an in-progress session — keeps the
    // timer honest (no parallel drills, no score-shopping).
    const active = await prisma.crisisSession.findFirst({
      where: { userId, status: 'in_progress' },
    });
    if (active) {
      return reply.code(409).send({ error: 'session_in_progress', sessionId: active.id, endsAt: active.endsAt });
    }

    // Pick a scenario. Explicit slug → use it; otherwise first
    // matching the user's track, or first available.
    const available = listScenarioSlugs();
    if (available.length === 0) return reply.code(500).send({ error: 'no_scenarios_configured' });

    let slug: string | undefined = parsed.data.slug;
    if (!slug) {
      const profile = await prisma.profile.findUnique({ where: { userId } });
      const preferred = profile?.trackPreferences?.[0];
      const matched = preferred
        ? available.find((s) => loadScenario(s).track === preferred)
        : undefined;
      slug = matched ?? available[0];
    }
    if (!slug || !available.includes(slug)) {
      return reply.code(404).send({ error: 'unknown_scenario', available });
    }

    const scenario = loadScenario(slug);
    const startedAt = new Date();
    const endsAt = new Date(startedAt.getTime() + scenario.durationMinutes * 60_000);

    const session = await prisma.crisisSession.create({
      data: {
        userId,
        scenarioSlug: slug,
        track: scenario.track,
        status: 'in_progress',
        startedAt,
        endsAt,
      },
    });

    return reply.send({
      sessionId: session.id,
      slug,
      startedAt: session.startedAt,
      endsAt: session.endsAt,
      durationMinutes: scenario.durationMinutes,
    });
  });

  // 2. Get session state + (optionally) scenario brief
  app.get<{ Params: { id: string } }>(
    '/:id',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      const userId = await getUserIdFromAuth(request);
      const { id } = request.params;
      const session = await resolveSession(userId, id);
      if (!session) return reply.code(404).send({ error: 'not_found' });

      const scenario = loadScenario(session.scenarioSlug);
      const now = new Date();
      const remainingMs = Math.max(0, session.endsAt.getTime() - now.getTime());

      // Auto-expire if the clock ran out and the user fetched after.
      let status = session.status;
      let score = session.score;
      if (status === 'in_progress' && now > session.endsAt) {
        // No decision was made — score 0, status expired.
        await prisma.crisisSession.update({
          where: { id: session.id },
          data: { status: 'expired', completedAt: now, score: 0 },
        });
        status = 'expired';
        score = 0;
      }

      return reply.send({
        id: session.id,
        slug: session.scenarioSlug,
        track: session.track,
        status,
        startedAt: session.startedAt,
        endsAt: session.endsAt,
        remainingMs,
        decision: session.decision,
        score,
        // Scenario content — we always send brief/facts/decisions so
        // the page can hydrate without a second round-trip. We omit
        // the per-decision `score` + `feedback` fields until finish.
        scenario: {
          title: scenario.title,
          company: scenario.company,
          voice: scenario.voice,
          brief: scenario.brief,
          facts: scenario.facts,
          decisions: scenario.decisions.map((d) => ({
            id: d.id,
            label: d.label,
            rationaleHint: d.rationaleHint,
          })),
          voiceRules: scenario.voiceRules,
        },
      });
    }
  );

  // 3. Submit a decision. Locks the session.
  app.post<{ Params: { id: string } }>(
    '/:id/decide',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      const userId = await getUserIdFromAuth(request);
      const { id } = request.params;
      const parsed = DecideBodySchema.safeParse(request.body ?? {});
      if (!parsed.success) return reply.code(400).send({ error: 'invalid_body', detail: parsed.error.flatten() });

      const session = await resolveSession(userId, id);
      if (!session) return reply.code(404).send({ error: 'not_found' });
      if (session.status !== 'in_progress') {
        return reply.code(409).send({ error: 'session_not_open', status: session.status });
      }

      const now = new Date();
      if (now > session.endsAt) {
        // The buzzer beat them. Lock as expired.
        await prisma.crisisSession.update({
          where: { id: session.id },
          data: { status: 'expired', completedAt: now, score: 0 },
        });
        return reply.code(410).send({ error: 'session_expired' });
      }

      const scenario = loadScenario(session.scenarioSlug);
      const validIds = scenario.decisions.map((d) => d.id);
      if (!validIds.includes(parsed.data.decisionId)) {
        return reply.code(400).send({ error: 'unknown_decision', validIds });
      }

      const finishedEarly = true; // decide endpoint always finishes early
      const { score, option } = computeScore(scenario, parsed.data.decisionId, finishedEarly);
      if (!option) return reply.code(400).send({ error: 'decision_not_resolved' });

      const updated = await prisma.crisisSession.update({
        where: { id: session.id },
        data: {
          status: 'completed',
          completedAt: now,
          score,
          decision: {
            chosen: parsed.data.decisionId,
            rationale: parsed.data.rationale ?? null,
            decidedAt: now.toISOString(),
          },
        },
      });

      // Award XP. We only award on a real completion (status: completed).
      // Capped at CRISIS_RESOLVED even if the scenario rubric is over;
      // the score (0-100) is what shows up on the cert, XP is the flat bonus.
      await prisma.xPLedger.create({
        data: {
          userId,
          delta: XP_REWARDS.CRISIS_RESOLVED,
          reason: 'crisis_resolved',
          refType: 'crisis_session',
          refId: updated.id,
        },
      });

      return reply.send({
        id: updated.id,
        status: updated.status,
        score: updated.score,
        xpAwarded: XP_REWARDS.CRISIS_RESOLVED,
        feedback: option.feedback,
        decidedAt: now.toISOString(),
      });
    }
  );

  // 4. Finish without deciding (user wants to walk away). Score 0.
  app.post<{ Params: { id: string } }>(
    '/:id/finish',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      const userId = await getUserIdFromAuth(request);
      const { id } = request.params;
      const session = await resolveSession(userId, id);
      if (!session) return reply.code(404).send({ error: 'not_found' });
      if (session.status !== 'in_progress') {
        return reply.send({ id: session.id, status: session.status, score: session.score });
      }

      const now = new Date();
      const updated = await prisma.crisisSession.update({
        where: { id: session.id },
        data: { status: now > session.endsAt ? 'expired' : 'completed', completedAt: now, score: 0 },
      });
      return reply.send({ id: updated.id, status: updated.status, score: 0 });
    }
  );

  // 5. Best score across all sessions for the cert payload.
  app.get(
    '/me/best',
    { onRequest: [app.authenticate] },
    async (request) => {
      const userId = await getUserIdFromAuth(request);
      const best = await prisma.crisisSession.findFirst({
        where: { userId, status: { in: ['completed', 'expired'] } },
        orderBy: { score: 'desc' },
        select: { id: true, score: true, scenarioSlug: true, completedAt: true },
      });
      return { bestScore: best?.score ?? null, lastSessionId: best?.id ?? null };
    }
  );

  // 6. Post-Crisis Blameless Postmortem (Phase 5B).
  //
  //    When a session resolves, the user is expected to write a
  //    blameless postmortem — 4 sections, one per box in the rubric:
  //      - impact      : who was affected + for how long
  //      - rootCause   : the actual technical/systemic cause
  //      - whatWorked  : detections, mitigations, communications that held
  //      - whatChanges : concrete action items for the next sprint
  //
  //    The postmortem is always associated with the session. We store
  //    it on the existing `decision` JSON column under a `_postmortem`
  //    key (the column is already polymorphic — decision is stored
  //    there as `{ chosen, rationale, decidedAt }`). Bundling avoids a
  //    Prisma migration. The session status must be `completed` or
  //    `expired` before a postmortem can be saved — you can't reflect
  //    on a drill that's still ticking.

  type PostmortemShape = {
    impact: string;
    rootCause: string;
    whatWorked: string;
    whatChanges: string;
  };

  const emptyPostmortem = (): PostmortemShape => ({
    impact: '',
    rootCause: '',
    whatWorked: '',
    whatChanges: '',
  });

  const readPostmortem = (decision: unknown): PostmortemShape => {
    if (decision && typeof decision === 'object' && '_postmortem' in (decision as Record<string, unknown>)) {
      const pm = (decision as Record<string, unknown>)._postmortem as Partial<PostmortemShape>;
      return {
        impact: typeof pm.impact === 'string' ? pm.impact : '',
        rootCause: typeof pm.rootCause === 'string' ? pm.rootCause : '',
        whatWorked: typeof pm.whatWorked === 'string' ? pm.whatWorked : '',
        whatChanges: typeof pm.whatChanges === 'string' ? pm.whatChanges : '',
      };
    }
    return emptyPostmortem();
  };

  const writePostmortem = (decision: unknown, pm: PostmortemShape) => {
    const base: Record<string, unknown> =
      decision && typeof decision === 'object' ? { ...(decision as Record<string, unknown>) } : {};
    base._postmortem = pm;
    return base as unknown as Prisma.InputJsonValue;
  };

  app.get<{ Params: { id: string } }>(
    '/:id/postmortem',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      const userId = await getUserIdFromAuth(request);
      const { id } = request.params;
      const session = await resolveSession(userId, id);
      if (!session) return reply.code(404).send({ error: 'not_found' });
      return {
        sessionId: session.id,
        status: session.status,
        scenarioSlug: session.scenarioSlug,
        score: session.score,
        postmortem: readPostmortem(session.decision),
      };
    }
  );

  const PostmortemBody = z.object({
    impact: z.string().optional().default(''),
    rootCause: z.string().optional().default(''),
    whatWorked: z.string().optional().default(''),
    whatChanges: z.string().optional().default(''),
  });

  app.put<{ Params: { id: string } }>(
    '/:id/postmortem',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      const userId = await getUserIdFromAuth(request);
      const { id } = request.params;
      const session = await resolveSession(userId, id);
      if (!session) return reply.code(404).send({ error: 'not_found' });
      if (session.status === 'in_progress') {
        return reply.code(409).send({ error: 'session_in_progress' });
      }
      const parsed = PostmortemBody.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'invalid_body', issues: parsed.error.flatten() });
      }
      const merged = writePostmortem(session.decision, parsed.data);
      await prisma.crisisSession.update({
        where: { id: session.id },
        data: { decision: merged },
      });
      return { sessionId: session.id, postmortem: parsed.data };
    }
  );

  // 7. Auto-trigger — the SprintPage calls this on every mount.
  //
  //    The platform pins one crisis scenario per company: e.g. Nexara
  //    is "model drift", VaultX is "ledger mismatch". When the user's
  //    active sprint crosses a trigger day (default: day 5 = mid-sprint)
  //    AND they have no completed session for that scenario yet, the
  //    endpoint returns a non-null `sessionId` so the UI can open a
  //    banner. The user clicks "Start drill" and the existing POST /
  //    flow takes over from there.
  //
  //    One-shot per scenario: once a session resolves, the user is
  //    not pestered again for the same scenario.
  app.post(
    '/auto-check',
    { onRequest: [app.authenticate] },
    async (request) => {
      const userId = await getUserIdFromAuth(request);
      const available = listScenarioSlugs();
      if (available.length === 0) return { triggered: null, reason: 'no_scenarios_configured' };

      // Resolve the user's active sprint + its company slug.
      // Resolve the active sprint via roleAssignment.userId. The Sprint
      // table doesn't expose userId directly.
      const activeAssignment = await prisma.roleAssignment.findFirst({
        where: { userId, status: 'active' },
        select: { id: true, track: { select: { company: { select: { slug: true, name: true } } } } },
      });
      if (!activeAssignment) return { triggered: null, reason: 'no_active_sprint' };
      const companySlug = activeAssignment.track?.company?.slug;
      if (!companySlug) return { triggered: null, reason: 'no_company_for_sprint' };

      const active = await prisma.sprint.findFirst({
        where: { assignmentId: activeAssignment.id, status: 'active' },
        orderBy: { startedAt: 'desc' },
      });
      if (!active) return { triggered: null, reason: 'no_active_sprint_in_assignment' };

      // Find a scenario whose `company` matches the active company, else
      // fall back to the first available. (Most companies have exactly
      // one scenario; multi-scenario libs are a future W5C concern.)
      const matched = available
        .map((s) => ({ s, sc: loadScenario(s) }))
        .find((x) => x.sc.company.toLowerCase() === companySlug.toLowerCase());
      const slug = matched?.s ?? available[0];
      if (!slug) return { triggered: null, reason: 'no_scenarios_configured' };
      const scenario = matched?.sc ?? loadScenario(slug);

      // Day-of-sprint: 5 = mid-sprint review. (Start day is day 0.)
      const startedDay = active.startedAt.getTime();
      const now = new Date().getTime();
      const day = Math.floor((now - startedDay) / 86_400_000);
      const triggerDay = 5;
      if (day < triggerDay) {
        return { triggered: null, reason: 'before_trigger_day', day, triggerDay };
      }

      // Has the user already completed this scenario?
      const prior = await prisma.crisisSession.findFirst({
        where: { userId, scenarioSlug: slug, status: { in: ['completed', 'expired'] } },
      });
      if (prior) {
        return { triggered: null, reason: 'already_completed', scenarioSlug: slug };
      }

      // An in-flight session for this scenario already exists?
      const inFlight = await prisma.crisisSession.findFirst({
        where: { userId, scenarioSlug: slug, status: 'in_progress' },
      });
      if (inFlight) {
        return {
          triggered: {
            sessionId: inFlight.id,
            slug,
            title: scenario.title,
            company: scenario.company,
            endsAt: inFlight.endsAt,
            reason: 'in_flight',
          },
        };
      }

      // Auto-create the session so the user lands mid-drill, not on the
      // start screen. 15-min window regardless of trigger time.
      const startedAt = new Date();
      const endsAt = new Date(startedAt.getTime() + scenario.durationMinutes * 60_000);
      const session = await prisma.crisisSession.create({
        data: {
          userId,
          scenarioSlug: slug,
          track: scenario.track,
          status: 'in_progress',
          startedAt,
          endsAt,
        },
      });

      return {
        triggered: {
          sessionId: session.id,
          slug,
          title: scenario.title,
          company: scenario.company,
          endsAt,
          reason: 'auto_triggered',
        },
      };
    }
  );
};

export default crisisRoutes;
