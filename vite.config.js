import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';

// Reuse public/_headers (the global /* block) for `npm run preview`, so you test with the same security headers production uses.
function previewHeaders() {
  try {
    const block = readFileSync('public/_headers', 'utf8').split(/\n\s*\n/)[0].split('\n').slice(1);
    return Object.fromEntries(block.map((l) => l.trim()).filter(Boolean).map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]));
  } catch {
    return {};
  }
}

// VITE_BASE lets you deploy under a sub-path, e.g. GitHub Pages: /my-repo/
// Must start and end with a slash. Default "/" works for Cloudflare Pages, Netlify, Vercel, custom domains.
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
  preview: { headers: previewHeaders() },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 900, // three.js is large; this is expected
  },
});
