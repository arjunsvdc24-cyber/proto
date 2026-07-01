# DreamClerk

> Live the job before you land it. Not a course. Not a tutorial. A real job — inside a simulated company.

DreamClerk is an online employment simulation platform where students join mock
organisations, get hired by an AI recruiter, work inside role-specific
workspaces (Monaco, Penpot, etc.), get reviewed by AI personas, and earn
**verifiable experience certificates**.

## Status

**v0.1 (MVP)** — Solo build, 6-8 weeks. One company (Nexara), two tracks
(Backend, Frontend), two seniority levels (Intern, Junior).

See [SPEC.md](SPEC.md) for the source of truth.

## Architecture

Five deployable surfaces in a pnpm + turbo monorepo:

| App | Purpose | Port |
|---|---|---|
| `apps/api` | Fastify + Postgres, main backend | 3010 |
| `apps/persona-runtime` | Fastify + LLM, isolated persona service | 3001 |
| `apps/web` | React + Vite + Tailwind + shadcn/ui, student shell | 5173 |
| `apps/workspace-editor` | React + Monaco, runs in iframe | 5174 |
| `apps/verify` | Public certificate verification page | 5175 |

Shared:
- `packages/db` — Prisma schema + client
- `packages/shared` — zod schemas, enums, types
- `packages/prompts` — cross-cutting prompt fragments

## Quick start

```bash
# 1. Copy env
cp .env.example .env
# Edit .env to set ANTHROPIC_API_KEY (required for PersonaRuntime)

# 2. Start infrastructure
docker-compose up -d

# 3. Install deps
pnpm install

# 4. Migrate + seed database
pnpm db:migrate
pnpm content:validate    # Standards Map gates
pnpm db:seed

# 5. Start all services
pnpm dev
```

Visit:
- http://localhost:5173 — student web
- http://localhost:3010/health — API health
- http://localhost:3001/health — PersonaRuntime health
- http://localhost:8080 — Keycloak admin (admin / admin)
- http://localhost:9001 — MinIO console (minioadmin / minioadmin)

## Content Voice Model

Every mock company is backed by **six standards-map tables** so the AI
persona voice, code review phrasing, ticket language, and sprint cadence all
match real MNC standards (Razorpay/CRED for Nexara, JP Morgan/PhonePe for
VaultX, etc.). See `packages/db/prisma/schema.prisma` and run
`pnpm content:validate` to enforce.

## Adding a new company

1. Create `content/companies/<slug>/` with `company.json`, `standards.json`,
   `review-phrases.json`, `mnc-mirrors.json`, `ticket-templates/*.json`
2. Add wiki pages in `content/companies/<slug>/wiki/`
3. Add 3 persona system prompts in `content/personas/<slug>/`
4. `pnpm content:validate && pnpm db:seed`

Zero code changes. That's the test.

## Plan

Master plan lives at:
`C:\Users\arjun\.claude\plans\read-the-doc-and-purring-castle.md`
