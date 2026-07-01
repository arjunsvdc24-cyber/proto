import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// Where the Fastify API lives.
//
// In the bundled dev image (Docker), the web container's vite must reach the
// API container over the Docker network — localhost inside the web container
// is *itself*, not the host, so `localhost:4000` is unreachable from there.
// Use the compose service hostname (`dreamclerk-api`) for the in-container
// case. For native-host dev (running `pnpm --filter @dreanclerk/web dev`
// straight on the host), set VITE_API_TARGET=http://localhost:4000 in .env.
const API_TARGET = process.env.VITE_API_TARGET || 'http://dreamclerk-api:4000';
const PERSONA_TARGET = process.env.VITE_PERSONA_TARGET || 'http://persona-runtime:3001';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    // CMD in the Dockerfile overrides this to 5173 in the bundled image.
    // Keep 5173 as the canonical default for both native-host and container.
    port: 5173,
    host: '0.0.0.0',
    strictPort: true,
    proxy: {
      // Main API — single canonical prefix.
      // All web→API calls MUST use /api/* so the Vite dev proxy can route
      // them; bare prefixes like /companies are reserved for SPA routes.
      '/api': {
        target: API_TARGET,
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api/, ''),
      },
      // Auth routes (Fastify, mounted at /auth). LoginPage + AuthProvider
      // hit `${AUTH_BASE}/login` (relative — see auth-context.tsx). Without this
      // proxy Vite would serve the SPA shell for /auth/login, and the dev sign-in
      // button would never reach the API. The dc_refresh/dc_state cookies are
      // set with Path=/auth so they travel back on the same-origin request.
      //
      // Unlike /api, the /auth prefix is preserved — the API mounts auth at
      // `prefix: '/auth'` (server.ts:66), so the full path /auth/login is
      // what the API expects. No rewrite.
      '/auth': {
        target: API_TARGET,
        changeOrigin: true,
      },
      // Persona runtime (Fastify on :3001) — used by AI review endpoints
      '/persona': {
        target: PERSONA_TARGET,
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/persona/, ''),
      },
      // Workspace editor static assets (Vite on :5174) — Monaco + workspace UI
      '/workspace': {
        target: process.env.VITE_WORKSPACE_TARGET || 'http://workspace-editor:5174',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/workspace/, ''),
      },
      // Terminal WebSocket — proxied to the Fastify backend
      '/api/terminal': {
        target: API_TARGET,
        changeOrigin: true,
        ws: true,
        rewrite: (p) => p.replace(/^\/api/, ''),
      },
    },
  },
});
