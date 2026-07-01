# DreamClerk — Source of Truth

> This file is the single source of truth for the DreamClerk v0.1 (MVP) build.
> It synthesises three documents:
>
> 1. **CLAUDE.md** — project instructions, master research/operating rules
> 2. **"DreamClerk — Live the Job Before You Land It"** — product spec
> 3. **"Mock Company ↔ Real MNC Standards Map"** — content voice source of truth
>
> When this file and the source documents disagree, this file wins until the
> next sync. Any change to scope, schema, voice, or schedule goes here first.

---

## 1. What DreamClerk is

DreamClerk is an online employment simulation platform. Students sign up,
browse mock companies (fictional but hyper-realistic), get interviewed and
hired by an AI recruiter, work inside a role-specific workspace, get reviewed
by AI personas (Manager, Tech Lead, Interviewer), and earn a verifiable
experience certificate.

The moat is the **illusion of being employed**, not the breadth of roles.

---

## 2. MVP scope (6-8 weeks, solo)

| Dimension | MVP scope |
|---|---|
| Companies | **8 selectable — Nexara, Orbit Labs, VaultX, Meridian, Pulse Media, GreenStack, BridgeHR, ClearLens** (W4.9: all 8 seeded in `infra/scripts/seed.ts`, content-complete per Standards Map, rendered as clickable cards on Browse and counted by the Landing headline). `pnpm content:validate:all` is the pre-merge gate and reports `8/8 companies pass the Standards Map`. |
| Role tracks | **6 — Backend, Frontend, AI/ML, Data, DevOps, Security** (Monaco for code tracks; data/ML use the same Monaco + Pyodide for v0.1) |
| Seniority levels | **2 — Intern, Junior** (full Intern → Junior promotion arc, on all 6 tracks) |
| Workspaces | **Monaco editor** (judge0 for code execution) |
| AI personas | **3 — Manager, Tech Lead, Interviewer** |
| Crisis Mode | Deferred |
| Cross-Company Sprints | Deferred |
| Promotion interview | **1 round** (technical) |
| Capstone | **1 per track** |
| Certificate anchoring | SHA-256 hash + verify URL (no blockchain in v0.1) |
| Recruiter dashboard | Deferred (public verify page only) |
| Payments | Deferred |
| Mobile app | Deferred |

Adding the 5 future companies must require **zero code changes** to the
persona runtime, API, or web shell. Content-only drop-in (3 live in
W4, 8 live in W4.9; the "deferred five" rendering was deleted in
W4.9 because nothing is deferred any more).

---

## 3. Master architecture

Monorepo (pnpm + turbo), five deployable surfaces:

- **`apps/api`** — Fastify + TypeScript, main backend, owns Postgres
- **`apps/persona-runtime`** — Fastify + LLM, isolated persona service
- **`apps/web`** — React + Vite + Tailwind + shadcn/ui, student-facing shell
- **`apps/workspace-editor`** — React + Monaco, loaded in iframe from web
- **`apps/verify`** — public certificate verification page

Shared:
- **`packages/db`** — Prisma schema + client
- **`packages/shared`** — zod schemas, enums, types
- **`packages/prompts`** — cross-cutting prompt fragments

Content lives in `content/` (markdown + JSON) and is seeded into Postgres on
first run. Editing content is editing files, not migrations.

---

## 4. Data model

See `packages/db/prisma/schema.prisma` for the canonical schema. Summary of
the tables:

### Core entities
- `User`, `Profile`, `Application`, `RecruiterInterview`
- `RoleAssignment`, `Sprint`, `SprintTask`, `Submission`, `AIReview`
- `PromotionInterview`, `Capstone`, `Certificate`, `CertificateVerification`
- `XPLedger` (append-only)
- `Persona`, `Message`, `Thread`, `PersonaSession`
- `PortfolioItem`, `TokenUsage`

### Content Voice Model (Standards Map tables)
- `Company`, `CompanyWiki`, `RoleTrack`, `SeniorityLevel`
- **`MncMirror`** — real MNCs this company mirrors (e.g. Nexara → Razorpay)
- **`CompanyStandard`** — culture, task language, review voice, doc style, interview style
- **`ReviewPhrase`** — the actual review vocabulary the AI Tech Lead uses
- **`TicketTemplate`** — Jira/Linear-shaped task briefs per track/level
- **`PerformanceMetric`** — on-time delivery, first-pass approval, etc.
- **`SprintCeremony`** — planning, standup, mid-sprint review, retro

The Content Voice Model is what makes the standards map enforceable rather
than aspirational. Every Nexara prompt, task, and review must trace back to
rows in these tables.

---

## 5. The Standards Map is law

Per the Mock Company ↔ Real MNC Standards Map:

### Universal standards applied across all companies

1. **Sprint structure** (mirrors Atlassian / Infosys / TCS SAFe)
2. **Ticket anatomy** (mirrors Jira / Linear)
3. **Submission review standard** (mirrors Google / Atlassian)
4. **Performance metrics** (mirrors TCS / Google / Deloitte)
5. **Manager voice presets** (per company type)
6. **Voice register** (per company culture)
7. **Review phrase library** (per company culture)
8. **Content validation checklist** (5 gates, run by `pnpm content:validate`)

### Content validation checklist (every seeded item must pass all 5)

- [ ] Task language matches how the real MNCs actually phrase work
- [ ] Referenced standards (OWASP, MECE, OKR, DORA, etc.) are ones the mirrored MNCs use
- [ ] AI Manager / Tech Lead voice matches the company type
- [ ] A fresher joining the real MNC would encounter this task/feedback
- [ ] Difficulty is calibrated to the right seniority level

Failure of any gate fails the seed. No exceptions.

### Nexara-specific voice (MVP)

Nexara mirrors Razorpay/CRED/Freshworks/Postman/Zoho (startup culture layer).

**Culture:** Speed over perfection, ownership, async-by-default, blameless
postmortems, every change goes through PR.

**Task language:** P0/P1/P2/P3 priorities, "ship by EOD", "the release window
closes at 5 PM", "design tokens are in Figma, engineering owns implementation",
"this is a billing bug".

**Code review language:** `nit:`, `blocking:`, `LGTM`, `perf:`, `this needs a
test before merge`, "ship the fix, sort the cleanup next sprint".

**Manager voice example:** *"Hey — saw your PR. One blocking comment left.
Sort it and I'll merge. Ship by 5 PM or the release window closes."*

---

## 6. AI persona architecture

PersonaRuntime is a separate process with three endpoints:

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

`apps/persona-runtime/src/llm/` exposes one interface, multiple vendors
(Anthropic, OpenAI, local Ollama, OpusMax). Default: Anthropic Claude Sonnet 4.6 for
Manager/Tech Lead, Haiku 4.5 for routine messages. Vendor swapped via env var.

**OpusMax (W4):** OpenAI-compatible adapter at `apps/persona-runtime/src/llm/opusmax.ts`.
Env-driven: `OPUSMAX_API_KEY` (required at runtime), `OPUSMAX_BASE_URL`
(default `https://api.opusmax.pro/v1`), `OPUSMAX_MODEL` (default `opusmax-1`).
Selected via `LLM_VENDOR=opusmax`. If the key is missing and `LLM_VENDOR` is
not explicitly set, falls through to `local` so dev builds keep running.

### Memory model

- Per (userId, personaId) session with sliding window
- Context injection on every call: company wiki excerpt, current sprint, last
  3 submissions, last review scores
- "Persistent facts" write-back to DB is v0.2

### Cost & rate controls

- Per-user daily token cap
- Per-sprint message budget enforced at API gateway
- All calls logged with token counts → `TokenUsage` table
- Admin endpoint to view per-persona costs

---

## 7. The workspace submit bridge

The iframe + postMessage bridge is the single most important UX contract.
Every workspace (Monaco today, Penpot/HedgeDoc tomorrow) speaks the same
contract.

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

- Workspace isolation (student can't break parent app)
- Future-proof (Penpot/HedgeDoc will use the same contract)
- Auth (short-lived signed token in URL, not parent cookies)
- Failure isolation (workspace crash doesn't take down dashboard)

---

## 8. The certificate

Certificate is a PDF with a QR code pointing to a public verify URL. The
verify URL is the product — the PDF is just the printable artifact.

- **Hash:** SHA-256 of canonical JSON of
  `{user, role, company, level, dates, metrics, capstoneId, scores}`
- **QR payload:** verify URL with the certificate ID
- **Verify page** (`apps/verify`): shows the cert, work history, AI review
  scores, sprint velocity, on-time delivery rate, capstone summary

**Tier thresholds (v0.1):**
- Pass = completed all required artefacts
- Merit = on-time delivery > 80%
- Distinction = top 10% of cohort (requires ≥30 users in cohort; v0.1 caps at
  Pass/Merit)

**Defer:** recruiter dashboard, LinkedIn integration.
These are v0.2+.

---

## 9. Schedule (6-8 weeks)

- **Week 1:** Foundation (monorepo, docker, schema, skeletons, seed scripts, draft content)
- **Week 2:** Auth + discovery
- **Week 3:** Recruiter interview + onboarding
- **Week 4:** Workspace editor + first submission
- **Week 5:** Sprint lifecycle + promotion gate
- **Week 6:** Capstone + certificate
- **Week 7:** Polish + content depth + VaultX drop-in
- **Week 8:** Beta + dogfood

See `docs/runbook.md` and the master plan at
`C:\Users\arjun\.claude\plans\read-the-doc-and-purring-castle.md` for full detail.

---

## 10. What is explicitly NOT in v0.1

- Mobile app
- Payments / subscriptions
- LinkedIn integration
- Recruiter dashboard
- Blockchain anchoring
- Crisis Mode
- Cross-Company Sprints
- More than 1 company, 2 tracks, 2 seniority levels
- More than 3 personas
- Multi-language UI
- Email sending (in-app inbox only)
- Admin dashboard (use `psql` + Prisma Studio)
- Analytics

Each is a v0.2+ feature with its own design pass.

---

## 10.5. v0.2 backlog (post-MVP)

Items the v0.1 audit flagged as deferred but doable now. Each is sized
T-shirt (S/M/L) and includes the reason it didn't ship in v0.1.

| # | Item | Size | Why it slipped | Owner hint |
|---|---|---|---|---|
| 10.5.1 | **VaultX content drop-in** (1 of 7 future companies) | M | Shipped 2026-06-17 (`regulated:true`, `isPublished:true`; gates 6-8 added to `packages/content-validate` so the 3-person sign-off, compliance_officer persona, and regulatory pillar coverage are enforceable; orbit-labs + nexara unaffected — exempt via explicit opt-in) | `content/companies/vaultx/` + `packages/content-validate/src/validate.ts` (gates 6-8) + `content/companies/vaultx/QUARANTINE.md` (re-publish note) |
| 10.5.2 | ~~Junior-level tickets for aiml / data / devops / security~~ ✅ done 2026-06-16 | — | — | content/companies/nexara/ticket-templates/junior-*.json |
| 10.5.3 | ~~Auth-aware `/` route~~ ✅ done 2026-06-16 | — | — | apps/web/src/App.tsx (PublicLayout + LandingPage) |
| 10.5.4 | **Onboarding tour for new users** (3-step guided walkthrough of company wiki + first ticket) | M | Shipped 2026-06-17 (3 steps: Day-1 onboarding → sprint board → certificate; `?tour=1` to re-open; per-user localStorage flag) | `apps/web/src/app/OnboardingTour.tsx` + `apps/web/src/app/DashboardLayout.tsx` + `tests/e2e/w3-onboarding-tour.spec.ts` |
| 10.5.5 | **Crisis Mode v0.1** (1 scenario per track, 15-min timer) | L | Shipped 2026-06-17 (1 scenario: `ai-ml-model-drift`) | `apps/api/src/routes/crisis/` + `apps/web/src/pages/CrisisPage.tsx` + `content/crisis-scenarios/*.json` + `tests/e2e/w3-crisis-mode.spec.ts` |
| 10.5.6 | **Recruiter dashboard** (read-only search of public profiles) | L | v0.1 ships public verify only | apps/web + apps/api |
| 10.5.7 | **Blockchain anchor** (Polygon testnet) for cert hash | M | Shipped 2026-06-17 (Amoy testnet by default; deterministic placeholder tx hash; `?isPlaceholder=true` flag for v0.2 cutover to real on-chain write) | `packages/db/prisma/migrations/20260617_cert_polygon_anchor/` + `apps/api/src/lib/cert-anchor.ts` + `apps/web/src/pages/CertsPage.tsx` |
| 10.5.8 | **i18n** (en + hi) | M | Shipped 2026-06-17 (en + hi dictionaries; `LocaleProvider` + `useT` + `usePlural`; `/hi/...` routes; `LocaleSwitcher` in `DashboardLayout` header; typecheck clean) | `apps/web/src/i18n/{en,hi}.ts` + `apps/web/src/i18n/useT.ts` + `apps/web/src/app/LocaleProvider.tsx` + `apps/web/src/app/LocaleSwitcher.tsx` |
| 10.5.9 | **Admin dashboard** (Prisma Studio + custom /admin/users) | S | v0.1 uses `psql` only | apps/web/src/admin/ |
| 10.5.10 | ~~CI fix-up~~ ✅ done 2026-06-16 | — | — | `packages/db/prisma/migrations/20260616_init_baseline/` + `infra/scripts/smoke-migration.ts` + `.github/workflows/ci.yml` |
| 10.5.11 | ~~Admin dashboard (Slice A)~~ ✅ done 2026-06-17 | — | — | `apps/api/src/plugins/admin.ts` + `apps/api/src/routes/admin/{users,companies}.ts` + `apps/web/src/admin/` + `AdminGuard` |
| 10.5.12 | ~~Recruiter marketplace (Slice A)~~ ✅ done 2026-06-17 | — | — | `apps/api/src/routes/recruiters.ts` + `apps/api/src/lib/recruiter-ranking.ts` + `apps/web/src/recruiter/` |
| 10.5.13 | ~~Public-portfolio opt-in toggle~~ ✅ done 2026-06-17 | — | — | `apps/api/src/routes/auth.ts` `PUT /me/profile-visibility` + `Profile.isPublic` |

**Done in v0.1 (Phase 1 + 2 of 10/10 plan, 2026-06-16):**

- ✅ Port unification to 3010 (Phase 1.2) — see `docs/ports.md`
- ✅ Tracks expanded from 2 → 6 (Phase 1.3)
- ✅ `.gitignore` + secrets hygiene (Phase 1.4)
- ✅ CI YAML shipped with `pnpm content:validate` + typecheck + build (Phase 1.5)
- ✅ Workspace-editor origin is env-driven (Phase 1.6)
- ✅ QR code rendered on the public verify page (Phase 2.5)
- ✅ Marketing landing page at `/` (Phase 2.6)

**Done in v0.2 Slice A — Admin + Public Recruiter Marketplace (2026-06-17):**

- ✅ **Admin panel** — `adminOnly` preHandler (`apps/api/src/plugins/admin.ts`) gates the entire `/admin` mount with a 403 for non-admin bearer tokens. `GET /admin/users` (paginated, search by name/email) + `GET /admin/companies` (join user/role/assignment counts) + `PATCH /admin/users/:id` (set role, flip `Profile.isPublic`). Web side: `AdminGuard` redirects non-admin users; `AdminLayout` shell with sidebar (Users / Companies); `AdminUsersPage` (search + role dropdown + public-profile toggle inline) + `AdminCompaniesPage`. Nav link appears in `DashboardLayout` only when `user.roles.includes('admin')`.
- ✅ **Portfolio visibility helper** — `assertPublicOrOwner()` (`apps/api/src/lib/portfolio-visibility.ts`) is the single check used by `/portfolio/:userId`. Fix: the old `isPublic` short-circuit ran before the `request.user` was read, so even owners got 404. New order: resolve user → check `Profile.isPublic` OR `request.user.id === userId` → 404 otherwise.
- ✅ **Recruiter marketplace (read-only)** — `GET /recruiters/search?q=&skill=&minXP=&minLevel=&limit=` returns public profiles ranked by `recruiter-ranking.ts` (XP boost + level boost + skill match + recency). No auth required, so candidates control their discoverability via the new portfolio toggle. `GET /recruiters/candidates/:id` returns the same portfolio payload as `/portfolio/:id` but only when `Profile.isPublic === true`.
- ✅ **Public-portfolio opt-in** — `Profile.isPublic` (default `false`) is the only switch that exposes a profile to the recruiter marketplace AND to unauthenticated `/portfolio/:userId` reads. `PUT /auth/me/profile-visibility` is auth-required, body `{ isPublic: boolean }`, returns `{ ok, isPublic }`. Toggle surfaced on `ProfilePage` as a single labelled switch.
- ✅ **E2E coverage** — `infra/scripts/e2e-dogfood.ts` test 20 now uses the owner-with-token fetch (was: checking the non-existent `r.body.items`); added 20a–20e covering private→public toggle, recruiter-search membership before/after, and unauthenticated portfolio read after the flip. 5 new asserts, 1 fixed.
- ✅ `pnpm -r typecheck` and `pnpm content:validate` both clean.

---

## 11. Open decisions to lock

1. **LLM vendor:** Anthropic (Sonnet 4.6 for Manager/Tech Lead, Haiku 4.5 for
   routine). Confirm before week 3.
2. **Hosting for soft launch:** Local Docker only for MVP. v0.2 picks a host.
3. **Auth provider:** Keycloak (per spec). Confirm before week 2.
4. **Token budget per user per sprint:** Default 50k input + 20k output.
   Re-evaluate after week 5 dogfood.
5. **Certificate tier thresholds in v0.1:** Pass = completed all, Merit =
   on-time > 80%, Distinction deferred until cohort is large enough.
6. **VaultX content scope for week 7:** 1 company.json, 3-4 `CompanyStandard`
   rows, 1 persona prompt, 2-3 ticket templates. No sprint content needed.
