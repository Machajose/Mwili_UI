# Mwili: tech stack and rules

## Stack
- React 19, Vite 8, three.js, plain CSS
- Models: Z-Anatomy, processed by tools/build-models.mjs (high, low and lite GLB per region)
- Parts that Z-Anatomy lacks or mislabels: tools/make-extra-models.py (Blender) makes raw/extra.glb, which wins over raw/body.glb
- Muscle attachment areas: made from Z-Anatomy's own markers by tools/build-attachments.mjs, one file
  (about 250 KB) downloaded the first time a student opens Attachments
- Blood's journey: src/lib/circulation.js says which vessel flows into which. When a vessel is added to a region,
  add it there too: tests/circulation.test.mjs fails if a vessel is missing or a route has a hole in 3D
- Search: src/lib/search.js, in the browser, over every structure (built regions only)
- Tests: node --test. Model check: gltf-validator (npm run models:check)
- Hosting: Vercel, from GitHub (Machajose/Mwili_UI)

## Rules
1. No backend and no accounts.
2. Must work on mid-range phones and slow data. New features load only when needed.
3. Never commit anything in raw/ (body.glb, extra.glb, sources). Keep a backup: Z-Anatomy versions from 2027 on are
   non-commercial, so the copy in raw/sources (2026-12-31, CC BY-SA 4.0) cannot be replaced by a newer one.
4. Credit Z-Anatomy and BodyParts3D (CC BY-SA). Do not ship non-commercial (CC BY-NC) parts.
5. Security headers must be set in vercel.json (Vercel ignores public/_headers).
6. On a phone the 3D model gets most of the screen; panels slide over it and can be closed.
7. Say the download size before a student downloads anything. (Exception: in high quality, opening Supply or
   Attachments fetches the missing parts by itself, so a route is never left half drawn.)
8. Be honest about gaps. If a small branch is not in the model, light the vessel it comes from and say so
   ("gives the masseteric artery"). A branch the app draws itself is dashed,
   named as drawn in the legend, and never longer than 6 cm. If a marker contradicts the textbooks, leave it out.

## Rebuilding models (needs raw/body.glb and raw/extra.glb)
0. Only when tools/make-extra-models.py changed: unzip raw/sources/Z-Anatomy-2026-12-31.zip, then
   `blender -b --factory-startup --disable-autoexec <Startup.blend> --python tools/make-extra-models.py -- raw/sources/bodyparts3d raw/extra.glb`
1. `npm run models:build` for all regions, or add `-- --only id1,id2` to rebuild some and keep the rest
2. `npm run content:skeleton` (structure list, and which nerves and vessels supply what)
3. `npm run models:attachments` (muscle attachment areas)

## Before merging any change
- npm test
- npm run build
- npm run models:check (when models changed)
- Open it on a real phone
