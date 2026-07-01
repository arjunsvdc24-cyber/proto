// apps/persona-runtime/src/prompts/assemble.ts
// Prompt assembly — combines base safety + voice preset + review library + persona + context
//
// At runtime we prefer `content/personas/<companySlug>/<name>.md` over the
// DB-stored systemPrompt. This lets ops tweak persona behaviour by editing
// the markdown file + restart, without re-seeding the database. If the file
// is missing (or the company isn't content-backed yet), we fall back to the
// DB value — the seeder still writes it so the persona works out of the box.

import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { BASE_SAFETY_PREFIX } from 'prompts';
import { prisma } from 'db';
import type { LLMMessage } from '../llm/vendor.js';

export interface AssembledPrompt {
  system: string;
  messages: LLMMessage[];
  usage: { tokensIn: number; tokensOut: number };
}

export interface PersonaContext {
  userId: string;
  personaId: string;
  threadId?: string;
  history?: LLMMessage[];
  perCallContext?: Record<string, unknown>;
}

// Resolve the repo-root content directory regardless of where the persona-runtime
// is started from (tsx from infra/, from the package, etc.).
function resolveContentRoot(): string {
  // Try a few likely roots; first existing one wins.
  const candidates = [
    process.env['DREAMCLERK_CONTENT_DIR'],
    join(process.cwd(), 'content'),
    join(process.cwd(), '..', 'content'),
    join(process.cwd(), '..', '..', 'content'),
  ].filter((p): p is string => Boolean(p));
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return candidates[candidates.length - 1]!;
}

/**
 * Try to load `<contentRoot>/personas/<companySlug>/<name-kebab>.md`.
 * Returns the body (after YAML frontmatter) or null if not found.
 */
function loadPersonaFileOverride(
  companySlug: string | null | undefined,
  personaName: string
): string | null {
  if (!companySlug) return null;
  const root = resolveContentRoot();
  const dir = join(root, 'personas', companySlug);
  const kebab = personaName.toLowerCase().replace(/\s+/g, '-');
  const file = join(dir, `${kebab}.md`);
  if (!existsSync(file)) return null;
  const raw = readFileSync(file, 'utf8');
  const m = raw.match(/^---\n[\s\S]*?\n---\n?([\s\S]*)$/);
  return (m?.[1] ?? raw).trim();
}

export async function assemblePersonaPrompt(
  ctx: PersonaContext
): Promise<{ system: string; messages: LLMMessage[] }> {
  const persona = await prisma.persona.findUnique({
    where: { id: ctx.personaId },
    include: { company: true },
  });
  if (!persona) throw new Error(`Persona not found: ${ctx.personaId}`);

  // Voice preset (CompanyStandard with category=voice, ordered)
  const voiceStandards = persona.companyId
    ? await prisma.companyStandard.findMany({
        where: { companyId: persona.companyId, category: 'voice' },
        orderBy: { order: 'asc' },
      })
    : [];

  // Review phrase library
  const reviewPhrases = persona.companyId
    ? await prisma.reviewPhrase.findMany({
        where: { companyId: persona.companyId },
      })
    : [];

  // Persona session context
  const session = await prisma.personaSession.findUnique({
    where: { userId_personaId: { userId: ctx.userId, personaId: ctx.personaId } },
  });

  const voiceBlock = voiceStandards.length
    ? voiceStandards.map((s) => s.standardMarkdown).join('\n\n')
    : 'No specific voice preset configured. Use direct, professional tone.';

  const phrasesBlock = reviewPhrases.length
    ? `Review phrases you may use (pick what fits the moment):\n` +
      reviewPhrases.map((p) => `- [${p.context}] ${p.phrase}`).join('\n')
    : 'No review phrase library configured.';

  // File override wins over DB. Both are valid; file is for live editing.
  const fileOverride = loadPersonaFileOverride(persona.company?.slug, persona.name);
  const personaSource = fileOverride
    ? `${persona.systemPrompt}\n\n[FILE OVERRIDE — live content/personas/${persona.company?.slug}/${persona.name.toLowerCase().replace(/\s+/g, '-')}.md]\n${fileOverride}`
    : persona.systemPrompt;

  const system = [
    BASE_SAFETY_PREFIX,
    voiceBlock,
    phrasesBlock,
    `PERSONA IDENTITY:\nName: ${persona.name}\nKind: ${persona.kind}\nCompany: ${persona.company?.name ?? 'Independent'}\nTraits: ${persona.displayTraits.join(', ')}`,
    `CUSTOM SYSTEM PROMPT:\n${personaSource}`,
    session?.context
      ? `PERSISTENT CONTEXT (from previous turns):\n${JSON.stringify(session.context)}`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n---\n\n');

  // W4.8.1 fix: perCallContext (task title, submission content, rubric axes,
  // etc.) was being accepted but silently dropped — reviewers reported "no
  // submission was attached". Append it as a system-side block so the
  // model sees the artifact alongside its persona voice.
  const perCall = ctx.perCallContext ?? {};
  const perCallLines: string[] = [];
  if (perCall['taskTitle']) perCallLines.push(`Task: ${perCall['taskTitle']}`);
  if (perCall['taskKind']) perCallLines.push(`Kind: ${perCall['taskKind']}`);
  if (perCall['taskDescription'])
    perCallLines.push(`Description: ${perCall['taskDescription']}`);
  if (perCall['submissionType'])
    perCallLines.push(`Submission type: ${perCall['submissionType']}`);
  if (perCall['rubricAxes'] && Array.isArray(perCall['rubricAxes']) && perCall['rubricAxes'].length)
    perCallLines.push(`Rubric axes: ${(perCall['rubricAxes'] as string[]).join(', ')}`);
  if (perCall['submissionContent'])
    perCallLines.push(`\n=== SUBMISSION ===\n${perCall['submissionContent']}\n=== END SUBMISSION ===`);
  const perCallBlock = perCallLines.length
    ? `\n\n---\n\nPER-CALL CONTEXT (this turn only):\n${perCallLines.join('\n')}`
    : '';

  const messages = (ctx.history ?? []).slice(-persona.memoryWindow);
  return { system: system + perCallBlock, messages };
}
