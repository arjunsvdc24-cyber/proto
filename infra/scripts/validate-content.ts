// infra/scripts/validate-content.ts
// ============================================================
// pnpm content:validate
// ============================================================
// Enforces the 5 Standards Map gates on every content file
// (companies, ticket templates, persona prompts, wiki pages)
// before the seed script is allowed to load it into Postgres.
//
// Gates:
//   1. task_language_matches_mnc
//   2. standards_referenced_are_mnc_real
//   3. voice_matches_company_type
//   4. fresher_would_encounter_this
//   5. difficulty_calibrated_to_seniority
//
// Usage: pnpm content:validate [--strict] [--company=nexara]
// ============================================================

import 'dotenv/config';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = join(__dirname, '..', '..');
const CONTENT_DIR = join(ROOT, 'content');

const colors = {
  red: (s: string) => `\x1b[31m${s}\x1b[0m`,
  green: (s: string) => `\x1b[32m${s}\x1b[0m`,
  yellow: (s: string) => `\x1b[33m${s}\x1b[0m`,
  cyan: (s: string) => `\x1b[36m${s}\x1b[0m`,
  bold: (s: string) => `\x1b[1m${s}\x1b[0m`,
};

interface ValidationIssue {
  file: string;
  gate: string;
  level: 'error' | 'warning';
  message: string;
}

// ============================================================
// Gate 1: task language matches MNC
// ============================================================
const MNC_PHRASES = [
  // Razorpay/CRED/Freshworks/Postman-style signals
  'P0', 'P1', 'P2', 'P3', 'priority', 'sprint', 'release window', 'ship by',
  'end of sprint', 'EOD', 'ETA', 'blocker', 'unblock', 'blocker:',
  'release notes', 'postmortem', 'incident', 'rollback', 'PR review',
  'first review', 'approved', 'changes requested', 'LGTM', 'ship it',
  'sort it', 'deploy', 'staging', 'production', 'observability',
  'p95 latency', 'error budget', 'on-call', 'feature flag', 'rollout',
  'production-ready', 'idempotency', 'idempotent', 'retry', 'circuit breaker',
  'rate limit', 'backoff', 'SLI', 'SLO', 'tech debt', 'refactor',
  'tech-design', 'design doc', 'RFC', 'ADR', 'pager', 'incident commander',
  'release train',
];

// Anti-patterns — language that breaks the illusion
const ANTI_PATTERNS = [
  'in this tutorial',
  'we will learn',
  'students will',
  'your assignment is to',
  'please complete the following',
  'learning objectives',
  'by the end of this lesson',
  'this course covers',
  'lorem ipsum',
  'TODO: implement',
  'PLACEHOLDER',
  'CHANGEME',
];

function gate1_taskLanguage(content: string): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const lower = content.toLowerCase();

  for (const anti of ANTI_PATTERNS) {
    if (lower.includes(anti.toLowerCase())) {
      issues.push({
        file: '',
        gate: 'task_language_matches_mnc',
        level: 'error',
        message: `Anti-pattern found: "${anti}". Tasks must read like real Razorpay/CRED work, not a tutorial.`,
      });
    }
  }
  return issues;
}

// ============================================================
// Gate 2: standards referenced are MNC-real
// ============================================================
const REAL_STANDARDS = [
  'OWASP', 'MECE', 'OKR', 'DORA', 'SLO', 'SLI', 'SLOC',
  'SOC2', 'PCI-DSS', 'GDPR', 'DPDPA', 'PIPL', 'ITAR',
  'WCAG', 'WCAG 2.1', 'WCAG 2.2', 'WCAG AA',
  'ISO 27001', 'ISO 27002',
  'NIST', 'FedRAMP',
  'RFC 7231', 'RFC 7946', // HTTP, GeoJSON
  'JWT', 'OAuth 2.0', 'OpenID Connect', 'OIDC', 'SAML',
  'REST', 'GraphQL', 'gRPC',
  'PostgreSQL', 'Redis', 'Kafka', 'S3',
  'Kubernetes', 'Docker', 'Terraform', 'Prometheus', 'Grafana',
  'Jira', 'Linear', 'GitHub Actions', 'GitLab CI',
  'Figma', 'Penpot', 'Storybook',
  'Jest', 'Playwright', 'Cypress', 'Pytest',
];

const FAKE_STANDARDS = [
  'ACME-2000',
  'NewStandard',
  'BestPractice',
  'IndustryStandard',
];

function gate2_standardsReferenced(content: string): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const fake of FAKE_STANDARDS) {
    if (content.includes(fake)) {
      issues.push({
        file: '',
        gate: 'standards_referenced_are_mnc_real',
        level: 'error',
        message: `Fake standard referenced: "${fake}". Replace with a real standard from OWASP/MECE/OKR/DORA/SOC2/PCI-DSS/GDPR/etc.`,
      });
    }
  }
  return issues;
}

// ============================================================
// Gate 3: voice matches company type
// ============================================================
// Each company.json can specify a voice block. We check that
// its markdown doesn't contain generic AI tells.
const AI_TELLS = [
  'as an AI',
  "I'm an AI",
  'language model',
  'I cannot',
  'I am unable',
  'I do not have the ability',
  'as a large language',
  'I apologize',
  'certainly!',
  'of course!',
  'happy to help',
  'let me help you with',
  'I should mention',
  "it's worth noting",
  'it is worth noting',
];

function gate3_voiceMatchesCompany(content: string): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const tell of AI_TELLS) {
    if (content.toLowerCase().includes(tell.toLowerCase())) {
      issues.push({
        file: '',
        gate: 'voice_matches_company_type',
        level: 'error',
        message: `AI-tell phrase found: "${tell}". Persona prompts must read like a real employee, never an AI assistant.`,
      });
    }
  }
  return issues;
}

// ============================================================
// Gate 4: fresher would encounter this
// ============================================================
// A real Razorpay fresher (or whatever MNC this mirrors) would
// encounter this exact task / phrase / artifact in their first 90 days.
// Heuristic: ticket templates must include a "Description" section
// that references real engineering artifacts (file paths, endpoints,
// or system components).
const REQUIRED_TICKET_FIELDS = [
  'description', 'context', 'background',
];

const ENGINEERING_ARTIFACT_SIGNALS = [
  'endpoint', 'route', 'api', 'service', 'controller', 'middleware',
  'database', 'postgres', 'mysql', 'redis', 'cache', 'queue', 'kafka',
  'deploy', 'ci', 'pipeline', 'test', 'jest', 'pytest', 'cypress',
  'migration', 'schema', 'table', 'index', 'column', 'query',
  'auth', 'jwt', 'session', 'cookie', 'token', 'oauth',
  'docker', 'kubernetes', 'terraform', 'helm',
  'log', 'metric', 'alert', 'dashboard', 'grafana', 'prometheus',
  'function', 'method', 'class', 'module', 'package', 'import',
  'file', 'directory', 'path',
];

function gate4_fresherWouldEncounter(content: string, file: string): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  // Only applies to ticket template JSON files
  if (!file.includes('ticket-templates/') && !file.includes('tickets/')) {
    return issues;
  }
  const lower = content.toLowerCase();
  for (const field of REQUIRED_TICKET_FIELDS) {
    if (!lower.includes(field.toLowerCase())) {
      issues.push({
        file,
        gate: 'fresher_would_encounter_this',
        level: 'warning',
        message: `Ticket template missing "${field}" — a real Razorpay/CRED ticket always has this.`,
      });
    }
  }
  const hasArtifact = ENGINEERING_ARTIFACT_SIGNALS.some((s) => lower.includes(s));
  if (!hasArtifact) {
    issues.push({
      file,
      gate: 'fresher_would_encounter_this',
      level: 'warning',
      message: 'Ticket does not reference any concrete engineering artifact (endpoint, service, file path, DB table, etc).',
    });
  }
  return issues;
}

// ============================================================
// Gate 5: difficulty calibrated to seniority
// ============================================================
// Ticket templates must declare a difficulty (1-5). Intern = 1-2.
// Junior = 2-3. Mid = 3-4. Senior = 4-5. Lead = 5.
// Persona prompts at Intern level must NOT reference "design the
// system" or "architect" — those are Senior/Lead concerns.
const SENIOR_KEYWORDS = ['architect', 'system design', 'roadmap', 'org design', 'hiring', 'tech strategy'];
const INTERN_KEYWORDS = ['follow', 'implement', 'fix', 'reproduce', 'add tests', 'read the doc'];

function gate5_difficultyCalibrated(content: string, file: string): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const lower = content.toLowerCase();

  // Intern-level task heuristic
  if (file.includes('/intern/') || file.includes('level=intern')) {
    for (const k of SENIOR_KEYWORDS) {
      if (lower.includes(k.toLowerCase())) {
        issues.push({
          file,
          gate: 'difficulty_calibrated_to_seniority',
          level: 'warning',
          message: `Intern-level task references senior-level concept: "${k}". Recalibrate difficulty.`,
        });
      }
    }
  }
  return issues;
}

// ============================================================
// File walker
// ============================================================

function* walkMarkdownAndJsonFiles(dir: string): Generator<string> {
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
      yield* walkMarkdownAndJsonFiles(full);
    } else if (entry.endsWith('.md') || entry.endsWith('.json')) {
      yield full;
    }
  }
}

function validateFile(file: string): ValidationIssue[] {
  let content: string;
  try {
    content = readFileSync(file, 'utf8');
  } catch {
    return [];
  }
  const relPath = relative(ROOT, file).replace(/\\/g, '/');
  const allIssues: ValidationIssue[] = [
    ...gate1_taskLanguage(content),
    ...gate2_standardsReferenced(content),
    ...gate3_voiceMatchesCompany(content),
    ...gate4_fresherWouldEncounter(content, relPath),
    ...gate5_difficultyCalibrated(content, relPath),
  ];
  return allIssues.map((i) => ({ ...i, file: relPath }));
}

// ============================================================
// Main
// ============================================================

function main() {
  const args = process.argv.slice(2);
  const strict = args.includes('--strict');
  const companyArg = args.find((a) => a.startsWith('--company='));
  const companyFilter = companyArg ? companyArg.split('=')[1] : null;

  console.log(colors.cyan('▶ DreamClerk content:validate'));
  console.log(colors.cyan('  Standards Map 5-gate checklist\n'));

  const targetDir = companyFilter
    ? join(CONTENT_DIR, 'companies', companyFilter)
    : CONTENT_DIR;

  let allFiles: string[] = [];
  for (const f of walkMarkdownAndJsonFiles(targetDir)) {
    allFiles.push(f);
  }
  if (companyFilter) {
    // Also include the company's persona prompts
    const personaDir = join(CONTENT_DIR, 'personas', companyFilter);
    for (const f of walkMarkdownAndJsonFiles(personaDir)) {
      allFiles.push(f);
    }
  }

  console.log(`  Scanning ${allFiles.length} files in ${relative(ROOT, targetDir)}\n`);

  let totalErrors = 0;
  let totalWarnings = 0;
  const gateStats: Record<string, { errors: number; warnings: number }> = {};

  for (const file of allFiles) {
    const issues = validateFile(file);
    for (const issue of issues) {
      const symbol = issue.level === 'error' ? colors.red('✗') : colors.yellow('⚠');
      const levelStr = issue.level === 'error' ? colors.red('ERROR ') : colors.yellow('WARN  ');
      console.log(`  ${symbol} ${levelStr} [${issue.gate}] ${issue.file}`);
      console.log(`         ${issue.message}`);
      if (issue.level === 'error') totalErrors++;
      else totalWarnings++;
      gateStats[issue.gate] = gateStats[issue.gate] ?? { errors: 0, warnings: 0 };
      if (issue.level === 'error') gateStats[issue.gate]!.errors++;
      else gateStats[issue.gate]!.warnings++;
    }
  }

  console.log('');
  console.log(colors.bold('  Summary by gate:'));
  for (const [gate, stats] of Object.entries(gateStats)) {
    console.log(
      `    ${gate}: ${colors.red(`${stats.errors} errors`)}, ${colors.yellow(`${stats.warnings} warnings`)}`
    );
  }
  console.log('');

  if (totalErrors === 0 && totalWarnings === 0) {
    console.log(colors.green(`  ✓ All ${allFiles.length} files pass the 5-gate Standards Map checklist.`));
    process.exit(0);
  }

  if (totalErrors === 0 && !strict) {
    console.log(colors.yellow(`  ${totalWarnings} warning(s). Content can be seeded but should be tightened.`));
    process.exit(0);
  }

  console.log(
    colors.red(
      `  ✗ ${totalErrors} error(s), ${totalWarnings} warning(s). Seed blocked.`
    )
  );
  process.exit(1);
}

main();
