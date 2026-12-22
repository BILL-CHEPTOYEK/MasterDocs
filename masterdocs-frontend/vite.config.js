import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { copyFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { TOOL_PATHS } from './src/lib/tools.js';

// Render serves a static site file by file, so a direct browser hit on /merge
// looks for dist/merge/index.html and 404s if it is not there. Emitting a copy
// of index.html per route makes deep links resolve to a real file, and React
// Router takes over from there.
//
// Routes come from src/lib/tools.js — the same list the router and navbar use —
// so a new tool cannot be left without a deep-linkable entry point.
const clientRoutes = TOOL_PATHS.map((path) => path.replace(/^\//, ''));

function spaFallback() {
  let outDir;
  return {
    name: 'spa-fallback',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const source = resolve(outDir, 'index.html');
      for (const route of clientRoutes) {
        const dir = resolve(outDir, route);
        mkdirSync(dir, { recursive: true });
        copyFileSync(source, resolve(dir, 'index.html'));
      }
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), spaFallback()],
  server: {
    port: 5173,
  },
  build: {
    rollupOptions: {
      input: {
        main: './index.html',
      },
    },
  },
  publicDir: 'public',
});
