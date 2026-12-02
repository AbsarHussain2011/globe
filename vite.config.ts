import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));

// Frontend lives in /client, builds to dist/public (served by the Node server).
export default defineConfig({
  root: 'client',
  css: { postcss: root }, // picks up postcss.config.js (Tailwind) from project root
  server: { port: 5173, proxy: { '/api': 'http://localhost:3000' } },
  build: { outDir: '../dist/public', emptyOutDir: true, chunkSizeWarningLimit: 1500 },
});
