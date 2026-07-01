// apps/persona-runtime/src/assistant/policy.ts
// Loads per-company AI assistant policy from `content/personas/<company>/assistant-policy.md`.
//
// The policy is appended to the assistant's system prompt so the model
// understands what it can/can't help with for that specific company.
// This is the B1 piece: per-company policy enforcement.

import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export interface AssistantPolicy {
  company: string;
  version: number;
  strictness: 'strict' | 'moderate' | 'generous';
  body: string;
}

const DEFAULT_POLICY: AssistantPolicy = {
  company: 'unknown',
  version: 1,
  strictness: 'moderate',
  body: [
    'You are an AI Co-Pilot, not an Oracle.',
    '- Help with explanations, structure, and debugging approaches.',
    '- Do NOT write full solutions to tickets end-to-end.',
    '- Always cite the wiki page you are referencing (if known).',
    '- Encourage the user to write the code themselves; offer hints, not answers.',
  ].join('\n'),
};

/**
 * Resolve the repo-root content directory regardless of where persona-runtime
 * is started from. Mirrors the pattern in prompts/assemble.ts.
 */
function resolveContentRoot(): string {
  const candidates = [
    process.env['DREAMCLERK_CONTENT_DIR'],
    join(process.cwd(), 'content'),
    join(process.cwd(), '..', 'content'),
    join(process.cwd(), '..', '..', 'content'),
  ].filter((p): p is string => Boolean(p));
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  const fallback = candidates[candidates.length - 1];
  return fallback ?? join(process.cwd(), 'content');
}

/**
 * Parse the YAML frontmatter from a policy markdown file.
 * Minimal parser — we only need `company`, `version`, `strictness`.
 */
function parseFrontmatter(raw: string): { meta: Record<string, string>; body: string } {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m || m[1] === undefined || m[2] === undefined) return { meta: {}, body: raw.trim() };
  const meta: Record<string, string> = {};
  for (const line of m[1].split('\n')) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
    meta[key] = value;
  }
  return { meta, body: m[2].trim() };
}

/**
 * Load the assistant policy for a company. Returns DEFAULT_POLICY if the
 * company doesn't have a policy file yet (so new companies get sensible
 * defaults rather than silent fallback).
 */
export function loadAssistantPolicy(companySlug: string | null | undefined): AssistantPolicy {
  if (!companySlug) return DEFAULT_POLICY;
  const root = resolveContentRoot();
  const file = join(root, 'personas', companySlug, 'assistant-policy.md');
  if (!existsSync(file)) return { ...DEFAULT_POLICY, company: companySlug };
  const raw = readFileSync(file, 'utf8');
  const { meta, body } = parseFrontmatter(raw);
  return {
    company: meta['company'] ?? companySlug,
    version: Number(meta['version'] ?? '1'),
    strictness: (meta['strictness'] as AssistantPolicy['strictness']) ?? 'moderate',
    body,
  };
}

/**
 * Build the system prompt block for the assistant, given a policy.
 * Prepends a Co-Pilot preamble + company voice guard.
 */
export function buildAssistantSystemPrompt(policy: AssistantPolicy): string {
  return [
    'You are the AI Co-Pilot for DreamClerk — a mentor, not an Oracle.',
    'You help users understand their work. You do NOT do the work for them.',
    '',
    `Company policy (${policy.company}, v${policy.version}, ${policy.strictness}):`,
    policy.body,
    '',
    'Hard rules (apply regardless of company policy):',
    '- Refuse to write full solutions to active tickets. Offer hints and explanations instead.',
    '- Always cite the wiki page or ticket reference you are drawing from.',
    '- If the user asks you to do the work end-to-end, redirect: "I can help you think it through. What part feels hardest?"',
    '- Never impersonate the tech lead, manager, or interviewer.',
  ].join('\n');
}
