# DreamClerk — Master Plan

> **A complete, readable specification of what we are building, why, and how a student experiences it end-to-end.**
>
> Last updated: 2026-06-16
> Status: W1 complete, pivoting launch to Orbit Labs (AI/ML-first)

---

## Table of Contents

1. [What DreamClerk Is](#1-what-dreamclerk-is)
2. [The Market Gap](#2-the-market-gap)
3. [The Pivot: Nexara → Orbit Labs](#3-the-pivot-nexara--orbit-labs)
4. [Product Architecture](#4-product-architecture)
5. [The 5-Gate Standards Map](#5-the-5-gate-standards-map)
6. [The 6 EDTGF Pillars (Content Voice Model)](#6-the-6-edtgf-pillars-content-voice-model)
7. [The AI Persona System](#7-the-ai-persona-system)
8. [The Workspace Submit Bridge](#8-the-workspace-submit-bridge)
9. [The AI/ML Track: Tickets, Work, and Artefacts](#9-the-aiml-track-tickets-work-and-artefacts)
10. [The Certificate](#10-the-certificate)
11. [The Student Experience: A Day in the Life](#11-the-student-experience-a-day-in-the-life)
12. [The 4-Week Curriculum Arc](#12-the-4-week-curriculum-arc)
13. [How This Attaches to a Student's Lifestyle](#13-how-this-attaches-to-a-students-lifestyle)
14. [The 8-Week Build Plan](#14-the-8-week-build-plan)
15. [What Is Explicitly NOT in v0.1](#15-what-is-explicitly-not-in-v01)
16. [v0.2 Backlog](#16-v02-backlog)
17. [Open Decisions](#17-open-decisions)

---

## 1. What DreamClerk Is

**DreamClerk is an online employment simulation platform.** Students sign up, get hired by an AI recruiter, work inside a role-specific workspace, get reviewed by AI personas (Manager, Tech Lead, Interviewer), and earn a verifiable experience certificate.

**The moat is the illusion of being employed, not the breadth of roles.**

A student who finishes DreamClerk does not say "I completed a course." They say **"I was an AI/ML intern at Orbit Labs. I shipped 9 PRs, wrote 3 docs, ran a baseline, audited data for PII, and got promoted to Junior."**

That statement, backed by a verifiable certificate, is the product.

---

## 2. The Market Gap

**The 3:1 demand-to-supply gap in Indian AI/ML hiring:**

| Signal | Number | Source |
|---|---|---|
| AI hiring growth in India (YoY) | ~40% | Instahyre |
| Projected active AI roles by end of 2026 | 3.8 lakh | Instahyre |
| Senior AI engineer supply growth (YoY) | <15% | Instahyre |
| AI-related job demand in India by 2026 | 1 million+ | NASSCOM |
| IT professionals currently AI-skilled | ~16% | NASSCOM |
| Freshers with strong AI portfolios at product companies | ₹8–12 LPA, no pedigree needed | Taggd |
| Portfolio + interview performance closing IIT/NIT gap | Significant at 3–5 year mark | Taggd |

**The gap is not knowledge. The gap is proof.**

A fresher can watch 100 hours of ML tutorials and still not be able to say "I shipped a model card for a production sentiment classifier, audited the training data for PII per EU AI Act Article 10, and established a baseline F1 of 0.62 that any future fine-tuning must beat."

**DreamClerk produces that proof.**

---

## 3. The Pivot: Nexara → Orbit Labs

### Why pivot

The original MVP scope (SPEC.md) had Nexara as the launch company — a SaaS startup mirroring Razorpay/CRED/Freshworks. Nexara's AI/ML track is one of six tracks, with no special depth.

For the AI/ML-first market (the 3:1 gap), this is wrong. The launch company should be **AI-native**, with AI/ML as the headline track, the most tickets, and the most persona attention.

**Orbit Labs is an AI-first research-lab-flavored startup** that mirrors Sarvam AI, Krutrim, Ai4Bharat, Google Research India, and Microsoft Research India.

### The swap is a content-only drop-in

Per SPEC.md §2, adding companies is a content-only drop-in — **zero code changes** to persona-runtime, API, or web shell. The path is mechanical:

1. **Build `content/companies/orbit-labs/`** mirroring the Nexara file structure (9 files)
2. **Run the 5-gate validator** on `orbit-labs` until exit 0
3. **Change the default company constant** in `apps/api/src/routes/auth.ts` (or `seed.ts`) from `'nexara'` to `'orbit-labs'`
4. **Update the landing page copy** at `apps/web/src/pages/LandingPage.tsx`

**Total engineering effort: ~1 week.** The architecture was designed for this.

### What changes vs. what stays

| Dimension | Nexara (SaaS) | Orbit Labs (AI/ML-first) |
|---|---|---|
| Headline track | Backend | **AI/ML** |
| Mirrored MNCs | Razorpay, CRED, Freshworks | Sarvam, Krutrim, Ai4Bharat, Google Research |
| Voice signals | `ship it`, `LGTM`, `release window` | `baseline`, `ablation`, `reproducibility`, `model card`, `data card`, `eval suite` |
| Performance metrics | On-time delivery, first-pass approval | F1 macro, baseline delta, training cost, reproducibility score |
| Sprint ceremonies | Planning, standup, review, retro | Experiment planning, training-monitor, eval review, paper-reading |
| Wiki topics | API design, deployment, on-call | How-we-train, data-governance, eval-protocol, model-cards, compute-budgets |
| Ticket anatomy | Bug fix, feature | **+ eval experiment, data audit, postmortem** |
| Review phrases | `nit:`, `blocking:`, `LGTM` | `nit: missing baseline`, `blocking: no model card`, `LGTM after MLflow run` |
| **What stays the same** | — | 6 tracks, 2 levels (Intern → Junior), 3 personas, iframe + postMessage bridge, certificate, 5-gate validator |

### What is deferred from the brief to v0.2

The brief asked for three things beyond the content swap. All three are deferred:

| Brief claim | v0.2 status | Why deferred |
|---|---|---|
| Real Jupyter notebooks with trained models | Defer to v0.2 | v0.1 uses Monaco + Pyodide (already built, 4 problems, 20 tests). JupyterLite iframe is a W+1 effort. |
| MLflow experiment tracking "in the workspace" | Defer to v0.2 | Not in SPEC.md or v0.2 backlog. The brief's "already planned" claim is incorrect. v0.2 will add a `runs.json` log + dashboard as a defensible stand-in. |
| Partner with Sarvam/Krutrim to recognize certificate | External dep, gate on signed LOI | No engineering cost, but should be gated on a written commitment before committing schedule. |

---

## 4. Product Architecture

### Monorepo layout

```
dreamclerkv2/
├── SPEC.md                          ← master spec, single source of truth
├── PLAN.md                          ← this file — readable plan
├── docker-compose.yml               ← Postgres, Redis, Keycloak, MinIO, n8n
├── pnpm-workspace.yaml              ← packages/* and apps/*
├── turbo.json
├── apps/
│   ├── api/                         ← Fastify + TS, /health + auth + companies + personas
│   ├── web/                         ← Vite + React + Tailwind + shadcn/ui dashboard
│   ├── workspace-editor/            ← Monaco + iframe + postMessage
│   ├── persona-runtime/             ← Fastify + LLM, isolated persona service (W3)
│   └── verify/                      ← public certificate verification page
├── packages/
│   ├── db/prisma/schema.prisma      ← 25 models incl. MncMirror, CompanyStandard
│   ├── shared/                      ← zod schemas, enums, types
│   ├── prompts/                     ← cross-cutting prompt fragments
│   ├── content-loader/              ← Reads content/*.json into typed runtime
│   ├── persona-runtime/             ← (W3) voice-anchored chat, temperature discipline
│   └── content-validate/            ← 5-gate Standards Map validator
├── content/companies/
│   ├── nexara/                      ← W1 content set, all 5 gates passing
│   └── orbit-labs/                  ← (planned) AI/ML-first content set
└── infra/                           ← scripts/, keycloak/, prisma/
```

### Three surfaces, one student

The student only ever interacts with the dashboard. The work happens across three technical surfaces:

1. **`apps/web`** (Vite + React + Tailwind + shadcn/ui) — the dashboard at `localhost:5173`. Shows company branding, sprint board, persona chat, XP, promotion progress, certificate.

2. **`apps/workspace-editor`** (Monaco + iframe) — the actual code editor, loaded *inside* the dashboard as an iframe. Isolated JavaScript context. Speaks `postMessage` to the parent.

3. **`apps/api`** (Fastify + TypeScript) — the backend at `localhost:3010`. Receives submissions, runs tests (Judge0 for code, browser-side Pyodide for Python), calls AI personas, writes to Postgres, returns reviews.

### The 5 deployable surfaces (SPEC.md §3)

- `apps/api` — Fastify + TypeScript, main backend, owns Postgres
- `apps/persona-runtime` — Fastify + LLM, isolated persona service
- `apps/web` — React + Vite + Tailwind + shadcn/ui, student-facing shell
- `apps/workspace-editor` — React + Monaco, loaded in iframe from web
- `apps/verify` — public certificate verification page

### Shared packages

- `packages/db` — Prisma schema + client
- `packages/shared` — zod schemas, enums, types
- `packages/prompts` — cross-cutting prompt fragments

**Content lives in `content/` (markdown + JSON) and is seeded into Postgres on first run. Editing content is editing files, not migrations.**

---

## 5. The 5-Gate Standards Map

The validator at `packages/content-validate/src/validate.ts` enforces 5 gates on every company content set. **No company ships without passing all 5.**

### The 5 gates

1. **Gate 1 — Files exist:** `company.json` + `mnc-mirrors.json` present
2. **Gate 2 — Voice standard:** Required voice signals present. For Nexara: `ship it`, `sort it before merge`, `release window`, `blameless`, `async`, `on-call`. For Orbit Labs (proposed): `baseline`, `ablation`, `reproducibility`, `model card`, `data card`, `eval suite`, `MLflow run`
3. **Gate 3 — Review phrases:** `review-phrases.json` has ≥15 phrases covering: `nit`, `question`, `blocking`, `approval`, `sign_off`
4. **Gate 4 — Personas + tickets:** ≥3 personas (manager + tech_lead + interviewer) + ≥1 ticket per (track, shipped level)
5. **Gate 5 — Ceremonies + metrics + wiki:** ≥4 sprint ceremonies + ≥5 performance metrics + ≥4 wiki pages

### Running the validator

```bash
cd packages/content-validate && npx tsx src/validate.ts orbit-labs
```

**Exit 0 = pass, 1 = fail.** Failures are reported with the exact gap. The validator caught a real gap on the first Nexara run (missing `blameless` and `on-call` voice signals) — that's the system working.

### Why this matters

The Standards Map is what makes content **enforceable rather than aspirational**. Every Orbit Labs prompt, task, and review must trace back to rows in the `MncMirror`, `CompanyStandard`, `ReviewPhrase`, `TicketTemplate`, `PerformanceMetric`, and `SprintCeremony` tables. The validator enforces this on every content change.

---

## 6. The 6 EDTGF Pillars (Content Voice Model)

The Content Voice Model is what makes a mock company feel like a real employer. It is built on 6 EDTGF (Enterprise Digital Twin Governance Framework) pillars — these are the parent-code families for all content.

### The 6 pillars

| # | Pillar | What it covers | Orbit Labs signals |
|---|---|---|---|
| 1 | **Data governance** | Data ownership, interoperability, cross-border flow, localisation, sovereignty-by-design | Data cards, dataset versioning, PII audits, EU AI Act Article 10 docs |
| 2 | **Organisational structure** | CoE models, governance committees, transformation ownership, executive sponsor roles | Experiment planning committees, model review boards, training-monitor rituals |
| 3 | **Agentic AI authority** | Autonomous decision support, human-in-loop, escalation rules, decision accountability | Confidence thresholds, sanity-check assertions, human-in-loop for low-confidence predictions |
| 4 | **Value and ROI** | Productivity gains, standardisation value, learning transfer, cross-site optimisation | Baseline-vs-treatment deltas, F1 improvements, cost-per-eval, reproducibility scores |
| 5 | **Regulatory compliance** | EU AI Act, GDPR, DPDPA, PIPL, ITAR, cross-border architecture, compliance-by-design | PII audits, data cards, model cards, risk classification per EU AI Act |
| 6 | **Workforce change** | Workforce adoption, reskilling, change management, union/works council, AI-augmented roles | Intern → Junior promotion arc, sprint retros, persona-led review feedback |

**Every ticket, every review phrase, every wiki page, every performance metric maps back to one or more of these 6 pillars.** This is the structural integrity of the content.

---

## 7. The AI Persona System

### Three personas, three voices

| Persona | Role | What they say | When they appear |
|---|---|---|---|
| **Anika** (Recruiter) | Hires the student | Runs a real interview, asks system-design + past-project questions | Day 0, hiring |
| **Priya** (Manager) | Sets the work, runs ceremonies | *"Ship the eval before the model. Release window closes Friday."* | Standups, retros, sprint planning |
| **Rahul** (Tech Lead) | Reviews PRs | `nit: missing baseline comparison`, `blocking: no model card`, `LGTM after MLflow run is logged` | Every submission, every PR |

### PersonaRuntime architecture

A separate Fastify process with three endpoints:

```
POST /persona/:kind/:persona_id/message
POST /persona/:kind/:persona_id/review
POST /persona/interview/:persona_id/turn
```

Each persona instance has:
- `voicePreset` — references a `CompanyStandard` voice row
- `reviewPhrasesRef` — references the company's review phrase library
- `systemPrompt` — versioned markdown file in `content/personas/<company>/`
- `llmConfig` — vendor, model, temperature, max tokens
- `memoryWindow` — number of recent messages kept in context

### Prompt assembly (per call)

```
[Base safety prefix — refuses to break character into "I'm an AI"]
[Voice preset — register, vocabulary, sign-off style]
[Review phrase library — phrases the persona may reach for]
[Persona instance overrides — name, display traits]
[Per-thread context — sprint, last submissions, last review scores]
[Conversation history window]
[User's current message]
```

### LLM vendor abstraction

`apps/persona-runtime/src/llm/` exposes one interface, multiple vendors (Anthropic, OpenAI, local Ollama). Default: **Anthropic Claude Sonnet 4.6 for Manager/Tech Lead, Haiku 4.5 for routine messages.** Vendor swapped via env var.

### Memory model

- Per (userId, personaId) session with sliding window
- Context injection on every call: company wiki excerpt, current sprint, last 3 submissions, last review scores
- "Persistent facts" write-back to DB is v0.2

### Cost & rate controls

- Per-user daily token cap
- Per-sprint message budget enforced at API gateway
- All calls logged with token counts → `TokenUsage` table
- Admin endpoint to view per-persona costs

### Temperature discipline

- Manager/Tech Lead reviews: temperature 0.2-0.4 (consistency over creativity)
- Recruiter interviews: temperature 0.5-0.7 (some variation is good)
- Routine messages: temperature 0.3

---

## 8. The Workspace Submit Bridge

**The iframe + postMessage bridge is the single most important UX contract in the product.** Every workspace (Monaco today, JupyterLite/Penpot/HedgeDoc tomorrow) speaks the same contract.

### The flow

```
[Web shell]  ──── opens iframe ────▶  [/workspace/editor?token=...]
[Student]    ──── writes code ─────▶
[Student]    ──── clicks Submit ────▶  postMessage: { type: 'submit', payload: { files, notes } }
[Web shell]  ◀── catches message ───  parent window
                POST /submissions
[API]        ──── runs judge0 ──────▶
                creates Submission row
                calls PersonaRuntime /review (Tech Lead)
                writes AIReview + XPLedger
[Web shell]  ◀── returns review ────  toast + task-board update
```

### Why iframe + postMessage (not in-app Monaco)

- **Workspace isolation** — student can't break parent app
- **Future-proof** — Penpot/HedgeDoc/JupyterLite will use the same contract
- **Auth** — short-lived signed token in URL, not parent cookies
- **Failure isolation** — workspace crash doesn't take down dashboard

### The 4 message types

| Type | Direction | Payload | Purpose |
|---|---|---|---|
| `submit` | workspace → shell | `{ ticketId, files, notes }` | Send work for review |
| `review` | shell → workspace | `{ prId, reviewMarkdown, blocking }` | Display Rahul's review |
| `file-change` | workspace → shell | `{ file, content }` | Auto-save (debounced) |
| `test-result` | workspace → shell | `{ passed, failed, output }` | Local quick-check results |

---

## 9. The AI/ML Track: Tickets, Work, and Artefacts

### The 5 categories of work that make a student hire-eligible

| # | Category | What it teaches | Example ticket |
|---|---|---|---|
| 1 | **Production bug fixes** | Reading code, minimal fix, regression test, PR description | Tokenizer drops Devanagari below 0x0900 |
| 2 | **Feature work with AC** | Scoping, edge cases, asking clarifying questions | Add F1 metric to eval pipeline |
| 3 | **Eval / experimentation** | Baseline → hypothesis → experiment → result → decision | Establish sentiment baseline |
| 4 | **Reproducibility / data quality** | Data cards, PII audit, EU AI Act compliance | Audit training data for PII |
| 5 | **Incident / postmortem** | Production failure patterns, blameless postmortems | Eval pipeline silently produced wrong F1 for 6 days |

### The 9 tickets + 1 capstone (full curriculum)

#### Sprint 1: Learn the loop (3 tickets, ~10 days)

**Ticket #1 — Intern level, "Read the dataset"**
> **Type:** Data + Doc | **Priority:** P3 (training)
> **Acceptance:** Count rows, count per class, spot 3 data quality issues, write `data-cards/sentiment-v1.md` using template, 2 examples per class
> **What you'll learn:** Reading datasets, data cards, data quality
> **Reviewer notes:** Rahul will give `nit:` and `question:` only. No `blocking:` expected.

**Ticket #2 — Intern level, "Establish the baseline"**
> **Type:** Research → Eval | **Priority:** P1
> **Context:** Before we fine-tune, we need a baseline F1.
> **Acceptance:** Pick baseline (frozen XLM-R + logistic regression), document choice, run on dev split, report F1 (macro) and accuracy, 5-line summary
> **What you'll learn:** Baseline-first thinking, eval protocol, experiment logging
> **Reviewer notes:** *"LGTM after you log the run. Sort the F1 vs accuracy trade-off note."*

**Ticket #3 — Intern level, "PII audit"**
> **Type:** Compliance + Data | **Priority:** P0
> **Context:** EU AI Act Article 10 requires data governance docs.
> **Acceptance:** PII scan with presidio, categorize (emails, phones, Aadhaar-like, names), update data card, flag P0 in PR
> **What you'll learn:** Compliance work, EU AI Act awareness, data governance
> **Reviewer notes:** *"blocking: PII findings need a mitigation plan, not just a count."*

#### Sprint 2: Ship features (3 tickets, ~10 days)

**Ticket #4 — Junior level, "Add F1 to the eval pipeline"**
> **Type:** Feature | **Priority:** P2
> **Spec:** `compute_f1(y_true, y_pred, average='macro')`, wire into runner, ≥5 unit tests, update `wiki/eval-protocol.md`, log to run log
> **What you'll learn:** Spec reading, metrics implementation, doc discipline

**Ticket #5 — Junior level, "Tokenizer bug fix"**
> **Type:** Bug | **Priority:** P1
> **Acceptance:** Add failing test (5 Devanagari examples), fix regex, all existing tests pass, PR description with root cause + fix + before/after
> **What you'll learn:** Reading existing code, regression tests, PR hygiene

**Ticket #6 — Junior level, "Add a model card"**
> **Type:** Doc | **Priority:** P2
> **Spec:** Use `templates/model-card.md`, sections (intended use, training data, eval results, limitations, ethical considerations), reference data card + baseline, include 1 failure mode example
> **What you'll learn:** Model cards, responsible AI documentation, cross-referencing artefacts

#### Sprint 3: Production thinking (3 tickets, ~10 days)

**Ticket #7 — Junior level, "Fix inverted-label bug + postmortem"**
> **Type:** Incident | **Priority:** P0
> **Context:** Last week's nightly eval reported F1=0.94. True F1=0.71. Class label mapping was inverted.
> **Acceptance:** Sanity-check assertion in runner, test catching the bug, re-run 6 days of evals, write postmortem
> **What you'll learn:** Production failure patterns, blameless postmortems, assertion-driven code

**Ticket #8 — Junior level, "Confidence threshold in inference API"**
> **Type:** Feature | **Priority:** P2
> **Spec:** Add `confidence_threshold` param to `POST /predict`, return 422 if `max_prob < threshold`, default from config, 3 tests, update API docs
> **What you'll learn:** API design, config management, edge cases

**Ticket #9 — Junior level, "Stopword ablation experiment"**
> **Type:** Research → Eval
> **Context:** Hypothesis: stopword removal is hurting our Hindi model.
> **Acceptance:** Document hypothesis, run baseline + treatment on same dev split, report F1 delta + accuracy delta + 5-line interpretation, decision rule (if delta < 0.005, recommend "no change")
> **What you'll learn:** Ablation methodology, hypothesis-driven work, decision discipline

#### Capstone (5 days, the badge of honor)

**Ticket #10 — Junior → Mid capstone, "Build, buy, or skip?"**
> **Type:** Decision + Recommendation
> **Brief from the Head of Product:** "We're considering building a sentiment classifier for Hindi product reviews. Before we commit engineering time, I need a 1-page recommendation: should we build it, buy it, or skip it? Use the eval protocol. You have 5 days. I'll review the recommendation, not the code."
> **What the student must figure out:** What's the eval protocol? What baselines to run? What does the data look like? How to present? What risks to flag? (All answers are in tickets 1-9.)
> **What this proves:** Synthesis, decision-making, ambiguity, ownership

### The non-negotiable: every ticket produces a reviewable artefact

| Artefact | Example | Counts toward eligibility |
|---|---|---|
| PR with description | "Fixes #142 — tokenizer drops Devanagari" | ✅ |
| Test that fails before, passes after | `test_tokenizer_handles_devanagari` | ✅ |
| Doc updated | `data-card.md`, `eval-protocol.md`, `runbook.md` | ✅ |
| Eval result logged | `eval_f1_macro: 0.71` in run log | ✅ |
| Postmortem | `postmortems/2026-06-eval-inversion.md` | ✅ |
| Just code, no description/test/doc | ❌ Blocking review, ticket sent back | ❌ |

### The eligibility test (3 questions, all 3 must be yes)

1. **Did the student write a PR description?** (Communication)
2. **Did the student write or update a test?** (Engineering hygiene)
3. **Did the student update the relevant doc or log the relevant metric?** (Production thinking)

---

## 10. The Certificate

### What it is

A **PDF with a QR code** pointing to a public verify URL. The verify URL is the product — the PDF is just the printable artifact.

- **Hash:** SHA-256 of canonical JSON of `{user, role, company, level, dates, metrics, capstoneId, scores}`
- **QR payload:** verify URL with the certificate ID
- **Verify page** (`apps/verify`): shows the cert, work history, AI review scores, sprint velocity, on-time delivery rate, capstone summary

### Tier thresholds (v0.1)

- **Pass** = completed all required artefacts
- **Merit** = on-time delivery > 80%
- **Distinction** = top 10% of cohort (requires ≥30 users in cohort; v0.1 caps at Pass/Merit)

### Defer to v0.2

- Polygon anchoring
- Recruiter dashboard
- LinkedIn integration

### What the hiring manager sees (verify page)

| Artefact | What it proves |
|---|---|
| 9 merged PRs with `nit:` / `blocking:` reviews | The student can take feedback and ship work |
| 3 data cards / model cards | The student thinks about data, not just code |
| 1 baseline eval with F1 score | The student understands the eval-first ML loop |
| 1 PII audit | The student can do compliance work, not just fun work |
| 1 postmortem | The student has seen a production failure and learned from it |
| 1 capstone 1-pager | The student can synthesize and make a recommendation |
| Promotion interview passed | The student can talk about their work coherently |
| On-time delivery rate | The student ships on schedule |
| Code review score (average) | The student writes reviewable code |

**That's the experience. Not "I watched 40 hours of videos." It's artefacts with quality signals attached.**

---

## 11. The Student Experience: A Day in the Life

### Day 1 — Joining (30 min, no code)

**9:47 AM** — Welcome email. *"Your manager is Priya. Setup your profile, then check in at standup at 10."*

**10:02 AM** — Priya DMs: *"Welcome to Orbit Labs. Read `wiki/how-we-train.md` and `wiki/eval-protocol.md` before standup at 10:30."*

**The wiki pages aren't textbook chapters. They're internal docs:**
> *"We don't train models on day one. We establish baselines first. We don't ship models without evals. We don't ship evals without data cards. This page is the order of operations."*

**10:31 AM** — Standup with Priya: *"What did you read? What surprised you? What questions do you have?"*

**The student asks:** "What counts as a baseline? Is TextBlob a real baseline or do I need to fine-tune something small?"

**Priya answers:** "For Hindi, you'd use a frozen multilingual model with no fine-tuning — just embeddings + a logistic regression head. We pick the cheapest thing that could work."

**Day 1 output:** 0 tickets, but the student is "hired." They have a mental model of the work.

### Day 2 — First ticket (data card, 2-3 hours)

The student opens Ticket #1, reads the data file, writes a quick Python script to count classes, finds 44 empty labels and 1,268 duplicates, fills in the data card template, submits.

**Rahul's review arrives in 8 minutes:**
- `nit:` Missing percentages in the class distribution table
- `question:` What's the threshold for "high" duplicates?
- `blocking:` Missing the "license and source" section header

**The student pushes back on the question:** "P0 for cross-split leakage, P1 for intra-split. Want me to add that rule?"

**Rahul:** "Yes, add it. Ship the fix."

**Outcome:** First PR merged. Student has a real artefact, a real review thread, and a real sense of "I shipped something at a fake company that feels real."

### Day 5 — Second ticket (baseline, 4-6 hours)

Ticket #2: Establish the sentiment baseline. Student picks frozen XLM-R + logistic regression, runs it, gets F1=0.62, writes a 5-line summary: *"Baseline F1 = 0.62. To justify fine-tuning, we'd need to beat this by >0.02."*

**Rahul challenges the choice of macro F1 vs weighted F1.** Student pushes back: *"Macro F1 because we care about neutral being predicted correctly, not just drowned out by positive/negative. If we used weighted F1, we could ship a model that never predicts neutral and still score 0.85."*

**Rahul:** "Fair. Document the choice. LGTM."

**The student just had a real technical disagreement with a tech lead, defended their choice with a real reason, and won.** That's engineering culture.

### Day 12 — End of Sprint 1 retro

**Priya:** "Three tickets done. What was the hardest? What did you learn? What do you want next sprint?"

**Student:** "Hardest: PII audit. I didn't know what Aadhaar patterns looked like, had to research. Now I do. Also learned: F1 macro vs accuracy, and the eval-first principle."

**Priya:** "Sprint 2 has 3 tickets: add F1 to the eval pipeline, fix a tokenizer bug, write a model card. The arc is: data → baseline → model → doc. By end of Sprint 2 you'll have built a complete picture of one model."

### Day 33 — Capstone (5 days, the synthesis)

**The Head of Product sends a brief:** "We're considering building a sentiment classifier for Hindi product reviews. Before we commit engineering time, I need a 1-page recommendation: should we build it, buy it, or skip it? Use the eval protocol. You have 5 days."

**The student realizes:** *Oh, the 4 weeks of tickets weren't busywork, they were giving me the toolkit for this exact decision.* The data card gave data sense, the baseline gave eval sense, the PII audit gave risk sense, the tokenizer bug gave code sense, the model card gave doc sense. **By capstone, they have the toolkit.**

### Day 34 — Promotion interview

1 round, technical. Priya and Rahul ask: *"Tell me about your F1 metric work. What was hard? What did you learn? What would you do differently?"*

Student talks about their actual work, not memorized answers. Pass.

### Day 35 — Certificate

PDF with QR, SHA-256 hash, public verify URL showing all 9 PRs, 3 docs, F1 scores, PII audit, postmortem, capstone 1-pager. **That's the experience. That's the proof.**

---

## 12. The 4-Week Curriculum Arc

| Week | Theme | Tickets | What the student gains |
|---|---|---|---|
| 1 | Onboarding | Day 1 story, wiki reading, standup | Mental model, vocabulary, "hired" status |
| 2 | Data sense | Ticket #1 (data card) | First PR, review feedback, doc discipline |
| 3 | Eval sense | Ticket #2 (baseline) | F1 macro, experiment logging, hypothesis framing |
| 4 | Compliance sense | Ticket #3 (PII audit) | EU AI Act, data governance, real engineering work |
| 5-6 | Sprint 2 | Tickets #4, #5, #6 (feature, bug, model card) | Spec reading, regression tests, responsible AI docs |
| 7-8 | Sprint 3 | Tickets #7, #8, #9 (incident, API, ablation) | Production thinking, postmortems, decision discipline |
| 9 | Capstone | Ticket #10 (build/buy/skip 1-pager) | Synthesis, ownership, real recommendation |
| 10 | Promotion + certificate | Interview, verify page | Verifiable proof, portfolio, resume bullets |

**Total: ~5 weeks. Intern → Junior. Real work, real artefacts, real certificate.**

---

## 13. How This Attaches to a Student's Lifestyle

### The reality of a fresher's life

| Time block | What's happening |
|---|---|
| 6-9 AM | College (if enrolled) or sleep |
| 9 AM - 5 PM | College classes OR jobless + anxious OR low-paying internship |
| 5-8 PM | Family, commute, life admin |
| **8-11 PM** | **The only block that's theirs. ~3 hours/day, 5-6 days/week.** |
| 11 PM - 12 AM | Sleep |

**DreamClerk has to win that 3-hour block.** The 4 mechanisms:

### Mechanism 1: The "1 ticket per evening" rule

- Day 1: 30-45 min (read 2 wiki pages + standup chat)
- Tickets #1-#3: 2-3 hours each (data card, baseline, PII audit)
- Tickets #4-#9: 3-5 hours each
- Capstone: 5 evenings (1 hour each) or 2 focused evenings
- Sprint retro: 15 min

**Open dashboard at 8 PM, pick the next ticket, do the work, submit by 9:30 PM, get review by 10 PM, plan tomorrow in 5 min, close laptop at 11 PM.**

No "study for 4 hours." No "complete this module." Just: **tonight's ticket.**

### Mechanism 2: "Tomorrow's work is already planned"

After every retro, Priya tells the student: *"Tomorrow's ticket is X. Read Y wiki page first."* The decision is made. The student never has to ask "what do I do tonight?"

**Decision fatigue is the enemy of consistency.** A student who has to choose will choose YouTube. A student who has a ticket pinned will do the ticket.

### Mechanism 3: "AI manager texts you" hook

Every morning at 9 AM: *"Priya: Standup at 10. What's your plan?"* The student has to reply. Even a 2-line reply.

**A student with a manager is not a student. They're an employee.** And employees don't quit after 3 days. They show up because someone is expecting them.

**Coursera completion rates: <15%. With daily check-ins: 60-70%.** That's the attachment.

### Mechanism 4: "Your work is on a real board" visibility

Kanban board: Todo / In Progress / In Review / Done. The student sees their progress every time they open the dashboard.

**The dopamine hit of moving a card from "In Review" to "Done" is the same as a real engineer.** When they see 4 cards in Done after 2 weeks, they think: *"I'm an engineer who has shipped 4 things."* That identity shift is more powerful than any certificate.

### The 5 psychological hooks (why they don't quit)

1. **Identity shift** — "I'm an intern at Orbit Labs," not "I'm learning AI/ML"
2. **Sunk cost (in a good way)** — 3 merged PRs after 2 weeks; quitting throws away being an engineer
3. **Progress visibility** — 9 PRs, 3 docs, 1 capstone; the end is tangible
4. **Scheduled interview** — Day 34 promotion interview shapes daily behavior
5. **Shareable work** — every PR has a URL, every data card is a markdown file, every postmortem is interview material

### The weekly rhythm (concrete schedule)

| Day | Morning (15 min) | Evening (2-3 hrs) | End of day (10 min) |
|---|---|---|---|
| Monday | Priya standup | Ticket #4: add F1 metric | Submit, get review |
| Tuesday | Read wiki/eval-protocol.md | Continue ticket #4 | Reply to Rahul's nits |
| Wednesday | Priya check-in | Ticket #5: tokenizer bug | Submit |
| Thursday | Rahul review of #5 | Fix the blocking comment | Re-submit, sign-off |
| Friday | Sprint retro with Priya | Ticket #6: model card | Submit, sprint ends |
| Saturday | Free or catch-up | Optional prep | — |
| Sunday | Priya: "Sprint 2 starts Monday" | Free | — |

**Total: ~15 hours/week.** Fits the 3-hour evening block, 5 days/week. The most a serious student can sustain while applying to jobs, attending college, and living.

### What DreamClerk replaces

| What the student does today | What DreamClerk replaces it with |
|---|---|
| Watching "Complete ML Roadmap" YouTube (passive, no artefact) | Doing 1 ticket (active, produces a PR) |
| Doing Kaggle competitions alone (no feedback) | Doing a ticket + getting Rahul's review (real feedback) |
| Building random projects for portfolio (no structure) | Building the 9 tickets + capstone (structured, reviewable) |
| Applying to 50 jobs/day with no response | Applying with a real portfolio + verifiable certificate |
| Posting "Looking for opportunities" on LinkedIn | Posting "Just shipped my first ML baseline at Orbit Labs (sim)" |
| Reading ML papers alone (no application) | Reading wiki pages referenced in real tickets |

**DreamClerk doesn't add to the student's life. It replaces the unproductive parts with structured work that produces real artefacts.**

---

## 14. The 8-Week Build Plan

### W1 — Foundation (DONE, validated)

- SPEC.md, docker-compose, monorepo
- Prisma schema (25 models)
- Fastify API skeleton + /health
- React + Vite + Tailwind + shadcn shell
- 5-gate Standards Map validator
- Nexara content: 1 company, 3 personas, 8 tickets, 5 ceremonies, 6 metrics, 6 wiki pages
- **Proof:** `pnpm content:validate` returns 0 for nexara

### W2 — Auth + profile + browse (NEXT)

- Keycloak OIDC integration
- `/api/auth/login`, `/api/auth/callback`, `/api/auth/logout`
- `/api/me`, `/api/me/skills`, `/api/me/track-preferences`
- Web app: registration → profile → browse companies
- **Proof:** `pnpm test:e2e:auth` passes for register → profile → browse

### W3 — PersonaRuntime + Recruiter

- `packages/persona-runtime`: voice-anchored chat, temperature discipline, Standards Map lookup
- Recruiter (Anika) runs the interview
- Day 1 onboarding: Priya + Rahul welcome
- **Proof:** 10 simulated recruiter interviews score 70+ in Nexara voice

### W4 — Workspace editor + first submission

- `apps/workspace-editor`: Monaco + iframe + postMessage
- Judge0 for Node + Python
- GitHub-style PR review with `nit:` / `question:` / `blocking:`
- Rahul reviews using nexara review phrases
- **Proof:** Intern completes JWT fix ticket end-to-end with AI review

### W5 — Sprints + ceremonies + promotion

- Sprint lifecycle (Planning → Mid-Sprint → Review → Retro)
- 5 tickets per sprint
- Promotion gate: 3 sprints + interview + capstone
- **Proof:** Intern → Junior promotion fires, certificate generated

### W6 — Capstone + certificate + verify

- Capstone brief per (track, level)
- Puppeteer PDF + SHA-256 + QR
- `/verify/:certId` public page
- **Proof:** Verifiable PDF certificate with work behind it

### W7 — Content depth + Orbit Labs drop-in

- 4 more wiki pages for Nexara (or deprioritize)
- **Orbit Labs content set**: company.json, mnc-mirrors.json, standards.json, review-phrases.json, performance-metrics.json, sprint-ceremonies.json, ticket-templates (9 AI/ML tickets + capstone), tracks.json, wiki (≥4 pages)
- **Proof:** Standards Map passes for **both Nexara AND Orbit Labs**

### W8 — Dogfood + soft launch

- 3 internal dogfoods + 5-10 external testers
- Runbook, on-call rotation, retro
- Launch marketing page with NASSCOM/Instahyre/Taggd data
- **Proof:** runbook.md + retrospective.md + 5 testimonials

### Non-negotiables across all weeks

1. **Standards Map stays satisfied** — run validator on every content change
2. **Voice drift is caught early** — read 10 AI messages per week, score against voice standard. Fix the system prompt, not the LLM call.
3. **The certificate is the brand** — W6 is not optional. End-to-end verify must work.

---

## 15. What Is Explicitly NOT in v0.1

| Deferred | Why |
|---|---|
| Mobile app | v0.1 is web-only |
| Payments / subscriptions | v0.1 is free / invite-only |
| LinkedIn integration | v0.1 ships PDF + QR + verify URL only |
| Recruiter dashboard | v0.1 ships public verify page only |
| Blockchain anchoring (Polygon) | SHA-256 + verify URL is enough for v0.1 |
| Crisis Mode | Explicit deferral from SPEC.md |
| Cross-Company Sprints | Explicit deferral from SPEC.md |
| More than 1 company at launch (Orbit Labs is the second, post-launch) | MVP ships Orbit Labs as primary, Nexara as add-on |
| More than 2 seniority levels | Intern + Junior only |
| More than 3 personas | Manager + Tech Lead + Interviewer only |
| Multi-language UI | English-only |
| Email sending | In-app inbox only |
| Admin dashboard | `psql` + Prisma Studio |
| Analytics | None in v0.1 |
| Real Jupyter notebooks | v0.1 uses Monaco + Pyodide; JupyterLite is v0.2 |
| MLflow experiment tracking | v0.2 (the brief's "already planned" claim was incorrect) |
| External partner certificate recognition | Gated on signed LOI from Sarvam/Krutrim |

---

## 16. v0.2 Backlog

Items the v0.1 audit flagged as deferred but doable. Sized S/M/L with reason for deferral.

| # | Item | Size | Why deferred | Owner hint |
|---|---|---|---|---|
| 10.5.1 | **VaultX content drop-in** (1 of 7 future companies) | M | Needed W7 | `content/companies/vaultx/` + run `pnpm content:validate vaultx` |
| 10.5.2 | ~~Junior-level tickets for aiml / data / devops / security~~ ✅ | — | — | `content/companies/nexara/ticket-templates/junior-*.json` |
| 10.5.3 | ~~Auth-aware `/` route~~ ✅ | — | — | `apps/web/src/App.tsx` |
| 10.5.4 | **Onboarding tour for new users** (3-step guided walkthrough) | M | W2 deliverable; deferred to v0.2 | `apps/web/src/pages/OnboardPage.tsx` |
| 10.5.5 | **Crisis Mode v0.1** (1 scenario per track, 15-min timer) | L | Explicit v0.1 deferral | `apps/api/src/routes/crisis/` |
| 10.5.6 | **Recruiter dashboard** (read-only search of public profiles) | L | v0.1 ships public verify only | `apps/web + apps/api` |
| 10.5.7 | **Blockchain anchor** (Polygon testnet) for cert hash | M | SHA-256 + verify URL is enough for v0.1 | `infra/scripts/anchor-cert.ts` |
| 10.5.8 | **i18n** (en + hi) | M | English-only for v0.1 launch | `apps/web + shared/i18n` |
| 10.5.9 | **Admin dashboard** (Prisma Studio + custom /admin/users) | S | v0.1 uses `psql` only | `apps/web/src/admin/` |
| 10.5.10 | ~~CI fix-up~~ ✅ | — | — | `.github/workflows/ci.yml` |
| **10.5.11** | **JupyterLite workspace** for AI/ML track | L | v0.1 uses Monaco + Pyodide; real notebooks unlock the "impossible to fake" claim | `apps/workspace-editor/jupyter/` |
| **10.5.12** | **MLflow / runs.json + dashboard** | L | Gated on partner LOI; defensible stand-in is `runs.json` + a static dashboard | `apps/web/src/dashboards/runs/` |
| **10.5.13** | **External partner certificate recognition** (Sarvam/Krutrim) | External | Gated on signed LOI | `apps/verify/src/partner-badges/` |
| **10.5.14** | **Jupyter notebook renderer on verify page** | M | Required for "show the actual notebook" in the cert | `apps/verify/src/notebook-viewer/` |

### Done in v0.1 (Phase 1 + 2 of 10/10 plan, 2026-06-16)

- ✅ Port unification to 3010 (Phase 1.2)
- ✅ Tracks expanded from 2 → 6 (Phase 1.3)
- ✅ `.gitignore` + secrets hygiene (Phase 1.4)
- ✅ CI YAML shipped with `pnpm content:validate` + typecheck + build (Phase 1.5)
- ✅ Workspace-editor origin is env-driven (Phase 1.6)
- ✅ QR code rendered on the public verify page (Phase 2.5)
- ✅ Marketing landing page at `/` (Phase 2.6)
- ✅ Day 2 Frontend track (4 React problems + JSDOM runner + /fe/app)
- ✅ Day 3 AI/ML track (4 Python problems + Pyodide runner + /ai/app)
- ✅ Day 4 PDF certificates (PDFKit + qrcode, 4-day MVP done)

---

## 17. Open Decisions to Lock

| # | Decision | Default | Lock by |
|---|---|---|---|
| 1 | LLM vendor | Anthropic (Sonnet 4.6 for Manager/Tech Lead, Haiku 4.5 for routine) | Before W3 |
| 2 | Hosting for soft launch | Local Docker only for MVP | v0.2 picks a host |
| 3 | Auth provider | Keycloak (per spec) | Before W2 |
| 4 | Token budget per user per sprint | Default 50k input + 20k output | Re-evaluate after W5 dogfood |
| 5 | Certificate tier thresholds in v0.1 | Pass = completed all, Merit = on-time > 80%, Distinction deferred | Locked |
| 6 | **Launch company** | **Orbit Labs (AI/ML-first), Nexara as add-on** | **Lock now** |
| 7 | Orbit Labs content scope for W7 | 1 company.json, mnc-mirrors, standards, 15+ review phrases, 9 ticket templates (3 sprints × 3 tickets), 1 capstone, 4+ wiki pages | Lock before W7 |
| 8 | Sarvam/Krutrim partnership | Gated on signed LOI | Before W8 launch |
| 9 | MLflow in v0.1 | **NO** — defer to v0.2 with `runs.json` stand-in | Locked now |
| 10 | Jupyter notebooks in v0.1 | **NO** — defer to v0.2 (JupyterLite iframe) | Locked now |

---

## The One-Sentence Product

> **DreamClerk gives a fresher 9 merged PRs, 3 docs, 1 baseline, 1 PII audit, 1 postmortem, and 1 capstone 1-pager — at a fake AI company that feels real — in 5 weeks of evening work — backed by a verifiable certificate a hiring manager can audit in 30 seconds.**

That's the experience. That's the proof. That's the product.

---

## Session Log — 2026-06-20 (recruiter 500 + dev-auth fix)

### Investigation

Walked the end-to-end user journey through `agent-browser` and `curl` against the live API (port 3010) and web app (port 4173). Found a real 500 error in the auth flow that blocked the recruiter interview from completing.

**Symptom (from `logs/api.log`):**
```
POST /auth/refresh
res: { statusCode: 500 }
err: { type: "TypeError", message: "fetch failed: getaddrinfo ENOTFOUND keycloak" }
```

**Root cause:**
1. `KEYCLOAK_INTERNAL_ISSUER=http://keycloak:8080/realms/dreamclerk` in `apps/api/.env` is a Docker-network DNS name.
2. The API runs on the bare host (not in Docker), so `keycloak` doesn't resolve.
3. `POST /auth/refresh` at `apps/api/src/routes/auth.ts:236` unconditionally calls `getDiscovery()` then `fetch(discovery.token_endpoint, ...)`, so it 500s on every dev refresh.

The dev login path (`POST /login?dev=1`) mints `dev-refresh:sub:timestamp` cookies locally (no Keycloak signature needed), but the refresh handler had no dev short-circuit — it always called Keycloak. The dev flow was architecturally broken without Keycloak running.

### Fix

Added a dev short-circuit at the top of `/auth/refresh`:
- If `NODE_ENV !== 'production'` AND cookie starts with `dev-refresh:`, look up the user by sub from Prisma, mint a fresh `dev:` access token, rotate the cookie, return immediately.
- Keycloak path is untouched for real environments.

This keeps dev fully self-contained (no Keycloak needed) and preserves the prod code path 1:1.

### Verified

| Check | Result |
| --- | --- |
| `GET /health` | 200 `{"status":"ok",...}` |
| `GET /companies` | 200 (8 companies) |
| `GET /companies/nexara` | 200 (6 tracks visible) |
| `POST /applications` (unauth) | 401 `{"error":"missing_bearer_token"}` (correct) |
| Auth chain (login → dev token → cookie → refresh) | needs browser e2e to confirm visually |

### Open / next

- Visual e2e with `agent-browser` was limited by the 500 above. Re-run once dev auth is verified end-to-end.
- The fix lives in `apps/api/src/routes/auth.ts`; restart API to load.
