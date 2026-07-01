// apps/api/src/services/scenario-scheduler.ts
//
// W5.1C: scenario scheduler — universal shell.
// Each company registers a scheduler that knows:
//   - which personas exist
//   - which channels exist
//   - which scenarios fire on which triggers (ticket.created, ticket.committed, etc.)
//   - which message templates render for each scenario
//
// For W5.1C, the scheduler is a *registry + dispatcher*. The actual persona
// content lives in the company's content/<company>/scenarios.json (W6.1 will
// populate for Nexara).
//
// Production-grade scheduling (delays, retries) is deferred to a BullMQ worker
// in a follow-up sprint; for now `trigger()` is synchronous and executes the
// immediate effects only.

import { prisma } from 'db';

export type ScenarioTrigger =
  | 'user.onboarded'
  | 'ticket.created'
  | 'ticket.assigned'
  | 'ticket.committed'
  | 'ticket.merged'
  | 'ticket.control_failure'
  | 'sprint.started'
  | 'sprint.ended'
  | 'review.submitted'
  | 'crisis.opened'
  | 'crisis.resolved';

export interface ScenarioEffect {
  /** Where to deliver the effect */
  kind: 'channel_message' | 'mail' | 'calendar_event';
  /** Channel slug (for channel_message) */
  channelSlug?: string;
  /** Mail recipients (for mail) */
  toUserId?: string;
  /** Persona to attribute the message to */
  personaKind:
    | 'manager'
    | 'tech_lead'
    | 'interviewer'
    | 'colleague'
    | 'client'
    | 'hr'
    | 'recruiter'
    | 'compliance_officer'
    | 'pm'
    | 'peer'
    | 'partner'
    | 'brand_lead'
    | 'system';
  /** Body template (supports {{var}} interpolation, expanded by trigger context) */
  bodyTemplate: string;
  /** Optional subject for mail */
  subjectTemplate?: string;
  /** Calendar event timing (minutes from now) */
  minutesFromNow?: number;
  durationMinutes?: number;
  eventKind?:
    | 'standup'
    | 'one_on_one'
    | 'sprint_review'
    | 'promotion_interview'
    | 'ceremony'
    | 'crisis'
    | 'training'
    | 'social';
}

export interface ScenarioDefinition {
  trigger: ScenarioTrigger;
  /** Filter: only fire for these track slugs (optional) */
  trackSlugs?: string[];
  /** Filter: only fire for these level names (optional) */
  levelNames?: string[];
  /** Effects to deliver (in order) */
  effects: ScenarioEffect[];
}

export interface CompanyScheduler {
  companySlug: string;
  personasByKind: Record<string, string>; // kind -> personaId
  channelsBySlug: Record<string, string>;  // slug -> channelId
  scenarios: ScenarioDefinition[];
}

const registry = new Map<string, CompanyScheduler>();

export function registerScheduler(s: CompanyScheduler): void {
  registry.set(s.companySlug, s);
}

export function getScheduler(companySlug: string): CompanyScheduler | undefined {
  return registry.get(companySlug);
}

export function listRegisteredCompanies(): string[] {
  return Array.from(registry.keys());
}

/**
 * Interpolate {{var}} placeholders in a template from a context object.
 */
function interpolate(template: string, ctx: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, k) => ctx[k] ?? `{{${k}}}`);
}

/**
 * Trigger scenarios for a company. Loads the companyId + main user, applies
 * each matching scenario's effects via direct Prisma writes (server-controlled,
 * so authorPersonaId is set legitimately here).
 */
export async function trigger(
  companySlug: string,
  triggerName: ScenarioTrigger,
  ctx: {
    userId: string;
    trackSlug?: string;
    levelName?: string;
    vars?: Record<string, string>;
  },
): Promise<{ fired: number; effects: string[] }> {
  const sched = registry.get(companySlug);
  if (!sched) return { fired: 0, effects: [] };

  const company = await prisma.company.findUnique({ where: { slug: companySlug } });
  if (!company) return { fired: 0, effects: [] };

  const matching = sched.scenarios.filter((s) => {
    if (s.trigger !== triggerName) return false;
    if (s.trackSlugs && ctx.trackSlug && !s.trackSlugs.includes(ctx.trackSlug)) return false;
    if (s.levelNames && ctx.levelName && !s.levelNames.includes(ctx.levelName)) return false;
    return true;
  });

  const vars = ctx.vars ?? {};
  const effects: string[] = [];

  for (const scen of matching) {
    for (const eff of scen.effects) {
      const personaId = sched.personasByKind[eff.personaKind] ?? null;
      try {
        if (eff.kind === 'channel_message' && eff.channelSlug) {
          const channelId = sched.channelsBySlug[eff.channelSlug];
          if (!channelId) continue;
          // ensure membership
          await prisma.channelMember.upsert({
            where: { channelId_userId: { channelId, userId: ctx.userId } },
            create: { channelId, userId: ctx.userId, role: 'member' },
            update: {},
          });
          await prisma.channelMessage.create({
            data: {
              channelId,
              authorPersonaId: personaId,
              authorUserId: null,
              body: interpolate(eff.bodyTemplate, vars),
              kind: 'scenario',
            },
          });
          effects.push(`channel:${eff.channelSlug}`);
        } else if (eff.kind === 'mail' && eff.toUserId) {
          await prisma.mail.create({
            data: {
              fromUserId: ctx.userId, // system sends on behalf of user; W6 can split
              toUserId: eff.toUserId,
              subject: eff.subjectTemplate ? interpolate(eff.subjectTemplate, vars) : '(no subject)',
              body: interpolate(eff.bodyTemplate, vars),
              kind: 'system',
              companyId: company.id,
            },
          });
          effects.push(`mail:${eff.toUserId}`);
        } else if (eff.kind === 'calendar_event') {
          const startsAt = new Date(Date.now() + (eff.minutesFromNow ?? 60) * 60_000);
          const endsAt = new Date(startsAt.getTime() + (eff.durationMinutes ?? 30) * 60_000);
          await prisma.calendarEvent.create({
            data: {
              companyId: company.id,
              kind: eff.eventKind ?? 'training',
              title: interpolate(eff.bodyTemplate.split('\n')[0] ?? 'Event', vars).slice(0, 200),
              description: interpolate(eff.bodyTemplate, vars),
              startsAt,
              endsAt,
              attendeeUserIds: [ctx.userId],
              createdByPersonaId: personaId,
            },
          });
          effects.push(`calendar:${eff.eventKind ?? 'event'}`);
        }
      } catch (err) {
        // Log + continue. A failed effect should not block the rest.
        // eslint-disable-next-line no-console
        console.error(`[scenario-scheduler] effect failed for ${companySlug}:`, err);
      }
    }
  }

  return { fired: matching.length, effects };
}
