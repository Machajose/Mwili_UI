# Mwili: tech stack and rules

## Stack
- React 19, Vite 8, three.js, plain CSS
- Models: Z-Anatomy, processed by tools/build-models.mjs (high, low and lite GLB per region)
- Tests: node --test. Model check: gltf-validator (not in the repo yet)
- Hosting: Vercel, from GitHub (Machajose/Mwili_UI)

## Rules
1. No backend and no accounts.
2. Must work on mid-range phones and slow data. New features load only when needed.
3. Never commit raw/body.glb.
4. Credit Z-Anatomy and BodyParts3D (CC BY-SA). Do not ship non-commercial (CC BY-NC) parts.
5. Security headers must be set in vercel.json (Vercel ignores public/_headers).

## Before merging any change
- npm test
- npm run build
- npm run models:check (when models changed, once added)
- Open it on a real phone
