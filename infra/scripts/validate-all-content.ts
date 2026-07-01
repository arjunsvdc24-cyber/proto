// infra/scripts/validate-all-content.ts
// W4.9 — pre-merge gate that proves every company content set passes the
// Standards Map validator. Loops over content/companies/* and runs the
// validator for each. Prints a green/red table and exits 1 on any failure.
//
// Replaces the implicit "the dev must remember to validate each new
// company" workflow with a single command that fails the build when a
// company is not Standards-Map compliant.
//
// Usage:
//   pnpm content:validate:all
//
// Exit codes:
//   0  all companies pass
//   1  at least one company failed; the table shows which
//   2  infrastructure error (e.g. content dir not readable)

import { readdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const ROOT = resolve(dirname(__filename), '..', '..');
const COMPANIES_DIR = resolve(ROOT, 'content', 'companies');

const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const YELLOW = '\x1b[33m';
const DIM = '\x1b[2m';
const RESET = '\x1b[0m';

async function listCompanySlugs(): Promise<string[]> {
  const entries = await readdir(COMPANIES_DIR, { withFileTypes: true });
  return entries
    .filter((e) => e.isDirectory() && !e.name.startsWith('_'))
    .map((e) => e.name)
    .sort();
}

interface GateResult {
  slug: string;
  passed: boolean;
  durationMs: number;
  stderrTail?: string;
}

function runValidator(slug: string): GateResult {
  // The validator lives in packages/content-validate. It reads the slug
  // from process.argv[2] (its COMPANY_SLUG const). We invoke it via
  // `pnpm --filter ... exec tsx src/validate.ts <slug>` so the slug
  // arrives as argv[2] exactly as if the dev had run it directly.
  //
  // `shell: true` is required on Windows so Node can find the pnpm
  // shim (a `.cmd` file). The slug is the only thing appended and it
  // is hard-coded by our own listCompanySlugs() — no untrusted input.
  const t0 = Date.now();
  const result = spawnSync(
    'pnpm',
    [
      '--filter',
      '@dreamclerk/content-validate',
      'exec',
      'tsx',
      'src/validate.ts',
      slug,
    ],
    { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], shell: true },
  );

  const durationMs = Date.now() - t0;
  const passed = result.status === 0;
  const stderr = (result.stderr ?? '').toString();
  return {
    slug,
    passed,
    durationMs,
    stderrTail: passed ? undefined : stderr.split('\n').slice(-6).join('\n').trim(),
  };
}

async function main() {
  console.log(`\n[content:validate:all] Standards Map sweep across content/companies/*\n`);

  let slugs: string[];
  try {
    slugs = await listCompanySlugs();
  } catch (err) {
    console.error(`${RED}[content:validate:all] Could not read ${COMPANIES_DIR}:${RESET}`, err);
    process.exit(2);
  }

  if (slugs.length === 0) {
    console.error(`${RED}[content:validate:all] No companies found under content/companies.${RESET}`);
    process.exit(2);
  }

  console.log(`${DIM}Found ${slugs.length} companies: ${slugs.join(', ')}${RESET}\n`);

  const results: GateResult[] = [];
  for (const slug of slugs) {
    process.stdout.write(`  ${DIM}validating ${slug}…${RESET}`);
    const r = runValidator(slug);
    results.push(r);
    const icon = r.passed ? `${GREEN}✓${RESET}` : `${RED}✗${RESET}`;
    process.stdout.write(`\r  ${icon} ${slug.padEnd(14)}  ${DIM}${r.durationMs}ms${RESET}\n`);
  }

  console.log('');
  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.length - passedCount;

  if (failedCount === 0) {
    console.log(
      `${GREEN}✓ ${passedCount}/${results.length} companies pass the Standards Map. Pre-merge gate green.${RESET}\n`,
    );
    process.exit(0);
  }

  console.log(
    `${RED}✗ ${failedCount}/${results.length} companies failed the Standards Map.${RESET}\n`,
  );
  for (const r of results.filter((x) => !x.passed)) {
    console.log(`${YELLOW}${r.slug}${RESET}`);
    if (r.stderrTail) console.log(`${DIM}${r.stderrTail}${RESET}`);
  }
  console.log('');
  console.log(`${DIM}Re-run a single company for detail: pnpm content:validate:company -- <slug>${RESET}\n`);
  process.exit(1);
}

main().catch((err) => {
  console.error(`${RED}[content:validate:all] Unhandled error:${RESET}`, err);
  process.exit(2);
});
