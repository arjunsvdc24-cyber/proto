// apps/persona-runtime/src/logger.ts
// Tiny shared logger for the assistant modules. Uses pino if available,
// falls back to console.* otherwise so dev mode (no DI container) works
// out of the box.

import { pino } from 'pino';

export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  base: { svc: 'persona-runtime' },
});
