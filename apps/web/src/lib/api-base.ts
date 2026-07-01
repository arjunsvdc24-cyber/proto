// apps/web/src/lib/api-base.ts
// Resolves the API base URL correctly for both dev and production.
//
// Why this exists:
// - In dev, Vite proxies /api/* on port 1111 to the Fastify backend on :3010,
//   so VITE_API_URL is set to "http://localhost:1111" (same-origin).
// - In production on Vercel, the /api/* rewrite forwards to whatever
//   API_BASE_URL is configured. The frontend should call a same-origin
//   relative path (no VITE_API_URL needed), so the proxy handles routing.
//
// We treat any localhost/same-origin VITE_API_URL as "relative" so the SPA
// hits the local Vite proxy in dev and the Vercel proxy in prod without
// hardcoding an absolute origin.

const rawApiUrl = import.meta.env.VITE_API_URL as string | undefined;

function isLocalDevUrl(url: string): boolean {
  return (
    url.startsWith('http://localhost:') ||
    url.startsWith('https://localhost:') ||
    url.startsWith('http://127.0.0.1:')
  );
}

/**
 * Returns the base URL for API calls.
 * - '' (relative) in production — the browser calls `/api/...` and the
 *   Vercel rewrite forwards to the backend.
 * - The VITE_API_URL value if it's an absolute non-local URL.
 * - In dev, returns '' too, so we hit the local Vite proxy.
 */
export function getApiBase(): string {
  if (!rawApiUrl) return ''; // no env var → relative (works in both dev & prod)
  if (isLocalDevUrl(rawApiUrl)) return ''; // dev localhost → relative (Vite proxy)
  return rawApiUrl;
}

/**
 * Convenience: returns the absolute URL for an API path.
 *
 * Always returns a path that is /api/... prefixed unless the caller
 * already started with /api. The Vite dev proxy (vite.config.ts) and
 * the Vercel production rewrite both key on the /api prefix; without
 * it a request like `/companies` falls through to the SPA shell and
 * returns HTML, which then fails JSON.parse on the client.
 *
 * Callers can opt out of the prefix by passing `raw: true` for paths
 * that hit a different proxy (e.g. /auth/*, /persona/*, /workspace/*).
 */
export function apiUrl(path: string, opts: { raw?: boolean } = {}): string {
  const base = getApiBase();
  let finalPath = path;
  if (!opts.raw) {
    const already = path === '/api' || path.startsWith('/api/');
    if (!already) {
      finalPath = `/api${path.startsWith('/') ? path : `/${path}`}`;
    }
  }
  if (!base) return finalPath;
  return `${base}${finalPath.startsWith('/') ? finalPath : `/${finalPath}`}`;
}