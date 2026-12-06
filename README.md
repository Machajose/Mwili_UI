# Anatomy Atlas (starter)

A lightweight, open 3D anatomy atlas for students: rotate and zoom a model, click a structure for its name and description, take a quiz, work offline. Built with React + three.js + Vite. **Collects no personal data. No AI, no server, no database in this version.**

> **Status: working starter, not a finished atlas.** It ships with crude **placeholder shapes** (cylinders and spheres) so everything runs today. Real anatomy needs real models and lecturer-reviewed text. That is the work in `docs/`.

## 1. Run it (5 minutes)

Needs [Node.js](https://nodejs.org) 20.19 or newer (22 recommended).

```bash
npm install
npm run dev          # opens http://localhost:5173
npm test             # 19 automated checks
```

The demo models and data are already included, so `npm run dev` works straight away. If you ever delete `public/models`, rebuild them with `npm run setup:demo`.

Try: load a region on the left, click shapes, press **Isolate**, drag the **Slice**, switch to **Quiz**, then turn off your network and reload (loaded regions still open).

## 2. What to read next

| File | Why |
|---|---|
| `docs/ROADMAP.md` | The order to do things in, with what "done" means at each step |
| `docs/GETTING-REAL-MODELS.md` | Turning real Z-Anatomy / BodyParts3D models into regions (the hard part) |
| `docs/CONTENT-GUIDE.md` | Writing structure cards and the lecturer review process |
| `docs/LEGAL-AND-SAFETY.md` | Licences, Kenyan data protection, medical-accuracy safeguards, what NOT to do |
| `docs/DEPLOY.md` | Publishing for free, security headers, testing on a real phone |
| `docs/RESEARCH.md` | What I found about Easy Anat and other atlases, and what I could not verify |
| `docs/KNOWN-LIMITS.md` | The honest list of gaps and risks. Read before you promise anything to anyone |

## 3. How it works

```
raw/body.glb ──tools/build-models.mjs──▶ public/models/<region>.high|low.<hash>.glb  (meshopt-compressed)
data-src/region-map.json  (which structure goes in which region; licence exclusions)         └▶ public/data/regions.json
public/data/structures.json  (names, descriptions, review status)  ──▶ checked by tools/validate-content.mjs
React app loads regions on demand, picks structures by node name, runs the quiz from the same data.
```

Key safeguards built in (all tested): content-hashed model files so offline caches never go stale; `npm run build` refuses mismatched data; `npm run build:release` refuses placeholder models, a missing licence, `CHANGE-ME` config; every card shows **Draft** or **Reviewed by X**; Data-saver models; clear offline errors.

## 4. Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Check content, then build to `dist/` |
| `npm run build:release` | Same, but **strict** (use this to publish) |
| `npm run preview` | Serve `dist/` locally with the production security headers |
| `npm run models:inspect` | Report what is inside `raw/body.glb` |
| `npm run models:build` | Split + compress `raw/body.glb` into regions |
| `npm run content:skeleton` | Add empty cards for any new nodes (never overwrites your text) |
| `npm run content:validate[:release]` | Check data consistency |
| `npm test` | Unit + pipeline tests |

## 5. Project layout

`src/` app · `tools/` model and content pipeline · `data-src/` region map · `public/data/` generated + hand-written content · `public/models/` generated models · `tests/` · `docs/`
