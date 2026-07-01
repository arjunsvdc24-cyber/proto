// infra/scripts/seed.ts
// ============================================================
// pnpm db:seed
// ============================================================
// Loads all content from `content/` into the database.
// Must pass `pnpm content:validate` first (gates are enforced here too).
//
// Idempotent: re-running upserts content. Safe to re-run during dev.
// ============================================================

import 'dotenv/config';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { PrismaClient } from 'db';
import { execSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = join(__dirname, '..', '..');
const CONTENT_DIR = join(ROOT, 'content');

const prisma = new PrismaClient();

// ============================================================
// Validation gate (re-runs the 5-gate checklist before seeding)
// ============================================================

function runValidation(): boolean {
  console.log('▶ Running content:validate first…');
  try {
    execSync('tsx infra/scripts/validate-content.ts', {
      cwd: ROOT,
      stdio: 'inherit',
    });
    return true;
  } catch {
    console.error('✗ content:validate failed. Fix the issues above before seeding.');
    return false;
  }
}

// ============================================================
// File loaders
// ============================================================

function readJson<T = unknown>(file: string): T {
  return JSON.parse(readFileSync(file, 'utf8')) as T;
}

function readMd(file: string): string {
  return readFileSync(file, 'utf8');
}

function* walkFiles(dir: string, exts: string[]): Generator<string> {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = join(dir, entry);
    let stat;
    try {
      stat = statSync(full);
    } catch {
      continue;
    }
    if (stat.isDirectory()) {
      yield* walkFiles(full, exts);
    } else if (exts.some((ext) => entry.endsWith(ext))) {
      yield full;
    }
  }
}

// ============================================================
// Seeders
// ============================================================

interface MncMirrorJson {
  realMnc: string;
  role: 'primary' | 'secondary' | 'influence';
  notes?: string;
}

interface CompanyStandardJson {
  category:
    | 'culture'
    | 'task_language'
    | 'review_voice'
    | 'doc_style'
    | 'interview_style'
    | 'change_management'
    | 'voice';
  standardMarkdown: string;
  sourceExcerpt?: string;
  order?: number;
}

interface ReviewPhraseJson {
  phrase: string;
  context: 'blocking' | 'approval' | 'nit' | 'question' | 'compliment' | 'escalation' | 'sign_off';
  realMncExample?: string;
}

interface PerformanceMetricJson {
  metricName: string;
  definition: string;
  mnemonicEquivalent?: string;
  order?: number;
}

interface SprintCeremonyJson {
  name: string;
  frequency: string;
  formatMarkdown: string;
  order?: number;
}

interface TicketTemplateJson {
  title: string;
  type: string; // raw — normalized to TaskType via TYPE_MAP
  priority: 'P0' | 'P1' | 'P2' | 'P3';
  difficulty: number; // 1-5
  estimatedHours?: number;
  description: string;
  acceptanceCriteria: string[];
  resources?: string[];
  trackSlug: string;
  levelName: 'intern' | 'junior' | 'mid' | 'senior' | 'lead';
}

// Map fresher-realistic Jira/Linear types to the four-valued Prisma TaskType enum.
const TYPE_MAP: Record<string, 'Bug' | 'Feature' | 'Research' | 'Improvement'> = {
  'Bug': 'Bug',
  'Feature': 'Feature',
  'Research': 'Research',
  'Improvement': 'Improvement',
  'Security': 'Bug',          // security bugs land in Bug
  'Audit Finding': 'Bug',     // audit findings surface as Bug tickets
  'Control': 'Feature',       // adding a control is a feature
  'Capstone': 'Feature',      // capstone projects are feature-shaped
};

async function seedCompany(slug: string) {
  const companyDir = join(CONTENT_DIR, 'companies', slug);
  const companyJson = readJson<{
    slug?: string;
    name: string;
    domain?: string;
    tagline?: string;
    description?: string;
    voice?: string;
    isPublished?: boolean;
    culture?: string;
    techStack?: string[];
    historyMarkdown?: string;
    brandColor?: string;
  }>(join(companyDir, 'company.json'));

  console.log(`  Seeding company: ${companyJson.name}`);

  const company = await prisma.company.upsert({
    where: { slug },
    update: {
      name: companyJson.name,
      domain: companyJson.domain ?? 'SaaS',
      tagline: companyJson.tagline ?? null,
      description: companyJson.description ?? null,
      voice: companyJson.voice ?? 'ship-fast',
      isPublished: companyJson.isPublished ?? true,
      culture: companyJson.culture ?? null,
      techStack: companyJson.techStack ?? [],
      historyMarkdown: companyJson.historyMarkdown ?? null,
      brandColor: companyJson.brandColor ?? null,
    },
    create: {
      slug,
      name: companyJson.name,
      domain: companyJson.domain ?? 'SaaS',
      tagline: companyJson.tagline ?? null,
      description: companyJson.description ?? null,
      voice: companyJson.voice ?? 'ship-fast',
      isPublished: companyJson.isPublished ?? true,
      culture: companyJson.culture ?? null,
      techStack: companyJson.techStack ?? [],
      historyMarkdown: companyJson.historyMarkdown ?? null,
      brandColor: companyJson.brandColor ?? null,
    },
  });

  // MncMirrors
  const mirrorsFile = join(companyDir, 'mnc-mirrors.json');
  try {
    const mirrors = readJson<MncMirrorJson[]>(mirrorsFile);
    for (const m of mirrors) {
      await prisma.mncMirror.upsert({
        where: { companyId_realMnc: { companyId: company.id, realMnc: m.realMnc } },
        update: { role: m.role, notes: m.notes ?? null },
        create: { companyId: company.id, realMnc: m.realMnc, role: m.role, notes: m.notes ?? null },
      });
    }
    console.log(`    ✓ ${mirrors.length} MNC mirrors`);
  } catch {
    console.log('    – no mnc-mirrors.json (skipped)');
  }

  // CompanyStandards
  const standardsFile = join(companyDir, 'standards.json');
  try {
    const standards = readJson<CompanyStandardJson[]>(standardsFile);
    // Wipe + re-insert for simplicity in dev
    await prisma.companyStandard.deleteMany({ where: { companyId: company.id } });
    for (let i = 0; i < standards.length; i++) {
      const s = standards[i]!;
      await prisma.companyStandard.create({
        data: {
          companyId: company.id,
          category: s.category,
          standardMarkdown: s.standardMarkdown,
          sourceExcerpt: s.sourceExcerpt ?? null,
          order: s.order ?? i,
        },
      });
    }
    console.log(`    ✓ ${standards.length} company standards`);
  } catch {
    console.log('    – no standards.json (skipped)');
  }

  // ReviewPhrases
  const phrasesFile = join(companyDir, 'review-phrases.json');
  try {
    const phrases = readJson<ReviewPhraseJson[]>(phrasesFile);
    await prisma.reviewPhrase.deleteMany({ where: { companyId: company.id } });
    for (const p of phrases) {
      await prisma.reviewPhrase.create({
        data: {
          companyId: company.id,
          phrase: p.phrase,
          context: p.context,
          realMncExample: p.realMncExample ?? null,
        },
      });
    }
    console.log(`    ✓ ${phrases.length} review phrases`);
  } catch {
    console.log('    – no review-phrases.json (skipped)');
  }

  // PerformanceMetrics
  const metricsFile = join(companyDir, 'performance-metrics.json');
  try {
    const metrics = readJson<PerformanceMetricJson[]>(metricsFile);
    await prisma.performanceMetric.deleteMany({ where: { companyId: company.id } });
    for (let i = 0; i < metrics.length; i++) {
      const m = metrics[i]!;
      await prisma.performanceMetric.create({
        data: {
          companyId: company.id,
          metricName: m.metricName,
          definition: m.definition,
          mnemonicEquivalent: m.mnemonicEquivalent ?? null,
          order: m.order ?? i,
        },
      });
    }
    console.log(`    ✓ ${metrics.length} performance metrics`);
  } catch {
    console.log('    – no performance-metrics.json (skipped)');
  }

  // SprintCeremonies
  const ceremoniesFile = join(companyDir, 'sprint-ceremonies.json');
  try {
    const ceremonies = readJson<SprintCeremonyJson[]>(ceremoniesFile);
    await prisma.sprintCeremony.deleteMany({ where: { companyId: company.id } });
    for (let i = 0; i < ceremonies.length; i++) {
      const c = ceremonies[i]!;
      await prisma.sprintCeremony.create({
        data: {
          companyId: company.id,
          name: c.name,
          frequency: c.frequency,
          formatMarkdown: c.formatMarkdown,
          order: c.order ?? i,
        },
      });
    }
    console.log(`    ✓ ${ceremonies.length} sprint ceremonies`);
  } catch {
    console.log('    – no sprint-ceremonies.json (skipped)');
  }

  // Wiki pages
  const wikiDir = join(companyDir, 'wiki');
  try {
    let wikiCount = 0;
    for (const file of walkFiles(wikiDir, ['.md'])) {
      const slugFromFile = file
        .replace(wikiDir, '')
        .replace(/^[\\/]/, '')
        .replace(/\.md$/, '');
      const fm = readMd(file);
      // Parse simple frontmatter (---\ntitle: Foo\norder: 1\n---\n\n<content>)
      const fmMatch = fm.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
      const title = fmMatch?.[1]?.match(/title:\s*(.+)/)?.[1]?.trim() ?? slugFromFile;
      const order = Number(fmMatch?.[1]?.match(/order:\s*(\d+)/)?.[1] ?? '99');
      const body = fmMatch?.[2]?.trim() ?? fm;

      await prisma.companyWiki.upsert({
        where: { companyId_slug: { companyId: company.id, slug: slugFromFile } },
        update: { title, markdown: body, order },
        create: { companyId: company.id, slug: slugFromFile, title, markdown: body, order },
      });
      wikiCount++;
    }
    console.log(`    ✓ ${wikiCount} wiki pages`);
  } catch {
    console.log('    – no wiki/ dir (skipped)');
  }

  // Tracks + SeniorityLevels
  const tracksFile = join(companyDir, 'tracks.json');
  try {
    const tracks = readJson<
      Array<{
        slug: string;
        name: string;
        description: string;
        responsibilities: string[];
        requiredSkills: string[];
        techStack: string[];
        workspaceType?: 'monaco' | 'penpot' | 'hedgedoc' | 'metabase' | 'chatwoot' | 'jupyterlite';
        levels?: Array<{ name: 'intern' | 'junior' | 'mid' | 'senior' | 'lead'; xpRequired: number }>;
      }>
    >(tracksFile);
    for (const t of tracks) {
      const track = await prisma.roleTrack.upsert({
        where: { companyId_slug: { companyId: company.id, slug: t.slug } },
        update: {
          name: t.name,
          description: t.description,
          responsibilities: t.responsibilities,
          requiredSkills: t.requiredSkills,
          techStack: t.techStack,
          workspaceType: t.workspaceType ?? 'monaco',
        },
        create: {
          slug: t.slug,
          name: t.name,
          companyId: company.id,
          description: t.description,
          responsibilities: t.responsibilities,
          requiredSkills: t.requiredSkills,
          techStack: t.techStack,
          workspaceType: t.workspaceType ?? 'monaco',
        },
      });
      // Phase 7 — full 5-level ladder for every track.
      // Curves: steep at the bottom (so interns feel momentum), gentler
      // mid-career (where review-score matters more than raw XP), and a
      // final stretch at the top (lead role requires more than raw output
      // — it's where IWR + capstone evidence concentrate).
      const levels = t.levels ?? [
        { name: 'intern' as const, xpRequired: 0 },
        { name: 'junior' as const, xpRequired: 1500 },
        { name: 'mid' as const, xpRequired: 4000 },
        { name: 'senior' as const, xpRequired: 9000 },
        { name: 'lead' as const, xpRequired: 18000 },
      ];
      for (let i = 0; i < levels.length; i++) {
        const lv = levels[i]!;
        await prisma.seniorityLevel.upsert({
          where: { trackId_name: { trackId: track.id, name: lv.name } },
          update: { xpRequired: lv.xpRequired, ordinal: i + 1 },
          create: { trackId: track.id, name: lv.name, xpRequired: lv.xpRequired, ordinal: i + 1 },
        });
      }
    }
    console.log(`    ✓ ${tracks.length} tracks (with seniority levels)`);
  } catch {
    console.log('    – no tracks.json (skipped)');
  }

  // Ticket templates
  const ticketDir = join(companyDir, 'ticket-templates');
  try {
    let ticketCount = 0;
    for (const file of walkFiles(ticketDir, ['.json'])) {
      const t = readJson<TicketTemplateJson>(file);
      const track = await prisma.roleTrack.findUnique({
        where: { companyId_slug: { companyId: company.id, slug: t.trackSlug } },
      });
      if (!track) {
        console.log(`    ! skipping ticket "${t.title}" — track ${t.trackSlug} not found`);
        continue;
      }
      const level = await prisma.seniorityLevel.findUnique({
        where: { trackId_name: { trackId: track.id, name: t.levelName } },
      });
      if (!level) {
        console.log(`    ! skipping ticket "${t.title}" — level ${t.levelName} not found`);
        continue;
      }
      const normalizedType = TYPE_MAP[t.type] ?? 'Feature';
      await prisma.ticketTemplate.create({
        data: {
          companyId: company.id,
          trackId: track.id,
          levelId: level.id,
          title: t.title,
          type: normalizedType,
          priority: t.priority,
          difficulty: t.difficulty,
          estimatedHours: t.estimatedHours ?? null,
          jsonTemplate: {
            externalId: `${company.slug.toUpperCase()}-XXX`,
            title: t.title,
            type: t.type,
            priority: t.priority,
            description: t.description,
            acceptanceCriteria: t.acceptanceCriteria,
            resources: t.resources ?? [],
          } as object,
          acceptanceCriteriaJson: t.acceptanceCriteria as object,
        },
      });
      ticketCount++;
    }
    console.log(`    ✓ ${ticketCount} ticket templates`);
  } catch {
    console.log('    – no ticket-templates/ dir (skipped)');
  }

  return company;
}

async function seedPersonas(slug: string) {
  const personaDir = join(CONTENT_DIR, 'personas', slug);
  const company = await prisma.company.findUnique({ where: { slug } });
  if (!company) return;

  for (const file of walkFiles(personaDir, ['.md'])) {
    const fm = readMd(file);
    const fmMatch = fm.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    const meta = fmMatch?.[1] ?? '';
    const body = fmMatch?.[2]?.trim() ?? fm;
    const name = meta.match(/name:\s*(.+)/)?.[1]?.trim() ?? 'Unknown';
    const kind = meta.match(/kind:\s*(.+)/)?.[1]?.trim() ?? 'manager';
    const traitsStr = meta.match(/traits:\s*(.+)/)?.[1]?.trim() ?? '';
    const traits = traitsStr ? traitsStr.split(',').map((s) => s.trim()) : [];
    const voicePreset = meta.match(/voicePreset:\s*(.+)/)?.[1]?.trim() ?? null;
    const reviewPhrasesRef = meta.match(/reviewPhrasesRef:\s*(.+)/)?.[1]?.trim() ?? null;
    const llmModel = meta.match(/llmModel:\s*(.+)/)?.[1]?.trim() ?? 'claude-sonnet-4-6';
    const temperature = Number(meta.match(/temperature:\s*([\d.]+)/)?.[1] ?? '0.6');
    const maxTokens = Number(meta.match(/maxTokens:\s*(\d+)/)?.[1] ?? '800');

    // Use name + kind as a unique key per company
    const id = `${slug}-${kind}-${name.toLowerCase().replace(/\s+/g, '-')}`;
    await prisma.persona.upsert({
      where: { id },
      update: {
        name,
        kind: kind as 'manager' | 'tech_lead' | 'interviewer' | 'colleague' | 'client' | 'hr' | 'recruiter' | 'compliance_officer' | 'pm' | 'peer' | 'partner' | 'brand_lead',
        displayTraits: traits,
        voicePresetKey: voicePreset,
        reviewPhrasesRef,
        systemPrompt: body,
        llmModel,
        temperature,
        maxTokens,
        companyId: company.id,
      },
      create: {
        id,
        kind: kind as 'manager' | 'tech_lead' | 'interviewer' | 'colleague' | 'client' | 'hr' | 'recruiter' | 'compliance_officer' | 'pm' | 'peer' | 'partner' | 'brand_lead',
        name,
        companyId: company.id,
        displayTraits: traits,
        voicePresetKey: voicePreset,
        reviewPhrasesRef,
        systemPrompt: body,
        llmModel,
        temperature,
        maxTokens,
      },
    });
  }
  console.log(`  ✓ personas for ${slug}`);
}

// ============================================================
// Main
// ============================================================

async function main() {
  console.log('▶ DreamClerk seed\n');

  if (!runValidation()) {
    process.exit(1);
  }
  console.log('');

  // Discover companies
  const companiesDir = join(CONTENT_DIR, 'companies');
  let slugs: string[] = [];
  try {
    slugs = readdirSync(companiesDir).filter((d) =>
      statSync(join(companiesDir, d)).isDirectory()
    );
  } catch {
    console.error('✗ no content/companies/ directory');
    process.exit(1);
  }

  console.log(`Found ${slugs.length} company content set(s): ${slugs.join(', ')}\n`);

  for (const slug of slugs) {
    console.log(`\n--- ${slug} ---`);
    await seedCompany(slug);
    await seedPersonas(slug);
  }

  console.log('\n✓ Seed complete.');
}

main()
  .catch((err) => {
    console.error('✗ Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
