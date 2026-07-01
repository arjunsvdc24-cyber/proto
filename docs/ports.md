# Port scheme (v0.1)

This is the canonical port assignment for DreamClerk. **All defaults in code, env templates, docs, and runbook must match this file.**

| Port | Service | Notes |
|---|---|---|
| **3010** | API (Fastify) | Main backend. Health: `GET /health`. |
| **3001** | PersonaRuntime (Fastify) | Isolated persona service. Calls API for sprint/capstone/cert data. |
| **5173** | web (Vite) | Student shell. Calls API at `VITE_API_URL`. |
| **5174** | workspace-editor (Vite) | Monaco editor in an iframe. |
| **5175** | verify (Vite) | Public certificate verification page. Calls API at `VITE_API_BASE_URL`. |
| 5432 | Postgres | (docker-compose only) |
| 6379 | Redis | (docker-compose only) |
| 8080 | Keycloak | OIDC issuer (admin/admin in dev) |
| 9000/9001 | MinIO | S3-compatible file storage + console |
| 2358 | Judge0 | Code execution sandbox (optional, has Worker fallback) |

## Why 3010 (not 3000)?

The Vite default for a Vite dev server is 5173. Fastify's default is 3000. The original runbook and e2e-dogfood script both assumed 3010 for the API. The decision was locked in Phase 1.2 of the 10/10 upgrade plan: standardize on **3010** for the API because that's what the runbook + tests already said.

## What changed

- `apps/api/src/server.ts` → default to 3010
- `apps/web/src/auth/auth-context.tsx` → fallback 3010
- `apps/web/src/pages/AuthCallbackPage.tsx` → fallback 3010
- `apps/web/src/pages/HomePage.tsx` → fallback 3010
- `apps/web/src/pages/LoginPage.tsx` → fallback 3010
- `apps/verify/src/App.tsx` → fallback 3010 (was 8001, deprecated)
- `apps/web/.env.example` → `VITE_API_URL=http://localhost:3010`
- `apps/verify/.env.example` → `VITE_API_BASE_URL=http://localhost:3010`
- `.env.example` → `API_PORT=3010`
- `README.md` → port table + curl example
