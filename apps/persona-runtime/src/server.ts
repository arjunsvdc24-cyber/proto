// apps/persona-runtime/src/server.ts
// PersonaRuntime — isolated LLM service
// Week 1: skeleton. Week 3: full wiring.

import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import sensible from '@fastify/sensible';

const PORT = Number(process.env.PERSONA_RUNTIME_PORT ?? 3001);
const HOST = '0.0.0.0';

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

  await app.register(cors, { origin: true, credentials: true });
  await app.register(sensible);

  app.get('/health', async () => ({
    status: 'ok',
    service: 'persona-runtime',
    version: '0.1.0',
    timestamp: new Date().toISOString(),
  }));

  // LLM vendor selection — reports the *active* vendor's model + key state.
  // Previously this hard-coded ANTHROPIC_MODEL/ANTHROPIC_API_KEY which made
  // /config lie when LLM_VENDOR=opusmax was active (the displayed model was
  // still the anthropic one, and hasApiKey was always false).
  app.get('/config', async () => {
    const vendor = process.env.LLM_VENDOR ?? 'local';
    const configByVendor: Record<string, { model: string; hasApiKey: boolean }> = {
      anthropic: {
        model: process.env.ANTHROPIC_MODEL ?? 'claude-sonnet-4-6',
        hasApiKey: Boolean(process.env.ANTHROPIC_API_KEY),
      },
      opusmax: {
        model: process.env.OPUSMAX_MODEL ?? 'opusmax-1',
        hasApiKey: Boolean(process.env.OPUSMAX_API_KEY),
      },
      openai: {
        model: process.env.OPENAI_MODEL ?? 'gpt-4o',
        hasApiKey: Boolean(process.env.OPENAI_API_KEY),
      },
      local: {
        model: process.env.OLLAMA_MODEL ?? 'local-template',
        hasApiKey: true, // local has no key
      },
    };
    const cfg = configByVendor[vendor] ?? { model: 'unknown', hasApiKey: false };
    return { vendor, model: cfg.model, hasApiKey: cfg.hasApiKey };
  });

  // Routes — week 3 wires Anthropic + persona config
  await app.register(import('./routes/message.js'), { prefix: '/persona' });
  await app.register(import('./routes/review.js'), { prefix: '/persona' });
  await app.register(import('./routes/techLeadReview.js'), { prefix: '/persona' });
  await app.register(import('./routes/interview.js'), { prefix: '/persona' });
  await app.register(import('./routes/assistant.js'), { prefix: '/persona' });
  await app.register(import('./routes/seeded-wrong.js'), { prefix: '/seeded-wrong' });

  return app;
}

async function main() {
  try {
    const app = await buildServer();
    await app.listen({ port: PORT, host: HOST });
    app.log.info(`PersonaRuntime listening on http://${HOST}:${PORT}`);
  } catch (err) {
    console.error('Failed to start PersonaRuntime:', err);
    process.exit(1);
  }
}

main();
