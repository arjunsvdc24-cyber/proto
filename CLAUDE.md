# CLAUDE.md — DreamClerk

**Project:** DreamClerk — Live the Job Before You Land It
**Role:** AI research copilot + build partner for the DreamClerk platform
**Last updated:** 2026-06-18 (W4.8 complete — cert anchor wire-ready, 5 new companies content-complete, real LLM key wired, keycloak e2e added)

---

## What this is

An online employment simulation platform. Students join mock companies (Nexara, VaultX, Orbit Labs, …), get hired, work in a real role-specific workspace (Monaco/Penpot/Jupyter), get reviewed by AI manager + tech lead using real MNC voice, earn XP, get promoted, and finish with a blockchain-verified experience certificate.

The product is the **fidelity of the simulation**. The differentiator is the **Standards Map** (5-gate content validator) that makes each mock company feel like a real employer.

---

## Repo layout (already built)

```
dreamclerkv2/
├── SPEC.md                          ← 200-line master spec, single source of truth
├── docker-compose.yml               ← Postgres, Redis, Keycloak, MinIO, n8n
├── pnpm-workspace.yaml              ← packages/* and apps/*
├── turbo.json
├── apps/
│   ├── api/                         ← Fastify + TS, /health + auth + companies + personas
│   ├── web/                         ← Vite + React + Tailwind + shadcn/ui dashboard
│   └── workspace-editor/            ← (W4) Monaco + iframe + postMessage
├── packages/
│   ├── db/prisma/schema.prisma      ← 25 models incl. MncMirror, CompanyStandard, etc.
│   ├── content-loader/              ← Reads content/*.json into typed runtime
│   ├── persona-runtime/             ← (W3)
│   └── content-validate/            ← 5-gate Standards Map validator
├── content/companies/nexara/        ← W1 content set, all 5 gates passing
└── infra/                           ← scripts/, keycloak/, prisma/
```

---

## The 5-gate Standards Map (NEVER BYPASS)

The validator at `packages/content-validate/src/validate.ts` enforces 5 gates on every company content set:

1. `company.json` + `mnc-mirrors.json` exist
2. Voice standard has required signals: `ship it`, `sort it before merge`, `release window`, `blameless`, `async`, `on-call`
3. `review-phrases.json` has ≥15 phrases covering: `nit`, `question`, `blocking`, `approval`, `sign_off`
4. ≥3 personas (manager + tech_lead + interviewer) + ≥1 ticket per (track, shipped level)
5. ≥4 sprint ceremonies + ≥5 performance metrics + ≥4 wiki pages

**Run it after every content change:**
```bash
cd packages/content-validate && npx tsx src/validate.ts nexara
```

**Exit 0 = pass, 1 = fail.** Failures are reported with the exact gap. The validator caught a real gap on the first run (missing `blameless` and `on-call` voice signals) — that's the system working.

---

## Build plan (status snapshot)

| Week | Theme | Proof artifact | Status |
|------|-------|----------------|--------|
| W1   | Skeleton + Standards Map | `pnpm content:validate` passes for nexara | ✓ |
| W2   | Auth + profile + browse | `pnpm test:e2e:auth` passes | ✓ |
| W3   | PersonaRuntime + Recruiter | 10 simulated interviews, 70+ voice score | ✓ |
| W4   | Workspace editor + first submission | Intern completes JWT fix end-to-end | ✓ |
| W4.8 | Cert anchor wire-ready + 5 new companies content-complete + live LLM key + keycloak e2e | 8/8 content packages on disk, `pnpm content:validate` 8/8 green, LLM PONG smoke pass, `pnpm test:e2e:keycloak` covers real JWKS path | ✓ |
| W4.9 | All 8 companies seeded + selectable, automated `content:validate:all` gate, deterministic mock cert anchor (honest `isPlaceholder: false`) | `pnpm -r typecheck` clean across 8 packages; `pnpm content:validate:all` reports `8/8 companies pass the Standards Map. Pre-merge gate green.`; mock `commitAnchor(hash)` returns deterministic `0x…` txHash + working Polygonscan URL | ✓ |
| W5   | Sprints + ceremonies + promotion | Intern → Junior promotion fires | — pending |
| W6   | Capstone + certificate + verify | Verifiable PDF certificate with work | — pending (capstone issue path now anchors; cert-verify path exists since W3) |
| W7   | Content depth + VaultX drop-in | Standards Map passes for nexara AND vaultx | — pending |
| W8   | Dogfood + soft launch | runbook.md + retro + 5 testimonials | — pending |

---

## Non-negotiables across all weeks

1. **Standards Map stays satisfied.** Run `pnpm content:validate` on every content change.
2. **Voice drift is caught early.** Read 10 AI messages per week, score against the voice standard. Fix the system prompt, not the LLM call.
3. **The certificate is the brand.** W6 is not optional. End-to-end verify must work.

---

## Tech stack (locked)

- **Backend:** Fastify, TypeScript, PostgreSQL, Redis + BullMQ
- **Auth:** Keycloak OIDC
- **Frontend:** React + Vite, shadcn/ui, Tailwind, Monaco
- **Workspaces:** Monaco + Judge0 (code), JupyterLite (notebooks), Penpot (design), HedgeDoc (docs), Metabase (analytics), Chatwoot (support)
- **Storage:** MinIO
- **Automation:** n8n
- **Certificate:** Puppeteer (PDF) + Polygon (anchor) + qrcode
- **Package manager:** pnpm@9 (workspaces)
- **Monorepo:** Turbo

---

## If you need to resume

1. Read this file first.
2. Check `pnpm content:validate` — should pass.
3. Read SPEC.md for the master spec.
4. Read `apps/api` + `apps/web` for the W1 skeleton.
5. Look at `content/companies/nexara/` for an example of a complete content set.
6. The current week is **W4.9** — all 8 companies selectable + automated `content:validate:all` pre-merge gate + deterministic mock cert anchor (see `STATUS.md §W4.9 changes` for the proof artifacts).
