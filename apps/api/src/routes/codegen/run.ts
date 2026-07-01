// apps/api/src/routes/codegen/run.ts
// ============================================================
// /codegen/run — execute a snippet against Judge0 and return stdout/stderr.
// Public so the workspace-editor terminal can call it from the iframe
// without needing a student session token. We rate-limit + small-input
// to keep the abuse surface small.
// ============================================================

import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { runOnJudge0 } from '../../services/judge0.js';

const RunBody = z.object({
  source: z.string().min(1).max(20_000),
  languageId: z.number().int().min(1).max(120),
  stdin: z.string().max(2_000).optional(),
});

const codeRunRoutes: FastifyPluginAsync = async (app) => {
  app.post('/run', async (request, reply) => {
    const parsed = RunBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_body', detail: parsed.error.flatten() });
    }
    const { source, languageId, stdin } = parsed.data;
    try {
      const result = await runOnJudge0(source, languageId, stdin ?? '');
      return reply.send({
        stdout: result.output,
        stderr: result.stderr,
        exitCode: result.exitCode,
        hadError: result.hadError,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'judge0 failed';
      return reply.code(502).send({ error: 'judge0_failed', message: msg });
    }
  });
};

export default codeRunRoutes;
