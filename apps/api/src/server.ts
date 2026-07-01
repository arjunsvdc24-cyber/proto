// apps/api/src/server.ts
// Fastify API server — DreamClerk v0.1

import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import sensible from '@fastify/sensible';
import websocket from '@fastify/websocket';
import cookie from '@fastify/cookie';

const PORT = Number(process.env.API_PORT ?? 3010);
const HOST = process.env.API_HOST ?? '0.0.0.0';
const WEB_ORIGIN = process.env.WEB_ORIGIN ?? 'http://localhost:5173';

async function buildServer() {
  const app = Fastify({
    logger: {
      level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
      transport: {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'HH:MM:ss', ignore: 'pid,hostname' },
      },
    },
  });

  // Plugins
  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, {
    origin: [WEB_ORIGIN, 'http://localhost:5174', 'http://localhost:5175'],
    credentials: true,
  });
  await app.register(cookie, {
    secret: process.env.COOKIE_SECRET ?? 'dev-only-replace-in-prod',
  });
  await app.register(sensible);
  await app.register(websocket);

  // Auth (Keycloak OIDC + JWKS verifier)
  await app.register(import('./plugins/auth.js'));

  // Admin guard (depends on auth; decorates app.adminOnly)
  await app.register(import('./plugins/admin.js'));

  // Health
  app.get('/health', async () => ({
    status: 'ok',
    service: 'api',
    version: '0.1.0',
    timestamp: new Date().toISOString(),
  }));

  // Readiness (checks DB)
  app.get('/ready', async () => {
    try {
      const { prisma } = await import('db');
      await prisma.$queryRaw`SELECT 1`;
      return { status: 'ready', db: 'up' };
    } catch (err) {
      app.log.error({ err }, 'Readiness check failed');
      return { status: 'not_ready', db: 'down' };
    }
  });

  // Routes (placeholders — wired up in weeks 2-6)
  await app.register(import('./routes/auth.js'), { prefix: '/auth' });
  await app.register(import('./routes/companies.js'), { prefix: '/companies' });
  await app.register(import('./routes/applications.js'), { prefix: '/applications' });
  await app.register(import('./routes/sprints.js'), { prefix: '/sprints' });
  await app.register(import('./routes/tasks.js'), { prefix: '/tasks' });
  await app.register(import('./routes/submissions.js'), { prefix: '/submissions' });
  await app.register(import('./routes/reviews.js'), { prefix: '/reviews' });
  await app.register(import('./routes/certificates.js'), { prefix: '/certificates' });
  await app.register(import('./routes/capstones.js'), { prefix: '/capstones' });
  await app.register(import('./routes/portfolio.js'), { prefix: '/portfolio' });
  await app.register(import('./routes/shadow-week.js'), { prefix: '/shadow-week' });
  await app.register(import('./routes/threads.js'), { prefix: '/threads' });
  await app.register(import('./routes/performance-review.js'), { prefix: '/performance-review' });
  await app.register(import('./routes/email.js'), { prefix: '/email' });
  await app.register(import('./routes/resignation.js'), { prefix: '/resignation' });
  await app.register(import('./routes/me.js'), { prefix: '/me' });
  await app.register(import('./routes/embeds.js'), { prefix: '/embeds' });

  // W5.1B: chat-as-center routes
  await app.register(import('./routes/channels.js'), { prefix: '/companies' });
  await app.register(import('./routes/mail.js'), { prefix: '/mail' });
  await app.register(import('./routes/calendar.js'), { prefix: '/companies' });
  // W4.9: curated What/Why/How guide (deterministic, not LLM)
  await app.register(import('./routes/guide.js'), { prefix: '/guide' });
  // W4.9: in-page spotlight overlay steps (deterministic, not LLM)
  await app.register(import('./routes/tutorial.js'), { prefix: '/tutorial' });

  // W6.2B: timeline route (ticket_history aggregation for portfolio)
  await app.register(import('./routes/timeline.js'), { prefix: '/me' });

  // Crisis Mode v0.1 — 15-min timed scenario drill (SPEC §10.5.5)
  await app.register(import('./routes/crisis/index.js'), { prefix: '/crisis' });

  // Slice A: admin + public recruiter endpoints.
  // /admin/* gated by app.adminOnly; /recruiters/* is public (no auth).
  await app.register(import('./routes/admin/users.js'), { prefix: '/admin/users' });
  await app.register(import('./routes/admin/companies.js'), { prefix: '/admin/companies' });
  await app.register(import('./routes/codegen/run.js'), { prefix: '/codegen' });
  await app.register(import('./routes/recruiters.js'), { prefix: '/recruiters' });
  await app.register(import('./routes/terminal.js'), { prefix: '/terminal' });

  // W6.1A: load scenario definitions from content/companies/*/scenarios.json
  // and register them in the scheduler registry. Logs the loaded slugs.
  // W7A.1-2: now async (resolves __auto__ channel placeholders against the DB).
  const { loadAllScenarios } = await import('./services/content-loader.js');
  const loaded = await loadAllScenarios();
  app.log.info({ companies: loaded }, 'scenario schedulers loaded');

  return app;
}

async function main() {
  try {
    const app = await buildServer();
    await app.listen({ port: PORT, host: HOST });
    app.log.info(`DreamClerk API listening on http://${HOST}:${PORT}`);
  } catch (err) {
    console.error('Failed to start API:', err);
    process.exit(1);
  }
}

main();
