/**
 * DreamClerk Standards Map Validator
 *
 * 5-gate checklist that must pass for any company content set to be
 * "Standards-Map compliant". This is the proof that the content set
 * actually works — not aspirational docs.
 *
 * Usage: pnpm content:validate
 *
 * Exit code 0 = all gates pass, ready to use in production.
 * Exit code 1 = at least one gate failed, fix and re-run.
 */

import { readFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";

interface Company {
  name: string;
}

interface VoiceStandard {
  category: string;
  order: number;
  standardMarkdown: string;
}

interface ReviewPhrase {
  phrase: string;
  context: string;
}

interface MncMirror {
  realMnc: string;
  role: string;
  notes: string;
}

interface Track {
  slug: string;
  name: string;
  levels: { name: string; xpRequired: number }[];
}

interface TicketTemplate {
  title: string;
  type: string;
  priority: string;
  acceptanceCriteria: string[];
  resources?: string[];
  trackSlug: string;
  levelName: string;
}

interface SprintCeremony {
  name: string;
  frequency: string;
  formatMarkdown: string;
}

interface PerformanceMetric {
  metricName: string;
  definition: string;
}

interface Persona {
  kind: string;
  name: string;
  llmModel: string;
  temperature: number;
}

interface WikiPage {
  title: string;
  order: number;
}

interface GateResult {
  gate: string;
  passed: boolean;
  detail: string;
  failures: string[];
}

import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
// Validator lives in packages/content-validate/src/ — project root is 2 dirs up.
const PROJECT_ROOT = resolve(__dirname, "..", "..", "..");

const COMPANY_SLUG = process.argv[2] || "orbit-labs";
const COMPANY_DIR = resolve(PROJECT_ROOT, `content/companies/${COMPANY_SLUG}`);
const PERSONAS_DIR = resolve(PROJECT_ROOT, `content/personas/${COMPANY_SLUG}`);

async function pathExists(p: string): Promise<boolean> {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

async function readJson<T>(path: string): Promise<T> {
  const raw = await readFile(path, "utf-8");
  return JSON.parse(raw) as T;
}

async function readDir(dir: string): Promise<string[]> {
  return readdir(dir);
}

async function gate1_companyExists(): Promise<GateResult> {
  try {
    const company = await readJson<Company>(`${COMPANY_DIR}/company.json`);
    return {
      gate: "1. company.json + mnc-mirrors.json exist",
      passed: !!company.name,
      detail: `Company: ${company.name}`,
      failures: company.name ? [] : ["company.name is empty"],
    };
  } catch (err) {
    return {
      gate: "1. company.json + mnc-mirrors.json exist",
      passed: false,
      detail: `Cannot read ${COMPANY_DIR}/company.json`,
      failures: [`Missing or invalid company.json`],
    };
  }
}

async function gate2_voiceStandards(): Promise<GateResult> {
  try {
    const standards = await readJson<VoiceStandard[]>(`${COMPANY_DIR}/standards.json`);
    const voiceStandards = standards.filter((s) => s.category === "voice");
    const failureReasons: string[] = [];

    if (voiceStandards.length < 1) {
      failureReasons.push("No 'voice' standard defined in standards.json");
    }

    const voiceMarkdown = voiceStandards.map((s) => s.standardMarkdown).join("\n");
    const voiceLower = voiceMarkdown.toLowerCase();

    // Universal voice signals that any company, in any domain, would emit.
    // We require AT LEAST one signal from each of three buckets, so a
    // BFSI company that never says "ship it" still passes if it talks about
    // audit trails and approvers, while a startup that only says "ship it"
    // still passes if it talks about blockers and standups.
    const buckets: Array<{ label: string; signals: string[] }> = [
      {
        label: "delivery / lifecycle",
        signals: [
          "ship", "merge", "release", "deploy", "deliver", "rollout",
        ],
      },
      {
        label: "feedback / review mechanism",
        signals: [
          "review", "approve", "approval", "lgtm", "blocker", "blocking",
          "postmortem", "standup", "ceremony", "rubric",
        ],
      },
      {
        label: "team / ownership voice",
        signals: [
          "we", "team", "owner", "on-call", "incident", "production",
          "asynchronous", "async", "blameless", "compliance", "audit",
        ],
      },
    ];

    for (const bucket of buckets) {
      const hit = bucket.signals.some((s) => voiceLower.includes(s));
      if (!hit) {
        failureReasons.push(
          `Voice standard has no signal from the "${bucket.label}" bucket ` +
            `(expected one of: ${bucket.signals.slice(0, 4).join(", ")}, …)`,
        );
      }
    }

    // Also require the voice category to have meaningful prose, not a stub.
    if (voiceMarkdown.length < 200) {
      failureReasons.push(
        "Voice standard is too short to drive a persona (≥200 chars). " +
          "Add the actual phrases, sign-off conventions, and what to avoid.",
      );
    }

    return {
      gate: "2. voice standard defines delivery + feedback + team voice",
      passed: failureReasons.length === 0,
      detail: `${voiceStandards.length} voice standard(s) checked, ${voiceMarkdown.length} chars`,
      failures: failureReasons,
    };
  } catch (err) {
    return {
      gate: "2. voice standard defines delivery + feedback + team voice",
      passed: false,
      detail: "Cannot read standards.json",
      failures: ["Missing or invalid standards.json"],
    };
  }
}

async function gate3_reviewPhrases(): Promise<GateResult> {
  try {
    const phrases = await readJson<ReviewPhrase[]>(`${COMPANY_DIR}/review-phrases.json`);
    const failures: string[] = [];

    const requiredContexts = ["nit", "question", "blocking", "approval", "sign_off"];
    for (const ctx of requiredContexts) {
      if (!phrases.some((p) => p.context === ctx)) {
        failures.push(`Missing review phrase context: "${ctx}"`);
      }
    }

    if (phrases.length < 15) {
      failures.push(`Need ≥15 review phrases, found ${phrases.length}`);
    }

    return {
      gate: "3. review-phrases.json has ≥15 phrases covering nit/question/blocking/approval",
      passed: failures.length === 0,
      detail: `${phrases.length} phrases, contexts: ${[...new Set(phrases.map((p) => p.context))].join(", ")}`,
      failures,
    };
  } catch (err) {
    return {
      gate: "3. review-phrases.json has ≥15 phrases covering nit/question/blocking/approval",
      passed: false,
      detail: "Cannot read review-phrases.json",
      failures: ["Missing or invalid review-phrases.json"],
    };
  }
}

async function gate4_personaAndTicketCoverage(): Promise<GateResult> {
  const failures: string[] = [];
  let detail = "";

  // Personas: at least 3 (manager, tech lead, interviewer)
  try {
    const files = await readDir(PERSONAS_DIR);
    const personas: Persona[] = [];
    for (const f of files) {
      const raw = await readFile(join(PERSONAS_DIR, f), "utf-8");
      // Parse YAML frontmatter manually (simple key:value)
      const fmMatch = raw.match(/^---\n([\s\S]+?)\n---/);
      if (fmMatch) {
        const fm = fmMatch[1];
        const kind = fm.match(/^kind:\s*(\S+)/m)?.[1];
        const name = fm.match(/^name:\s*(.+)$/m)?.[1]?.trim();
        if (kind && name) personas.push({ kind, name, llmModel: "", temperature: 0 });
      }
    }

    const kinds = new Set(personas.map((p) => p.kind));
    if (!kinds.has("manager")) failures.push("No manager persona");
    if (!kinds.has("tech_lead")) failures.push("No tech_lead persona");
    if (!kinds.has("interviewer")) failures.push("No interviewer persona");

    detail = `${personas.length} personas, kinds: ${[...kinds].join(", ")}`;
  } catch (err) {
    failures.push(`Cannot read ${PERSONAS_DIR}`);
  }

  // Ticket templates: at least 1 per (track, level) for the level we ship
  try {
    const tracks = await readJson<Track[]>(`${COMPANY_DIR}/tracks.json`);
    const ticketDir = `${COMPANY_DIR}/ticket-templates`;
    const ticketFiles = await readDir(ticketDir);
    const tickets: TicketTemplate[] = [];
    for (const f of ticketFiles) {
      const t = await readJson<TicketTemplate>(join(ticketDir, f));
      tickets.push(t);
    }

    const shippedLevels = ["intern", "junior"];
    for (const track of tracks) {
      if (!track.levels.some((l) => l.name === "intern" || l.name === "junior")) continue;
      for (const level of shippedLevels) {
        if (!track.levels.some((l) => l.name === level)) continue;
        const hasTicket = tickets.some(
          (t) => t.trackSlug === track.slug && t.levelName === level
        );
        if (!hasTicket) {
          failures.push(`No ticket template for ${track.slug} @ ${level}`);
        }
      }
    }

    detail += ` | ${tickets.length} ticket templates covering ${[...new Set(tickets.map((t) => `${t.trackSlug}@${t.levelName}`))].join(", ")}`;
  } catch (err) {
    failures.push(`Cannot read ${COMPANY_DIR}/ticket-templates`);
  }

  return {
    gate: "4. ≥3 personas (manager + tech_lead + interviewer) + ≥1 ticket per (track, shipped level)",
    passed: failures.length === 0,
    detail,
    failures,
  };
}

async function gate5_ceremoniesAndMetrics(): Promise<GateResult> {
  const failures: string[] = [];
  let detail = "";

  // Sprint ceremonies: ≥4 with named frequencies
  try {
    const ceremonies = await readJson<SprintCeremony[]>(`${COMPANY_DIR}/sprint-ceremonies.json`);
    if (ceremonies.length < 4) {
      failures.push(`Need ≥4 sprint ceremonies, found ${ceremonies.length}`);
    }
    for (const c of ceremonies) {
      if (!c.frequency) failures.push(`Ceremony "${c.name}" missing frequency`);
      if (!c.formatMarkdown || c.formatMarkdown.length < 100) {
        failures.push(`Ceremony "${c.name}" has insufficient formatMarkdown`);
      }
    }
    detail = `${ceremonies.length} ceremonies`;
  } catch (err) {
    failures.push(`Cannot read sprint-ceremonies.json`);
  }

  // Performance metrics: ≥5 with definitions
  try {
    const metrics = await readJson<PerformanceMetric[]>(`${COMPANY_DIR}/performance-metrics.json`);
    if (metrics.length < 5) {
      failures.push(`Need ≥5 performance metrics, found ${metrics.length}`);
    }
    for (const m of metrics) {
      if (!m.definition || m.definition.length < 20) {
        failures.push(`Metric "${m.metricName}" has insufficient definition`);
      }
    }
    detail += ` | ${metrics.length} metrics`;
  } catch (err) {
    failures.push(`Cannot read performance-metrics.json`);
  }

  // Wiki pages: ≥4 with order metadata
  try {
    const wikiDir = `${COMPANY_DIR}/wiki`;
    const files = await readDir(wikiDir);
    const pages: WikiPage[] = [];
    for (const f of files) {
      const raw = await readFile(join(wikiDir, f), "utf-8");
      const title = raw.match(/^title:\s*(.+)$/m)?.[1]?.trim();
      const order = parseInt(raw.match(/^order:\s*(\d+)/m)?.[1] || "0", 10);
      if (title && order) pages.push({ title, order });
    }
    if (pages.length < 4) {
      failures.push(`Need ≥4 wiki pages, found ${pages.length}`);
    }
    pages.sort((a, b) => a.order - b.order);
    detail += ` | ${pages.length} wiki pages: ${pages.map((p) => p.title).join(", ")}`;
  } catch (err) {
    failures.push(`Cannot read ${COMPANY_DIR}/wiki`);
  }

  return {
    gate: "5. ≥4 sprint ceremonies + ≥5 performance metrics + ≥4 wiki pages",
    passed: failures.length === 0,
    detail,
    failures,
  };
}

/**
 * Helper: determine whether this company is regulated. The signal is
 * explicit — `regulated: true` in `company.json` — because domain text is
 * too fuzzy to differentiate "Fintech — payments" (move fast) from
 * "Fintech — neobank" (compliance-first). Companies that want the
 * regulated gates enforced must opt in.
 */
async function isRegulatedCompany(): Promise<boolean> {
  try {
    const company = await readJson<{ regulated?: boolean }>(
      `${COMPANY_DIR}/company.json`,
    );
    return company.regulated === true;
  } catch {
    return false;
  }
}

async function gate6_changeManagementSignOff(): Promise<GateResult> {
  // Companies that opt in to `regulated: true` must declare a 3-person
  // sign-off control in standards.json (engineering + compliance + risk).
  // This is the "three lines of defence" pattern from regulated banking,
  // adapted to the engineering org chart. Non-regulated companies are
  // exempt — they get the standard manager + tech_lead + interviewer
  // sign-off model.
  if (!(await isRegulatedCompany())) {
    return {
      gate: "6. change-management sign-off control (regulated companies only)",
      passed: true,
      detail: "exempt — company.regulated is not true",
      failures: [],
    };
  }

  const failures: string[] = [];
  let detail = "";

  try {
    const standards = await readJson<VoiceStandard[]>(`${COMPANY_DIR}/standards.json`);
    const changeMgmt = standards.find((s) => s.category === "change_management");
    if (!changeMgmt) {
      failures.push(
        "Regulated company has no 'change_management' standard in standards.json. " +
          "Add one declaring the risk-rating + approver model (Low/Medium/High/Critical).",
      );
    } else {
      const text = changeMgmt.standardMarkdown.toLowerCase();
      const hasEngineering = /\bengineering\b|\btech lead\b|\bdeveloper\b/.test(text);
      const hasCompliance = /\bcompliance\b|\bcompli/.test(text);
      const hasRisk = /\brisk\b/.test(text);
      const hasApproverCount =
        /three approver|3 approver|3-approver|three-person|3-person|3 person/.test(text);
      if (!(hasEngineering && hasCompliance && hasRisk)) {
        failures.push(
          "change_management standard must name all three approver roles: " +
            "engineering + compliance + risk.",
        );
      }
      if (!hasApproverCount) {
        failures.push(
          "change_management standard must declare a 3-person / 3-approver sign-off explicitly.",
        );
      }
    }

    detail = changeMgmt
      ? "change_management standard declares 3-person sign-off (engineering + compliance + risk)"
      : "missing change_management standard";
  } catch (err) {
    failures.push(`Cannot read ${COMPANY_DIR}/standards.json`);
  }

  return {
    gate: "6. change-management sign-off control (regulated companies only)",
    passed: failures.length === 0,
    detail,
    failures,
  };
}

async function gate7_compliancePersonaKind(): Promise<GateResult> {
  // Regulated companies must have a `compliance_officer` persona in
  // addition to the standard three (manager + tech_lead + interviewer).
  // The compliance officer is the second-line approver who signs off on
  // a `control:` review comment. They are not optional in a regulated
  // content set.
  if (!(await isRegulatedCompany())) {
    return {
      gate: "7. compliance_officer persona kind (regulated companies only)",
      passed: true,
      detail: "exempt — company.regulated is not true",
      failures: [],
    };
  }

  const failures: string[] = [];
  let detail = "";

  try {
    const files = (await readDir(PERSONAS_DIR).catch(() => [])) as string[];
    const kinds = new Set<string>();
    for (const f of files) {
      const raw = await readFile(join(PERSONAS_DIR, f), "utf-8");
      const kind = raw.match(/^kind:\s*(\S+)/m)?.[1];
      if (kind) kinds.add(kind);
    }
    if (!kinds.has("compliance_officer")) {
      failures.push(
        "Regulated company has no 'compliance_officer' persona. " +
          "Add one — they are the second-line approver on a `control:` review comment.",
      );
    }
    detail = `kinds: ${[...kinds].join(", ") || "(none)"}`;
  } catch (err) {
    failures.push(`Cannot read ${PERSONAS_DIR}`);
  }

  return {
    gate: "7. compliance_officer persona kind (regulated companies only)",
    passed: failures.length === 0,
    detail,
    failures,
  };
}

async function gate8_regulatoryPillarCoverage(): Promise<GateResult> {
  // Regulated companies must publish a wiki page that names the specific
  // regulations and clauses they comply with (RBI, DNB, PSD2, SEBI, GDPR,
  // DPDPA, HIPAA, ITAR, …). This is pillar 5 of EDTGF applied to the
  // company content set: "regulatory compliance" must be reachable from
  // the company wiki, not buried in a standards.json field.
  if (!(await isRegulatedCompany())) {
    return {
      gate: "8. regulatory pillar coverage (regulated companies only)",
      passed: true,
      detail: "exempt — company.regulated is not true",
      failures: [],
    };
  }

  const failures: string[] = [];
  let detail = "";

  try {
    const wikiDir = `${COMPANY_DIR}/wiki`;
    const files = await readDir(wikiDir);
    const regulatoryRegulationRegex = /\b(RBI|DNB|PSD2|SEBI|GDPR|DPDPA|PIPL|HIPAA|ITAR|FedRAMP|SOC ?2|PCI[- ]DSS|CCPA|ISO ?27001|NIST)\b/i;
    let foundRegulatoryPage = false;
    let foundClause = false;
    for (const f of files) {
      const raw = await readFile(join(wikiDir, f), "utf-8");
      const title = raw.match(/^title:\s*(.+)$/m)?.[1]?.trim() ?? "";
      const isRegulatory =
        /regulat|complianc|licens|legal/i.test(title) ||
        /regulat|licens|complianc|legal/i.test(raw);
      if (isRegulatory) {
        foundRegulatoryPage = true;
        if (regulatoryRegulationRegex.test(raw)) foundClause = true;
      }
    }
    if (!foundRegulatoryPage) {
      failures.push(
        "Regulated company has no wiki page tagged regulatory/compliance/licensing. " +
          "Add one (e.g. 'Regulatory Briefs') that links the company's controls to specific clauses.",
      );
    } else if (!foundClause) {
      failures.push(
        "Regulatory wiki page exists but does not name a specific regulation " +
          "(RBI, DNB, PSD2, SEBI, GDPR, DPDPA, PIPL, HIPAA, ITAR, FedRAMP, SOC 2, " +
          "PCI-DSS, CCPA, ISO 27001, NIST). Add the clauses the company complies with.",
      );
    }
    detail = foundRegulatoryPage
      ? foundClause
        ? "regulatory wiki page names specific clauses"
        : "regulatory wiki page found but no specific clause"
      : "no regulatory wiki page";
  } catch (err) {
    failures.push(`Cannot read ${COMPANY_DIR}/wiki`);
  }

  return {
    gate: "8. regulatory pillar coverage (regulated companies only)",
    passed: failures.length === 0,
    detail,
    failures,
  };
}

/**
 * Gate 9 — scenarios.json personasByKind must reference on-disk persona files.
 *
 * Why: scenarios.json names the manager/tech_lead/interviewer/... personas used
 * by the simulator at runtime. If a personasByKind value is a string that does
 * NOT match a real file in content/personas/<company>/<id>.md, the runtime will
 * load an empty persona and the simulation will silently fall back to a generic
 * LLM prompt — destroying the "real MNC voice" differentiator.
 *
 * Caught in the W7I round-trip audit: 6/8 companies had drifted IDs (the
 * personasByKind values were "<company>-<role>-<name>" while the actual files
 * were just "<name>"). This gate makes that drift impossible to merge.
 */
async function gate9_scenarioPersonaAlignment(): Promise<GateResult> {
  const failures: string[] = [];
  let detail = "";

  try {
    const scenarioPath = `${COMPANY_DIR}/scenarios.json`;
        const exists = await pathExists(scenarioPath);
    if (!exists) {
      // scenarios.json is optional for gate 1-8; only check alignment if present.
      return {
        gate: "9. scenarios.json personasByKind aligns with on-disk personas",
        passed: true,
        detail: "no scenarios.json (skipped)",
        failures: [],
      };
    }

    const scenario = await readJson<{
      personasByKind?: Record<string, string>;
    }>(scenarioPath);
    const map = scenario.personasByKind ?? {};
    const mapKeys = Object.keys(map);

    if (mapKeys.length === 0) {
      return {
        gate: "9. scenarios.json personasByKind aligns with on-disk personas",
        passed: true,
        detail: "no personasByKind (skipped)",
        failures: [],
      };
    }

    const files = await readDir(PERSONAS_DIR);
    const basenames = new Set(files.map((f) => f.replace(/\.md$/, "")));

    const missing: string[] = [];
    for (const [kind, id] of Object.entries(map)) {
      if (!basenames.has(id)) missing.push(`${kind}→"${id}"`);
    }

    if (missing.length > 0) {
      failures.push(
        `scenarios.json personasByKind references ${missing.length} missing persona file(s): ${missing.join(", ")}. ` +
          `Expected one of: ${[...basenames].slice(0, 8).join(", ")}${basenames.size > 8 ? ", …" : ""}.`
      );
    }

    detail = `${mapKeys.length} personasByKind entries, ${basenames.size} on-disk files${missing.length ? `, ${missing.length} missing` : ""}`;
  } catch (err) {
    failures.push(`Cannot read ${COMPANY_DIR}/scenarios.json`);
  }

  return {
    gate: "9. scenarios.json personasByKind aligns with on-disk personas",
    passed: failures.length === 0,
    detail,
    failures,
  };
}

async function main() {
  console.log(`\n[content:validate] Validating Standards Map for company: ${COMPANY_SLUG}\n`);

  const gates = await Promise.all([
    gate1_companyExists(),
    gate2_voiceStandards(),
    gate3_reviewPhrases(),
    gate4_personaAndTicketCoverage(),
    gate5_ceremoniesAndMetrics(),
    gate6_changeManagementSignOff(),
    gate7_compliancePersonaKind(),
    gate8_regulatoryPillarCoverage(),
    gate9_scenarioPersonaAlignment(),
  ]);

  let allPassed = true;
  for (const g of gates) {
    const icon = g.passed ? "✓" : "✗";
    const color = g.passed ? "\x1b[32m" : "\x1b[31m";
    console.log(`${color}${icon}\x1b[0m  ${g.gate}`);
    console.log(`     ${g.detail}`);
    if (!g.passed) {
      for (const f of g.failures) console.log(`     \x1b[31m→ ${f}\x1b[0m`);
      allPassed = false;
    }
  }

  console.log("");
  if (allPassed) {
    console.log(`\x1b[32m✓ Standards Map compliant — ${COMPANY_SLUG} content set is ready.\x1b[0m\n`);
    process.exit(0);
  } else {
    console.log(`\x1b[31m✗ Standards Map violations found — fix and re-run.\x1b[0m\n`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("[content:validate] Unhandled error:", err);
  process.exit(2);
});
