// packages/content-validate/src/validate-crisis-scenarios.ts
//
// Standards Map §Crisis — every crisis scenario file under
// content/crisis-scenarios/*.json must satisfy a minimal schema:
//   - slug, track, title, brief, facts[]
//   - ≥3 decision options
//   - each decision has id, label, score (0-100), feedback
//   - top-decision score must be ≥ the bottom (sanity check on ordering)
//   - voiceRules[] (≥1)
//
// Run via:
//   pnpm -F content-validate exec tsx src/validate-crisis-scenarios.ts
//
// Exit 0 = pass, 1 = fail.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const SCENARIOS_DIR = join(process.cwd(), '..', '..', 'content', 'crisis-scenarios');

interface Scenario {
  slug: string;
  track: string;
  title: string;
  durationMinutes: number;
  company: string;
  voice: string;
  brief: string;
  facts: string[];
  decisions: { id: string; label: string; score: number; feedback: string; rationaleHint?: string }[];
  voiceRules: string[];
  relatedStandard?: string;
}

function loadAll(): { slug: string; data: Scenario | null; error?: string }[] {
  const files = readdirSync(SCENARIOS_DIR).filter((f) => f.endsWith('.json'));
  return files.map((f) => {
    const slug = f.replace(/\.json$/, '');
    try {
      const data = JSON.parse(readFileSync(join(SCENARIOS_DIR, f), 'utf-8')) as Scenario;
      return { slug, data };
    } catch (e) {
      return { slug, data: null, error: e instanceof Error ? e.message : String(e) };
    }
  });
}

function validate(slug: string, s: Scenario): string[] {
  const errs: string[] = [];
  if (!s.slug) errs.push('missing slug');
  if (s.slug !== slug) errs.push(`slug mismatch: file=${slug} json=${s.slug}`);
  if (!s.track) errs.push('missing track');
  if (!s.title) errs.push('missing title');
  if (!s.brief || s.brief.length < 80) errs.push('brief too short (need ≥80 chars)');
  if (!Array.isArray(s.facts) || s.facts.length < 3) {
    errs.push('need ≥3 facts');
  }
  if (!Array.isArray(s.decisions) || s.decisions.length < 3) {
    errs.push('need ≥3 decision options');
  }
  if (Array.isArray(s.decisions)) {
    s.decisions.forEach((d, i) => {
      if (!d.id) errs.push(`decision ${i}: missing id`);
      if (!d.label) errs.push(`decision ${i}: missing label`);
      if (typeof d.score !== 'number' || d.score < 0 || d.score > 100) {
        errs.push(`decision ${i}: score out of range (0-100)`);
      }
      if (!d.feedback) errs.push(`decision ${i}: missing feedback`);
    });
    const scores = s.decisions.map((d) => d.score).filter((n) => typeof n === 'number');
    if (scores.length > 0) {
      const max = Math.max(...scores);
      const min = Math.min(...scores);
      if (max === min) errs.push('all decisions have the same score — no rubric spread');
    }
  }
  if (!Array.isArray(s.voiceRules) || s.voiceRules.length < 1) {
    errs.push('need ≥1 voice rule');
  }
  return errs;
}

function main(): void {
  const all = loadAll();
  if (all.length === 0) {
    console.error('No scenarios found in', SCENARIOS_DIR);
    process.exit(1);
  }

  let failed = 0;
  const slugs = new Set<string>();
  for (const { slug, data, error } of all) {
    if (slugs.has(slug)) {
      console.error(`✗ ${slug}: duplicate slug`);
      failed++;
      continue;
    }
    slugs.add(slug);
    if (error) {
      console.error(`✗ ${slug}: parse error: ${error}`);
      failed++;
      continue;
    }
    if (!data) {
      console.error(`✗ ${slug}: missing data`);
      failed++;
      continue;
    }
    const errs = validate(slug, data);
    if (errs.length === 0) {
      console.log(`✓ ${slug} (${data.decisions.length} options, top score ${Math.max(...data.decisions.map((d) => d.score))})`);
    } else {
      console.error(`✗ ${slug}:`);
      for (const e of errs) console.error(`    - ${e}`);
      failed++;
    }
  }

  if (failed > 0) {
    console.error(`\n${failed} of ${all.length} scenarios failed.`);
    process.exit(1);
  }
  console.log(`\n✓ ${all.length} crisis scenarios pass the schema.`);
}

main();