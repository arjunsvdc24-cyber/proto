// apps/api/src/services/user-onboarding.ts
//
// W5.1E: per-user onboarding — when a user is hired + assigned to a track,
// seed the channels for their company and add them to the right ones.
// Then trigger the `user.onboarded` scenario from the scheduler (W5.1C).
//
// W7A.1-3: read `defaultChannels` and `extras` from
// content/companies/<slug>/company.json so each company can ship its own
// channel shape (e.g. VaultX adds #compliance + #audit; Nexara stays at
// the standard 8). Falls back to the standard set if the field is absent.

import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { prisma } from 'db';
import { trigger } from './scenario-scheduler';

const PROJECT_ROOT = resolve(process.cwd(), '../..');
const CONTENT_ROOT = process.env.CONTENT_ROOT ?? join(PROJECT_ROOT, 'content');

export interface OnboardInput {
  userId: string;
  companySlug: string;
  trackSlug?: string;
  levelName?: string;
}

interface ChannelSeed {
  slug: string;
  name: string;
  kind:
    | 'general'
    | 'tickets'
    | 'incidents'
    | 'pr'
    | 'security'
    | 'random'
    | 'welcome'
    | 'track';
  description?: string;
  isPrivate?: boolean;
  trackId?: string;
}

/**
 * The standard channel set every company starts with.
 *
 * W7A.1-3: if company.json has `defaultChannels`, use it as the base.
 * If it has `defaultChannelExtras`, append those.
 * Otherwise fall back to the built-in 8-channel template.
 */
function defaultChannels(companySlug: string, trackId?: string): ChannelSeed[] {
  const base: ChannelSeed[] = [
    { slug: 'general', name: '#general', kind: 'general', description: 'company-wide chatter' },
    { slug: 'welcome', name: '#welcome', kind: 'welcome', description: 'greet new joiners' },
    { slug: 'tickets', name: '#tickets', kind: 'tickets', description: 'ticket reviews' },
    { slug: 'incidents', name: '#incidents', kind: 'incidents', description: 'live incidents' },
    { slug: 'pr', name: '#pr', kind: 'pr', description: 'PR reviews' },
    { slug: 'security', name: '#security', kind: 'security', description: 'security alerts' },
    { slug: 'random', name: '#random', kind: 'random', description: 'off-topic / coffee' },
    { slug: 'track', name: '#track', kind: 'track', description: 'your track', isPrivate: true, trackId },
  ];

  const companyJsonPath = join(CONTENT_ROOT, 'companies', companySlug, 'company.json');
  if (!existsSync(companyJsonPath)) return base;
  try {
    const raw = JSON.parse(readFileSync(companyJsonPath, 'utf-8')) as {
      defaultChannels?: ChannelSeed[];
      defaultChannelExtras?: ChannelSeed[];
    };
    const out = raw.defaultChannels ?? base;
    if (raw.defaultChannelExtras) {
      // append, but never duplicate by slug
      const slugs = new Set(out.map((c) => c.slug));
      for (const extra of raw.defaultChannelExtras) {
        if (!slugs.has(extra.slug)) out.push(extra);
      }
    }
    return out;
  } catch {
    return base;
  }
}

export async function onboardUser(input: OnboardInput): Promise<{
  channelsAdded: number;
  scenariosFired: string[];
}> {
  const company = await prisma.company.findUnique({ where: { slug: input.companySlug } });
  if (!company) throw new Error(`company_not_found: ${input.companySlug}`);

  const track = input.trackSlug
    ? await prisma.roleTrack.findFirst({ where: { slug: input.trackSlug, companyId: company.id } })
    : null;

  const channels = defaultChannels(input.companySlug, track?.id);

  // Create any missing channels (idempotent) and ensure the user is a member.
  let channelsAdded = 0;
  for (const ch of channels) {
    const existing = await prisma.channel.findUnique({
      where: { companyId_slug: { companyId: company.id, slug: ch.slug } },
    });
    let channelId: string;
    if (existing) {
      channelId = existing.id;
    } else {
      const created = await prisma.channel.create({
        data: {
          companyId: company.id,
          slug: ch.slug,
          name: ch.name,
          kind: ch.kind as any,
          description: ch.description,
          isPrivate: ch.isPrivate ?? false,
          trackId: ch.trackId,
        },
      });
      channelId = created.id;
      channelsAdded++;
    }
    // Ensure user is a member.
    await prisma.channelMember.upsert({
      where: { channelId_userId: { channelId, userId: input.userId } },
      create: { channelId, userId: input.userId, role: 'member' },
      update: {},
    });
  }

  // Fire the user.onboarded scenario. The scheduler handles messages + mail + calendar.
  const result = await trigger(input.companySlug, 'user.onboarded', {
    userId: input.userId,
    trackSlug: input.trackSlug,
    levelName: input.levelName,
    vars: {
      userId: input.userId,
      trackSlug: input.trackSlug ?? '',
      levelName: input.levelName ?? '',
    },
  });

  return {
    channelsAdded,
    scenariosFired: result.effects,
  };
}
