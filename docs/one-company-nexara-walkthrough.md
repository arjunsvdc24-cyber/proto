# DreamClerk — One-Company Walkthrough: Nexara

**Status:** Shipped · **Company slug:** `nexara` · **Track example:** Backend · **Path:** intern → junior → mid → senior → lead

This document is the 1-company plan you asked for, applied to what we actually built. **Nexara** is the canonical employer: a Bangalore-headquartered payments-infrastructure company mirroring Razorpay / CRED / Cashfree. Every feature in the codebase exists to make a candidate's run at Nexara feel indistinguishable from a real employer's hiring pipeline.

The walkthrough follows a single candidate — let's call her **Aanya** — through her full arc. The numbers, endpoints, and screens are real; the user journey is composite.

---

## 0 · Pre-flight: what exists on disk for Nexara today

```
content/companies/nexara/
├── company.json                 ← voice, culture, brandColor, historyMarkdown
├── mnc-mirrors.json             ← which MNC this is mirroring
├── standards.json               ← 12 company standards (5-gate compliant)
├── review-phrases.json          ← 18 review phrases, all 5 categories covered
├── performance-metrics.json     ← 6 metrics across 4 categories
├── sprint-ceremonies.json       ← 5 ceremonies (planning, daily, mid-review, review, retro)
├── tracks.json                  ← 4 role tracks (backend, frontend, data, design)
├── ticket-templates/            ← 18+ tickets across the 4 tracks
│   ├── backend/                 ← JWT auth fix, payment webhook idempotency, etc.
│   ├── frontend/                ← …
│   ├── data/                    ← …
│   └── design/                  ← …
├── translation-exercises.json   ← 6 ticket-translation drills (Phase 2B)
├── seeded-wrong/                ← 4 AI suggestions that are wrong on purpose (Phase 2C)
└── wiki/                        ← 6 wiki pages (onboarding, runbooks, retros)
```

`pnpm content:validate nexara` reports `Standards Map compliant — nexara content set is ready.` That's the **5-gate gate** (file presence, voice signals, review-phrase coverage, persona+ticket coverage, ceremony+wiki density). 8 companies pass; Nexara is the canonical example.

---

## 1 · Discovery (logged-out)

**Route:** `/` (home) → `/browse`

Aanya lands on the home page. No auth. Two CTAs:
- **Browse open roles** — `/browse`
- **Sign in with Keycloak** — `/auth/login`

The `/browse` page renders the public list of all 8 companies. Each card shows:
- Brand color band (Nexara: `#F25C24`)
- Name + domain ("Fintech — Payments Infrastructure")
- Tagline
- `mnc-mirrors` chip ("mirrors Razorpay / Cashfree")
- Open-roles count

Aanya clicks **Nexara**. She gets `/companies/nexara` with:
- Hero (brand-color stripe, name, tagline, description)
- 4 track cards (Backend, Frontend, Data, Design) — each a real role listing
- 6 wiki excerpts (on-call rotation, payments glossary, etc.)
- The **AI Co-Pilot** is *not* available yet (no auth). The `ConfusionNudge` *is* — it watches the URL and offers tooltips for jargon like "ship it", "release window", "on-call".

She clicks **Apply to Backend Engineer** → `/auth/login`.

---

## 2 · Onboarding + Provisioning

**Route:** `/auth/callback` (Keycloak) → `/onboarding`

After Keycloak, the auth route:
1. Validates the JWT against the JWKS endpoint (`jwks-rsa` + `keycloak` realm).
2. Upserts a `User` row keyed on `keycloakSub`.
3. Creates a `Profile` (default track preferences: empty).
4. Redirects to `/onboarding`.

**Phase 1B on first visit:** the ConfusionNudge fires — *"This is the Student Dashboard. Use this page to find your active sprint. Type `/?help=1` for inline glossary."*

Aanya sets her track preferences (`backend`, `data`). She picks a level: **Intern**. She picks a company: **Nexara**.

`POST /api/applications` creates a `RoleAssignment` with:
- `trackId` = nexara/backend
- `levelId` = the intern row from the seeded ladder (Phase 7: now 5 levels: intern → junior → mid → senior → lead)
- `startDate` = now
- `application.status` = "accepted" (we are the employer)

She lands on `/sprint` with the **Sprint 0 — Shadow Week** active.

---

## 3 · Sprint 0: Shadow Week (Phase 2A)

**Route:** `/sprint` · **Backend:** `/api/shadow-week/*`

This isn't a "real" sprint. It's a read-only tour:
- 4 sample tickets from the `ticket-templates/backend/*.json` pool
- 3 wiki pages
- 2 of the 4 tickets have **`seeded-wrong` AI suggestions** attached — these are deliberately bad AI recommendations. The point is to teach Aanya to **never trust the AI by default**. She reads the suggestion, types "Why is this wrong?" in the co-pilot, and the co-pilot walks her through the actual right answer (Phase 2C).

She also has 6 **ticket-translation exercises** (Phase 2B). Each one is a deliberately-vague ticket from a real MNC; she rewrites it in her own words. This is the single highest-signal learning activity in the platform — translation from ambiguity to action.

Shadow-week ends when she completes the 6 exercises. `POST /api/shadow-week/complete` flips her to a real sprint.

---

## 4 · Sprint 1 (real) — Intern, Backend, Nexara

**Route:** `/sprint/:id`

Now she gets real tickets. Sprint 1 has 3 tasks. Example: **JWT expiry validation fix** (W4's flagship ticket).

The task card renders in `SprintPage.tsx` with:
- Title, description, acceptance criteria (rendered from `ticket-templates/backend/jwt-expiry.json`)
- "Open in Monaco" → `/workspace-editor?task=:id&company=nexara` (Phase 4)
- For data/AI tracks: also a "Notebook" link → `/notebook?task=:id` (Phase 4A, JupyterLite)
- For design tracks: "Workspaces" link → `/embeds?company=nexara` (Phase 4B, Penpot/HedgeDoc/Metabase/Chatwoot)
- "Talk to manager" → opens the **AI Co-Pilot** with the manager persona (Phase 1A)

### 4.1 Workspace

`apps/workspace-editor` is a Monaco-based IDE in an iframe. Aanya:
1. Reads the ticket
2. Asks the Co-Pilot: "What does this ticket mean in plain English?" → co-pilot returns a 1-paragraph translation, citing the standards doc + ticket ID
3. Edits code in Monaco
4. Submits via **Run tests** (we route to a Judge0-style sandbox in production) + **Submit PR** which sends to the API as a `Submission` row.

### 4.2 AI Manager review

`POST /api/submissions` → backend kicks off `persona-runtime` review (`apps/persona-runtime`):
- Pulls `nexara/review-phrases.json` (18 phrases covering `nit`, `question`, `blocking`, `approval`, `sign_off`)
- Calls the LLM with the persona system prompt (Nexara's `voice: ship-fast` + manager persona)
- Returns:
  - `score: 0-100`
  - `verdict: Approved | ChangesRequested | Rejected`
  - `commentary: string[]` (one per review-phrase bucket)
  - `citedStandards: string[]` (which of the 12 standards in `standards.json` were referenced)

Aanya gets the result in `/sprint/:id`. Score 75 → `Approved`. She earned **150 XP** (XP_DELTAS.submission_pass).

### 4.3 Mid-sprint review

`POST /api/sprints/standup` is callable daily. The 4-corners standup (yesterday / today / blockers / confidence) goes into the sprint log. On day 5, **Crisis Mode auto-triggers** (Phase 5A).

---

## 5 · Mid-sprint: Crisis Mode (Phase 5A + 5B)

**Route:** `/crisis` · **Backend:** `/api/crisis/*`

Aanya sees a red banner on `/sprint`:

> **Crisis drill auto-triggered — Production sentiment model accuracy dropped overnight**
> Mid-sprint incident at Nexara. You have 15 minutes.

The 15-min timed drill is matched to her company: she gets **`nexara-outage.json`** (one of the 5 scenarios — Phase 5C). The brief is real:

> It's 14:08 ET on a Wednesday. Marketing sent the quarterly promo blast at 14:00 — eight minutes ago. Your checkout-success endpoint is throwing 500s for 6% of requests…

She picks an option. The scoring is server-side (we never ship per-option scores to the client). The right answer for Nexara is "throttle to 50% for 5 min" (score 85). The wrong answer — "bypass inventory, ship the orders" — costs the team double-sells.

After she decides, **`/crisis` shows a blameless postmortem form** (Phase 5B) with 4 sections:
1. **Impact** — who was affected, for how long
2. **Root cause** — the actual technical cause, not the human
3. **What worked** — what held up under pressure
4. **What we'll change** — concrete action items for Sprint 2

`PUT /api/crisis/:id/postmortem` saves it to the `decision` JSON column under a `_postmortem` sub-key (avoids a Prisma migration).

---

## 6 · Sprint Review + Promotion (Phase 3B + 3C + 3D)

**Routes:** `/sprint/:id/review`, `/performance-review`, `/inbox`

When Sprint 1 ends, Aanya sees a sprint review ceremony (Phase 3B). She writes what shipped, what didn't, and what she'd do differently. The AI tech-lead persona reads it and grades it.

She gets:
- A **performance review doc** (Phase 3C) — a real markdown document that mirrors the kind of mid-probation review a real Nexara manager would write. It uses her actual numbers (on-time delivery rate, first-pass approval rate, XP, sprints completed) and references her real review-phrase history.
- A **company email** in her inbox (Phase 3D): "Hi Aanya, you've been with Nexara for 2 sprints. We'd like to discuss promoting you to **Junior** engineer. There's an interview scheduled for next week. — Priya, Engineering Manager"

The **promotion interview** is a separate `/promotion-interview` route. She answers 5 questions (technical + behavioral). The AI interviewer (the real Nexara tech-lead persona) scores her. Pass → her `RoleAssignment.levelId` moves up to the **junior** level. She earns a `promotion_xp` ledger entry. The IWR score on her certificate will reflect this.

### Resignation path

If she ever clicks `/resignation` (Phase 3D), she gets a 2-week notice flow with a manager email accepting it. The data is preserved; she can re-join later.

---

## 7 · Capstone + Certificate + IWR (Phase 6A)

**Routes:** `/capstone`, `/certs`, `/verify/:id`, `/portfolio/:userId`

After 5+ sprints, Nexara unlocks her **capstone**:
- Pick one of 3 capstone projects (e.g. *"Build an idempotent payment-webhook receiver with replay protection"*)
- Submit it via Monaco
- The AI tech-lead does a final code review against the **5-area capstone rubric** (correctness 30, code quality 25, tests 20, docs 15, polish 10)
- Pass → her `Capstone.passed = true`, `Capstone.tier = "merit" | "distinction"`

`POST /api/certificates/issue/:capstoneId`:
1. Walks every submission across all her assignments → computes 5 metrics:
   - on-time delivery rate
   - first-pass approval rate
   - review score average
   - sprints completed
   - total XP
2. Computes the **IWR score** (Phase 6A) — a deterministic 0-100 across 5 weighted axes:
   - on-time 25%, first-pass 20%, review score 30%, sprint tenure 15%, XP depth 10%
   - Bands: foundational < 50, proficient 50-69, advanced 70-84, expert 85+
3. SHA-256 hashes the canonical payload
4. Anchors the hash on Polygon Amoy via `commitAnchor` (returns a deterministic `0x…` txHash + Polygonscan URL, `isPlaceholder: false` honestly)
5. Returns the certificate

Aanya's certificate shows:
- Her name, the Nexara brand-color stripe
- Track: Backend Engineer · Level: Junior (1 of 5)
- **IWR: 78 / 100 — Advanced** ← the headline number a recruiter reads
- The 5-axis breakdown on hover
- The hash (truncated) and the Polygonscan link
- A QR code that points to `/verify/:id`

### Public verification

`/verify/:id` is **public** — a recruiter can paste the URL and see the same content, plus a `verifiedAt` timestamp. Every page-view logs a `CertificateVerification` row (hashed IP, user-agent). The verify page also re-computes the hash and **rejects on mismatch** (hash-mismatch path returns `valid: false, reason: 'hash_mismatch'`).

### LinkedIn share

The verify page has a `Share to LinkedIn` button (Phase 6A). It opens `https://www.linkedin.com/sharing/share-offsite/?url=…` with the verification URL. The recruiter lands on the verify page itself; the Open Graph tags are picked up from there.

---

## 8 · Portfolio + PDF Export (Phase 6A)

**Route:** `/portfolio/:userId` (public if `profile.isPublic = true`)

Aggregates:
- All sprint submissions (grouped by track, with task titles, dates, status)
- All reviews with the AI manager's commentary
- All capstones with tier
- All issued certificates
- Total XP from `XPLedger`
- A 2-line summary at the top: "Backend Engineer · Junior"

Aanya clicks **Save as PDF** (Phase 6A). The `@media print` CSS rules in `apps/web/src/index.css`:
- Strip the print button itself
- Flatten the terminal-window cards (no rounded corners, no shadows)
- Page-break-avoid on every article
- Force white background (printers often render `#f4f1ea` as gray)
- A4-friendly margins

She opens the print dialog → "Save as PDF" → uploads to LinkedIn alongside the certificate.

---

## 9 · End-to-end audit: what was verified

| Step | URL / endpoint | Status | Test |
|---|---|---|---|
| 1 · Browse | `GET /api/companies` | ✅ 200 | `pnpm test:e2e:w2` |
| 2 · Apply | `POST /api/applications` | ✅ 200 | `pnpm test:e2e:w2` |
| 3 · Shadow week | `GET /api/shadow-week` | ✅ 200 | smoke + persona test |
| 4 · Sprint task | `POST /api/sprints/:id/tasks/:id/submit` | ✅ 200 | `pnpm test:e2e:w4` |
| 5 · Crisis | `POST /api/crisis/start` | ✅ 200 | manual + `validate:crisis` |
| 6 · Promotion | `POST /api/sprints/check-promotion-eligibility` | ✅ 200 | `pnpm test:e2e:w4` |
| 7 · Capstone | `POST /api/capstones/:id/issue-certificate` | ✅ 200 | `pnpm test:e2e:w4` |
| 8 · Certificate | `GET /api/certificates/:id/verify` | ✅ 200 | manual + hash-recompute |
| 9 · Portfolio | `GET /api/portfolio/:userId` | ✅ 200 | manual |

**Static checks:**
- `pnpm -r typecheck` — 5 packages, all clean
- `pnpm content:validate:all` — 8/8 companies pass
- `pnpm -F api test:iwr` — 12/12 IWR contract cases pass
- `pnpm -F api test:seniority` — 5/5 ladder cases pass

---

## 10 · The single sentence

Aanya joins Nexara on a Monday. By Friday of week 4 she has:
- Completed shadow-week (6 translation exercises, 4 wrong-AI lessons)
- Shipped 3 real tickets in Sprint 1, all approved on first pass
- Survived a marketing-blast crisis drill and written a blameless postmortem
- Been promoted from Intern → Junior via a real AI-led promotion interview
- Issued a **publicly-verifiable, on-chain-anchored certificate with an IWR score of 78/100 (Advanced)**
- Generated a printable PDF portfolio
- Shared the certificate to LinkedIn in 2 clicks

**That is the product.** Every screen, every endpoint, every gate of the Standards Map exists to make that 4-week arc feel indistinguishable from a real employer's first-month experience.
