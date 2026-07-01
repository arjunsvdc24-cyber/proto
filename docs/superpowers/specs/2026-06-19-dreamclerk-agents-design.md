# dreamclerkagents — Design Spec

> **Status:** Draft v0.1
> **Date:** 2026-06-19
> **Build location:** `C:\Users\arjun\Downloads\Dreamclerk agent\` (the pre-existing sibling folder with `package.json` already in place; **not** inside `dreamclerkv2/`)
> **Spec file location:** `C:\Users\arjun\Downloads\dreamclerkv2\docs\superpowers\specs\2026-06-19-dreamclerk-agents-design.md` (this file — kept in v2 for record, build happens in the sibling folder)
> **Package name** (npm, no hyphen — matches existing `package.json`): `dreamclerkagents`
> **Audience:** Solo builder, future AI agents, integration into `dreamclerkv2/apps/persona-runtime` in v0.2

---

## 0. Where this builds

The implementation lands in **`C:\Users\arjun\Downloads\Dreamclerk agent\`**, a
standalone sibling folder to `dreamclerkv2/`. The folder already contains:

- `package.json` — name `dreamclerkagents`, bin `dreamclerk` (calls `./bin/dreamclerk.mjs`)
- `tsconfig.json`, `tsconfig.build.json` — strict mode, ES2022, NodeNext
- `vitest.config.ts` — vitest, single fork
- `bin/dreamclerk.mjs` — CLI shim
- `.nvmrc` — node 20
- `.gitignore` — node_modules, dist, *.db
- `README.md` — high-level description (the original 18-agent list; this spec **supersedes** it — the 15 DreamClerk-specific agents in §5 are the canonical v0.1 set)

The spec **does not** create a new folder under `dreamclerkv2/`. The build
fills in the `src/`, `test/`, `agents/`, `docs/adr/`, and the rest of the
layout from §13/§14 inside the existing folder.

### Reconciliation with the existing `README.md`

The existing `README.md` in `Dreamclerk agent/` describes 18 generic dev-role
agents (coder, security-analyst, code-reviewer, …). After this spec lands,
the README is **rewritten** to match the 15-agent DreamClerk set, the voice
layer, the 3-tier cost router, the learn-mode bug catalog, and the function-
first public API. The README's config-path example (`~/.dreamclerk/config.json`)
is also the canonical path — not `~/.dreamclerk-agents/config.json`.

---

## 1. What this is

`dreamclerkagents` (the package name; folder is `Dreamclerk agent/`) is a
self-contained TypeScript/Node.js package that powers the AI side of the
DreamClerk simulated-employment platform. It coordinates fifteen
company-agnostic AI agents into swarms that simulate a real working team
around a student, executes a three-tier cost-cutting model router
(mock → haiku → sonnet/opus), records every attempt in SQLite + Jaccard
memory, and exposes a function-first programmatic API plus a thin CLI.

It is **not** the DreamClerk product. The product lives in the
`dreamclerkv2/apps/*` surfaces (the W4.8 product code). This package is
the engine the persona-runtime service in v0.2 will eventually import.

## 2. Repo and monorepo boundary

| Concern | Where |
|---|---|
| Lives in | `C:\Users\arjun\Downloads\Dreamclerk agent\` (sibling to `dreamclerkv2/`) |
| Type | Sibling to `apps/`, `packages/`, `content/`, **not** wired into the pnpm workspace in v0.1 |
| Owns | `package.json`, `tsconfig.json`, `tsconfig.build.json`, `vitest.config.ts`, `.nvmrc`, `bin/`, `agents/`, `docs/adr/`, `src/`, `test/` |
| Does not touch | `pnpm-workspace.yaml`, `turbo.json`, `apps/*`, `packages/*`, `content/*`, root `package.json` |
| v0.2 integration | Becomes a pnpm workspace package inside `dreamclerkv2/`; `apps/persona-runtime` imports `runSwarm`, `runAgent`, `assembleTeam` from it |

Self-containment is the contract. The integration step is one PR that adds
the workspace entry inside `dreamclerkv2/pnpm-workspace.yaml` and rewires
the import in `apps/persona-runtime`; no churn to the rest of the v0.1 build
in `Dreamclerk agent/`.

## 3. Ruflo patterns adopted

The `ruvnet/ruflo` v3 architecture informed the following decisions (see
`docs/adr/0001`, `0002`, `0003` for the tradeoffs in detail).

| Ruflo pattern | Adopted as |
|---|---|
| YAML agent definitions (`type`, `version`, `capabilities`, `optimizations`) | `agents/*.yaml` + one generic TS `Agent` class |
| 3-tier model router (Agent Booster → Haiku → Sonnet/Opus) | 3-tier router: **mock → haiku → sonnet/opus** |
| Per-model price table + `costUsd()` | `src/llm/pricing.ts` with `MODEL_PRICES` and `costUsd()` |
| Cost ceiling as first-class config | `costCeilingUsd` in `~/.dreamclerk/config.json` |
| EventEmitter-based event bus | `src/swarm/bus.ts` with typed events |
| Plugin-style extension points | `src/plugins/{audit-log, cost-tracker}/` |
| DDD-style domain folders | `src/domain/{agent, task, team, handoff, learn, company, memory, pricing}.ts` |
| Vitest, tsx, strict TS, Node 20+ | Already in `package.json` (no change) |
| CLI helpers importable as modules | `bin/dreamclerk.mjs` shim + `src/cli/commands/*.ts` |

## 4. Ruflo patterns explicitly diverged

| Ruflo does | We do | Why |
|---|---|---|
| MCP server first (stdio/HTTP/WS) | Function-first API + thin CLI | `apps/persona-runtime` will import us as a library, not call us over MCP |
| Sub-packages (`@claude-flow/memory`, `@claude-flow/swarm`…) | Single `src/` with internal layers | v0.1 surface is small. v0.2 can split. |
| HNSW + AgentDB + RuVector | SQLite + Jaccard (default) + optional MiniLM | DreamClerk's "memory" is per-user attempt history. HNSW is overkill at v0.1 scale. |
| 10 ADRs | 3 ADRs | Spec doc is the source of truth; ADRs are for genuinely contested tradeoffs |
| 100+ dev-role agents | 15 company-agnostic role agents + voice layer | DreamClerk is a simulated-employment product, not a dev-tooling product |

## 5. The 15 agents

### Orchestrators (2)
- `swarm-coordinator` — top-level; receives a task, picks team, runs the loop
- `ticket-triage` — reads a `TicketTemplate` JSON, decides which track specialist + persona reviewers to assign

### Personas (4)
- `ai-recruiter` — runs the `RecruiterInterview` flow (SPEC §4)
- `ai-manager` — sprint framing, blockers, escalations
- `ai-tech-lead` — **also the team lead**: runs standups, assigns tickets, reviews code, selects bug-catalog entries in learn-mode, writes the final learning note
- `ai-interviewer` — runs the promotion interview

### Team roles (3)
- `pm` — writes PRD, breaks into tickets, owns the timeline
- `peer` — asks questions in Slack-style messages, second-opinion angle
- `designer` — produces a Figma-style brief. In learn-mode, **seeds a UX flaw** at the designer→engineer handoff (see §10)

### Track specialists (6) — all functional in v0.1
- `backend-engineer` — handles backend tickets (e.g. `intern-backend-jwt-fix.json`)
- `frontend-engineer` — handles frontend tickets (e.g. `intern-frontend-design-tokens.json`)
- `aiml-engineer` — handles AI/ML tickets (e.g. `intern-aiml-eval-dataset.json`)
- `data-engineer` — handles data tickets (e.g. `intern-data-merchant-funnel.json`)
- `devops-engineer` — handles DevOps tickets (e.g. `intern-devops-ci-flake.json`)
- `security-engineer` — handles security tickets (e.g. `intern-security-rate-limit.json`)

### Team assembly
When a student picks a track, `assembleTeam(track, seniority, company, opts)`
returns six agents. The engineer slot is the chosen track; the other five
are always present unless the track makes one redundant (e.g. `designer`
is deprioritized for pure backend tickets).

## 6. Voice layer (company context)

Agents are company-agnostic. The voice profile loads at runtime from a
hardcoded TS module in v0.1.

```ts
loadVoiceProfile(slug: CompanySlug): VoiceProfile
```

| `CompanySlug` | Status in v0.1 | Status in SPEC §2 |
|---|---|---|
| `nexara` | ✓ shipped | live |
| `orbit-labs` | ✓ shipped | live |
| `vaultx` | ✓ shipped | live |
| `meridian`, `pulse-media`, `greenstack`, `bridgehr`, `clearlens` | throws `VoiceNotSeededError` | deferred, surfaced on public site as "Coming August 2026" |

The `VoiceNotSeededError` is caught by the CLI and rendered as the same
"Coming August 2026" message the public site already shows. The product
surface stays consistent.

## 7. Three-tier model router (the cost-cutting core)

### Tiers
| Tier | Model | Latency | Cost | Default for |
|---|---|---|---|---|
| 1 | `mock` | <1ms | $0 | Echo persona voice, return canned responses, replay past attempts from memory |
| 2 | `claude-haiku-4-5` (or `gpt-4.1-mini`) | ~500ms | ~$1/Mtok in | 80% of routine LLM work: simple code review, standard reviews, ticket routing, persona voice generation |
| 3 | `claude-sonnet-4-6` / `claude-opus-4-8` | 2–5s | $3–$15/Mtok in | Novel reasoning only: capstone, crisis mode, ambiguous escalation, large-context synthesis |

### Routing signals (in priority order)
1. **Cost ceiling state** — if `getCeilingState() === 'exceeded'`, force tier 1 with a warning
2. **Memory hit** — if SQLite + Jaccard returns a past attempt with similarity ≥ 0.85 and `success: true`, return that result (no LLM call)
3. **Heuristic keyword match** — word-boundary anchored patterns pick the obvious tier (e.g. "capstone" → tier 3, "echo voice" → tier 1)
4. **Per-agent `prefer_cost` flag in YAML** — recruiters default cheap, interviewers in capstone default expensive
5. **Intent classification fallback** (haiku) — when heuristics are unsure, a fast haiku call picks the tier
6. **Explicit escalation** — tech-lead can mark a task as `escalate_to: sonnet` in the YAML, forcing tier 3

### Cost ceiling enforcement
`costCeilingUsd` from config. On every LLM call, `costUsd(model, in, out)`
is added to the running total. If the total would exceed the ceiling, the
router refuses to escalate past the current tier and emits a `cost:ceiling`
event. The CLI shows a live counter via the `cost-tracker` plugin.

### Per-model price table (`src/llm/pricing.ts`)
Single source of truth. Unknown model ids fall back to a conservative
$1/Mtok blended estimate so spend never silently drops.

```ts
MODEL_PRICES = {
  'mock': { in: 0, out: 0 },
  'claude-haiku-4-5': { in: 1.00, out: 5.00 },
  'claude-sonnet-4-6': { in: 3.00, out: 15.00 },
  'claude-opus-4-8': { in: 15.00, out: 75.00 },
  'gpt-4.1': { in: 2.00, out: 8.00 },
  'ollama/*': { in: 0, out: 0 },  // local
}
```

### Why this saves API cost
1. Mock-first means 60–80% of routine interactions are $0.
2. Memory hit means repeats never re-call the LLM.
3. Haiku is ~10× cheaper than sonnet; the router only goes to sonnet when
   the work is genuinely novel.
4. Cost ceiling prevents runaway spend.
5. `prefer_cost` lets the student / operator set a per-task cost posture.
6. Parallel tool execution (one model response fires code + tests + standards
   check) cuts round-trips. Ruflo's "parallel MCP tool execution" pattern.
7. Cost-tracker plugin is event-driven, not polled.
8. The 5 deferred companies' `loadVoiceProfile(slug)` call throws
   `VoiceNotSeededError` before any LLM call is dispatched for those slugs.
   That throw is what saves cost for the deferred slugs — the LLM is never
   reached because the voice load fails fast.

## 8. Memory layer

### Storage
- `better-sqlite3` (already a dependency)
- Single file: `~/.dreamclerk/memory.db`
- Schema in `src/memory/schema.sql` with two tables:
  - `attempts` — id, agent_id, company_slug, task_hash, prompt, output, tier, model, input_tokens, output_tokens, cost_usd, success, created_at
  - `embeddings` — attempt_id, vector (JSON array), embedder_type

### Embedder
- Default: Jaccard token similarity (`src/memory/jaccard.ts`)
- Optional: MiniLM via `@xenova/transformers` (`src/memory/minilm.ts`),
  loaded lazily, never required

### Bias scoring (`src/memory/bias.ts`)
For each new task, look up the top-K most similar past attempts. Compute
a bias score per agent: `success_rate × exp(-similarity_distance)`. The
router reads this score and biases the tier/agent selection.

## 9. Swarm + handoff

### Bus (`src/swarm/bus.ts`)
- `events.EventEmitter`-based
- Topic channels (per agent-id, per handoff-id)
- FIFO per topic, bounded backpressure (drop oldest with a `bus:dropped` event)
- Typed events: `agent:result`, `handoff:start`, `handoff:end`, `learn:bug-injected`, `cost:ceiling`, `error`

### Topology (`src/swarm/topology.ts`)
- v0.1: hierarchical only
- Coordinator (swarm-coordinator) decomposes task, dispatches to team, collects results, synthesizes
- Other topologies (mesh, ring) deferred to v0.2

### Handoff protocol (`src/swarm/handoff.ts`)
- Each handoff is a typed object: `{ from: AgentId, to: AgentId, payload, learnMode?, injectBug? }`
- The handoff module checks the `injectBug` flag, looks up the catalog, and
  injects a typed bug into the payload before the receiving agent sees it
  (see §10)

## 10. Learn-mode + bug catalog

### Opt-in
Project starts with `learnMode: 'inject-bugs' | 'clean'`. Default = `clean`.

### Bug catalog (`src/swarm/bug-catalog.ts`)
Typed list, not free-form LLM invention. Each entry is a deterministic
mutation of the input payload, so v0.1 has predictable, testable failures.

```ts
type BugCatalogEntry = {
  id: string;                  // e.g. 'a11y-missing-aria'
  category: BugCategory;       // 'a11y' | 'validation' | 'off-by-one' | 'n-plus-one' | 'error-handling' | 'security'
  track: TrackId[];            // which tracks this bug applies to
  severity: 'nit' | 'question' | 'blocking';
  description: string;         // what the bug looks like
  hint: string;                // what the tech lead says in the learning note
  inject: (payload: object) => object;  // deterministic mutator on the typed JSON payload (TicketTemplate or Submission)
}
```

The mutator operates on the **structured JSON** between agents, not on the
rendered prompt text. The receiving agent sees a payload that is internally
consistent (the bug looks like real work, not garbled text), which keeps
tests deterministic.

### Injection points (v0.1)
1. **Designer → Engineer handoff** — `designer` mutates the brief with a UX flaw
   (missing `aria-label`, empty state not designed, etc.) before the engineer sees it
2. **Engineer → Student handoff** — the track specialist mutates its output
   with a typed bug (unhandled promise, missing validation, off-by-one) before
   the tech lead reviews it

In both cases, the tech lead notices in review and writes a learning note
pointing to the seeded bug.

### What the bug is NOT
- It is not random LLM hallucination
- It is not a security exploit
- It is not a failure case that obscures the lesson

Each catalog entry exists because it teaches something a real engineer
needs to spot. The catalog is small in v0.1 (~12 entries, 2 per category ×
6 tracks) and grows deliberately.

## 11. CLI

```
dreamclerk init                       Scaffold ~/.dreamclerk/config.json
dreamclerk run "<task>"               Run a single agent chosen by the router
dreamclerk swarm "<task>"             Run a multi-agent swarm
dreamclerk team <track> [--seniority] [--company]  Show the team for a track
dreamclerk learn "<task>"             Run a learn-mode scenario
dreamclerk agents list|inspect        List / show agents
dreamclerk memory stats|search        Memory store
dreamclerk cost                       Live cost counter + ceiling state
dreamclerk config get|set             Config
dreamclerk repl                       Interactive REPL
```

The `dreamclerk` binary is installed by the existing `bin` field in the
sibling folder's `package.json` (entry `./bin/dreamclerk.mjs`). It forwards
into `src/cli/index.ts`, which dispatches by subcommand.

## 12. Public API (function-first, what `apps/persona-runtime` will import)

```ts
// Orchestration
export { runSwarm } from './swarm/coordinator';
export { assembleTeam, getTeamFor } from './swarm/assemble-team';
//   assembleTeam(track, seniority, company, opts?) -> Promise<Team>
//   getTeamFor(company) -> TeamSpec[]   // static team templates per company

// Single-agent
export { runAgent } from './agents/runtime';
export { listAgents, getAgent, getAgentYaml } from './agents/registry';

// Routing
export { triageTicket } from './routing';
//   triageTicket(ticketTemplatePath, companySlug) -> Promise<{ agentIds: AgentId[]; reviewers: AgentId[]; confidence: number }>

// Voice (company context)
export { loadVoiceProfile, listVoices, VoiceNotSeededError } from './voice';

// Memory
export { searchMemory, recordAttempt, getMemoryStats } from './memory/store';

// Cost
export { costUsd, MODEL_PRICES, getSpend, getCeilingState } from './llm/pricing';

// Types
export type { Agent, AgentContext, AgentResult } from './domain/agent';
export type { CompanySlug, VoiceProfile } from './domain/company';
export type { Team, TeamRole, Handoff, BugInjection, LearnMode } from './domain/team';
export type { Task, TicketTemplate, Submission } from './domain/task';
```

## 13. Folder tree

```
Dreamclerk agent/                  (the existing folder, NOT created by this spec)
├── package.json                  (name: dreamclerkagents, bin: dreamclerk → ./bin/dreamclerk.mjs)
├── tsconfig.json
├── tsconfig.build.json
├── vitest.config.ts
├── .nvmrc                        ← 20
├── README.md                     (rewritten in §0 to match this spec)
├── bin/
│   └── dreamclerk.mjs            ← existing CLI shim, forwarded into src/cli/index.ts
├── agents/                       ← YAML agent definitions
│   ├── orchestrators/
│   │   ├── swarm-coordinator.yaml
│   │   └── ticket-triage.yaml
│   ├── personas/
│   │   ├── ai-recruiter.yaml
│   │   ├── ai-manager.yaml
│   │   ├── ai-tech-lead.yaml
│   │   └── ai-interviewer.yaml
│   ├── team-roles/
│   │   ├── pm.yaml
│   │   ├── peer.yaml
│   │   └── designer.yaml
│   └── tracks/
│       ├── backend-engineer.yaml
│       ├── frontend-engineer.yaml
│       ├── aiml-engineer.yaml
│       ├── data-engineer.yaml
│       ├── devops-engineer.yaml
│       └── security-engineer.yaml
├── docs/
│   └── adr/
│       ├── 0001-yaml-agent-format.md
│       ├── 0002-three-tier-router.md
│       └── 0003-sqlite-jaccard-memory.md
├── src/                         ← see §14
└── test/                        ← mirrors src/
```

## 14. src/ tree (single package, layered)

```
src/
├── index.ts                     ← public exports (§12)
├── errors.ts
├── domain/                      ← DDD entities
│   ├── agent.ts
│   ├── task.ts
│   ├── team.ts
│   ├── handoff.ts
│   ├── learn.ts
│   ├── company.ts
│   ├── memory.ts
│   └── pricing.ts
├── agents/
│   ├── loader.ts                ← reads YAML at startup
│   ├── registry.ts              ← 15-agent registry
│   ├── runtime.ts               ← generic Agent class
│   └── prompt-builder.ts        ← system prompt + voice + task composition
├── voice/
│   ├── index.ts
│   ├── nexara.ts
│   ├── orbit-labs.ts
│   └── vaultx.ts
├── llm/
│   ├── provider.ts              ← LLMProvider interface
│   ├── mock.ts                  ← tier 1
│   ├── anthropic.ts             ← tier 2/3
│   ├── openai.ts                ← optional tier 2
│   ├── ollama.ts                ← optional tier 1 local
│   ├── pricing.ts               ← MODEL_PRICES + costUsd()
│   └── chain.ts                 ← fallback + ceiling
├── routing/                     ← 3-tier model router
│   ├── index.ts
│   ├── tiers.ts
│   ├── heuristics.ts
│   ├── intent.ts
│   ├── memory-lookup.ts
│   └── ceiling.ts
├── memory/
│   ├── store.ts                 ← better-sqlite3
│   ├── embedder.ts              ← dispatcher
│   ├── jaccard.ts
│   ├── minilm.ts                ← optional
│   ├── bias.ts
│   └── schema.sql
├── swarm/
│   ├── bus.ts                   ← EventEmitter, typed events
│   ├── topology.ts              ← hierarchical
│   ├── handoff.ts               ← incl. learn-mode injection
│   ├── learn-mode.ts
│   ├── bug-catalog.ts
│   ├── assemble-team.ts
│   └── coordinator.ts
├── config/
│   ├── loader.ts
│   ├── schema.ts                ← zod
│   └── defaults.ts
├── plugins/                     ← opt-in
│   ├── audit-log/
│   │   ├── index.ts
│   │   └── README.md
│   └── cost-tracker/
│       ├── index.ts
│       └── README.md
└── cli/
    ├── index.ts                 ← commander
    ├── format.ts
    └── commands/
        ├── run.ts
        ├── swarm.ts
        ├── team.ts
        ├── learn.ts
        ├── agents.ts
        ├── memory.ts
        ├── config.ts
        ├── repl.ts
        ├── cost.ts
        └── init.ts
```

## 15. End-to-end happy path

Command: `dreamclerk swarm "Solve the intern backend JWT fix as Nexara, with team, in learn mode"`

1. **CLI** parses args, calls `config.load()`.
2. **`loadVoiceProfile("nexara")`** returns Nexara voice.
3. **`assembleTeam("backend", "intern", "nexara", { learnMode: "inject-bugs" })`** returns 6 agents.
4. **`triageTicket("intern-backend-jwt-fix.json", "nexara")`** picks `backend-engineer` + `ai-tech-lead` reviewers.
5. **3-tier router** picks tier 1 (mock) for the first pass. Echoes ticket JSON with persona voice. If the heuristic confidence score (output of `routing/heuristics.ts` on the task string) is below 0.6, escalates to haiku. If haiku returns a `confidence < 0.7` field on the result, escalates to sonnet. Each tier's `confidence` is exposed in the cost report.
6. **Swarm runs hierarchical loop**: PM hands off → designer (minimal, backend) → backend-engineer → tech-lead review → manager wrap.
7. **At engineer→student handoff** in learn-mode, `swarm/handoff.ts` injects a typed bug from the catalog (e.g. `validation-missing-rate-limit`). Backend-engineer output reflects the bug.
8. **Tech-lead review** (haiku by default) uses Nexara's `review-phrases.json` ("nit:", "question:", "blocking:") and writes a learning note pointing to the seeded bug.
9. **Memory** records: agent=`backend-engineer`, voice=nexara, tier=2, cost, success, Jaccard embedding of the ticket.
10. **Cost ceiling** checked on every call. If hit, remaining calls fall to mock.
11. **CLI prints**: submission text, review, learning note, cost (so far), memory delta.

All six tracks execute through the same path. Track-specific differences:
ticket vocabulary, bug categories, review-phrase priorities, which personas
are mandatory vs optional (e.g. `designer` is deprioritized for backend).

## 16. In scope vs out of scope

| In v0.1 | Deferred to v0.2 |
|---|---|
| 15 agents, 6 tracks fully functional | The 5 deferred companies' voice profiles |
| Mock + Anthropic (haiku + sonnet) | OpenAI + Ollama providers (interfaces exist, adapters stubbed) |
| SQLite + Jaccard memory | MiniLM embedder (optional dep already in package.json) |
| Hierarchical topology | Mesh, ring topologies |
| 2 learn-mode injection points | More injection points, configurable per project |
| 3 ADRs | More ADRs as contested decisions emerge |
| 2 plugins (audit-log, cost-tracker) | More plugins |
| Function-first API | MCP server (when `apps/persona-runtime` needs it) |
| 3 voice profiles (nexara, orbit-labs, vaultx) | Real-time voice loading from `content/companies/*` |

## 17. Testing

Vitest, single fork. One test per agent (≥1). One integration test per CLI
command. All 6 tracks (backend, frontend, aiml, data, devops, security)
have at least one end-to-end test that runs in mock mode (no network, no
API key). Anthropic / OpenAI / Ollama tests are skipped if the corresponding
env var is unset.

## 18. Open questions for v0.2

- Should the 5 deferred companies' voice profiles be code-generated from
  the MNC mirror tables, or hand-written?
- Should the tech-lead's `escalate_to: sonnet` flag be per-call or per-agent?
- Should the bug catalog be editable from the CLI, or YAML-only?
- Should the cost-tracker plugin emit a structured audit trail that
  `apps/api` can store, or stay local-only?

## 19. Definition of done for v0.1

- [ ] `npm install && npm run build` succeeds inside `Dreamclerk agent/`
- [ ] `npm test` passes (all 6 tracks green)
- [ ] `npm run typecheck && npm run lint` clean
- [ ] `dreamclerk init` writes a valid `~/.dreamclerk/config.json`
- [ ] `dreamclerk agents list` lists all 15 agents
- [ ] `dreamclerk run "hello"` runs in mock mode and prints a result
- [ ] `dreamclerk swarm "<task>"` assembles a team and runs it
- [ ] `dreamclerk team backend --company=nexara` lists the 6-agent team
- [ ] `dreamclerk learn "..."` injects a bug and the tech-lead catches it
- [ ] `dreamclerk cost` shows live spend, ceiling state, and breakdown by tier
- [ ] `dreamclerk memory search "jwt"` returns past attempts
- [ ] Running with `ANTHROPIC_API_KEY` set works end-to-end on haiku; sonnet requires an opt-in flag
- [ ] No edits to `dreamclerkv2/pnpm-workspace.yaml`, `dreamclerkv2/turbo.json`, `dreamclerkv2/apps/*`, `dreamclerkv2/packages/*`, `dreamclerkv2/content/*`
