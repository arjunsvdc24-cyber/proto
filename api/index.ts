import type { VercelRequest, VercelResponse } from '@vercel/node';
// Keep this import — the @vercel/node package is installed via the root devDependencies.
// If you see a TS2307 error, run `pnpm add -D @vercel/node` in the project root.

/**
 * Vercel Serverless Function — API Proxy
 *
 * Forwards all /api/* requests to the real DreamClerk backend running elsewhere
 * (Railway, Render, Fly.io, etc.). This is necessary because Vercel can only
 * host stateless functions, not the full Fastify + Postgres + Redis + Keycloak
 * stack that DreamClerk requires.
 *
 * Configure via environment variable:
 *   API_BASE_URL — full URL of the backend (e.g., https://dreamclerk-api.fly.dev)
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const API_BASE_URL = process.env.API_BASE_URL;

  if (!API_BASE_URL) {
    return res.status(503).json({
      error: 'API not configured',
      message: 'Set API_BASE_URL in Vercel environment variables',
    });
  }

  // Build the target URL: strip /api prefix, append to backend
  const targetPath = req.url?.replace(/^\/api/, '') || '';
  const targetUrl = `${API_BASE_URL}${targetPath}`;

  try {
    // Build a clean Headers object for the upstream request.
    // Spread raw req.headers (which is IncomingHttpHeaders — values can be
    // string | string[] | undefined) and coerce each value to a single string.
    // `set-cookie` is the classic multi-value offender.
    const upstreamHeaders: Record<string, string> = {};
    for (const [k, v] of Object.entries(req.headers)) {
      if (v == null) continue;
      upstreamHeaders[k] = Array.isArray(v) ? v.join(', ') : String(v);
    }
    upstreamHeaders['host'] = new URL(API_BASE_URL).host;

    // Forward the request to the real backend
    const response = await fetch(targetUrl, {
      method: req.method,
      headers: upstreamHeaders,
      body:
        req.method !== 'GET' && req.method !== 'HEAD'
          ? typeof req.body === 'string'
            ? req.body
            : JSON.stringify(req.body)
          : undefined,
    });

    // Forward the response back to the client
    res.status(response.status);
    response.headers.forEach((value, key) => {
      // Skip headers that Vercel manages
      if (!['content-encoding', 'transfer-encoding', 'connection'].includes(key.toLowerCase())) {
        res.setHeader(key, value);
      }
    });

    const data = await response.text();
    res.send(data);
  } catch (error) {
    res.status(502).json({
      error: 'Bad Gateway',
      message: 'Failed to reach backend service',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
