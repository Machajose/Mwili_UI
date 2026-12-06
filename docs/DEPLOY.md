# Publishing

Before anything: edit `src/config.js` (contact e-mail), `LICENSE` (your name), `ATTRIBUTION.md`, then `npm run build:release`. It will refuse until placeholders are gone, which is the point. For a clearly-labelled DEMO deploy set `ALLOW_PLACEHOLDER=1` (the app shows a DEMO banner).

## Easiest free options
- **Cloudflare Pages or Netlify:** connect the GitHub repo. Build command `npm run build:release`, output `dist`. They read `public/_headers` (security + caching headers) automatically.
- **GitHub Pages:** push to GitHub, enable Pages (source: GitHub Actions). `.github/workflows/deploy.yml` is provided but **untested**; it builds with `VITE_BASE=/<repo-name>/`. GitHub Pages cannot send custom headers, so `_headers` has no effect there (still works, slightly less hardened).
- Do **not** commit huge raw models (GitHub limit 100 MB per file); `.gitignore` already excludes `raw/*`.

## Test like a student, not like a developer
1. `npm run build && npm run preview`, open on your phone via your computer's network address.
2. Chrome DevTools → Network → throttle to "Slow 4G" / "3G". Time a region load.
3. Test on a cheap Android phone, in Chrome AND Firefox, and on an iPhone/Safari if any classmate has one (I could not test Safari).
4. Turn on airplane mode after loading a region; reload; it should still open.

## After changing models or content
Models get new hashed file names automatically. If you change the app shell and students see stale pages, bump `VERSION` in `public/sw.js`.
