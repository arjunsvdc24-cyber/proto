import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    host: '0.0.0.0',
    // When the web shell (Vite dev server on :5173) proxies /workspace/*
    // through, the request's Host header becomes the proxy's host
    // (e.g. "localhost" or "workspace-editor"). Allow both.
    allowedHosts: ['localhost', 'workspace-editor', 'dreamclerk-workspace-editor'],
    headers: {
      // Allow iframe embedding from the web shell
      'X-Frame-Options': 'ALLOWALL',
    },
  },
});
