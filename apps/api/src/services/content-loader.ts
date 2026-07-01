// apps/api/src/services/content-loader.ts
//
// W6.1A: load scenario + channel + persona definitions from content/companies/<slug>/scenarios.json
// and content/companies/<slug>/channels.json. Registers a CompanyScheduler in
// the scenario-scheduler registry (W5.1C).
//
// W7A.1-2: resolve `__auto__` channel-slug placeholders against the real DB
// (create-or-find the channel) so the registered scheduler holds real channel
// IDs, not placeholder strings. This closes the drift where VaultX's
// scenarios.json referenced channels like "compliance" + "audit" that never
// got seeded by defaultChannels().

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { prisma } from 'db';
import {
  registerScheduler,
  type CompanyScheduler,
  type ScenarioDefinition,
} from './scenario-scheduler';

const PROJECT_ROOT = resolve(process.cwd(), '../..');
const CONTENT_ROOT = process.env.CONTENT_ROOT ?? join(PROJECT_ROOT, 'content');

interface RawScenariosFile {
  companySlug: string;
  personasByKind: Record<string, string>;
  channelsBySlug: Record<string, string>;
  scenarios: ScenarioDefinition[];
}

const AUTO = '__auto__';

/**
 * Resolve `__auto__` channel-slug placeholders to real DB channel IDs.
 *
 * For each `slug -> '__auto__'` entry:
 *   - look up the channel by (companyId, slug)
 *   - if missing, create it as a 'general'-kind stub (kind is irrelevant —
 *     the scenario uses it for messaging, not for kind-based routing)
 *   - replace the map value with the real cuid
 *
 * This is intentionally idempotent: a second call is a no-op.
 */
async function resolveAutoChannels(
  companyId: string,
  channelsBySlug: Record<string, string>,
): Promise<Record<string, string>> {
  const resolved: Record<string, string> = {};
  for (const [slug, val] of Object.entries(channelsBySlug)) {
    if (val !== AUTO) {
      resolved[slug] = val;
      continue;
    }
    const existing = await prisma.channel.findUnique({
      where: { companyId_slug: { companyId, slug } },
    });
    if (existing) {
      resolved[slug] = existing.id;
    } else {
      const created = await prisma.channel.create({
        data: {
          companyId,
          slug,
          name: `#${slug}`,
          kind: 'general' as any, // safe default; scenarios only need the FK
          description: `Auto-seeded for scenarios.json (W7A.1)`,
          isPrivate: false,
        },
      });
      resolved[slug] = created.id;
    }
  }
  return resolved;
}

export async function loadScenariosForCompany(
  companySlug: string,
): Promise<CompanyScheduler | null> {
  const path = join(CONTENT_ROOT, 'companies', companySlug, 'scenarios.json');
  if (!existsSync(path)) return null;
  const raw = JSON.parse(readFileSync(path, 'utf-8')) as RawScenariosFile;

  const company = await prisma.company.findUnique({ where: { slug: companySlug } });
  if (!company) {
    // eslint-disable-next-line no-console
    console.warn(`[content-loader] company not in DB: ${companySlug} — skipping scenarios`);
    return null;
  }

  const channelsBySlug = await resolveAutoChannels(company.id, raw.channelsBySlug);

  const sched: CompanyScheduler = {
    companySlug: raw.companySlug,
    personasByKind: raw.personasByKind,
    channelsBySlug,
    scenarios: raw.scenarios,
  };
  registerScheduler(sched);
  return sched;
}

/**
 * Load all companies' scenarios on boot. Idempotent — calling twice is fine.
 */
export async function loadAllScenarios(): Promise<string[]> {
  const companiesDir = join(CONTENT_ROOT, 'companies');
  if (!existsSync(companiesDir)) return [];
  const loaded: string[] = [];
  for (const name of readdirSync(companiesDir) as string[]) {
    const sched = await loadScenariosForCompany(name);
    if (sched) loaded.push(name);
  }
  return loaded;
}
