# Known limits and risks (read this)

You asked for "no loopholes". Nobody can honestly promise zero. Here is exactly what is covered and what is not.

## Verified by automated tests (19 unit/pipeline + browser checks)
Quiz logic; name safety (three.js strips characters from names; the pipeline normalises them); region files are compressed, keep names and **world positions** after flattening; content hashing; release blocking; load, click-picking, hide, isolate, slice, search, quiz, offline reopen, offline error and recovery; no console errors; strict security headers (CSP incl. WebAssembly) work; dev mode (React StrictMode) and a 390 px phone layout.

## Not verified (you must test)
1. **Real anatomy models.** Never run on real Z-Anatomy data (see GETTING-REAL-MODELS). Region splitting and names are tested on synthetic files only.
2. **Real devices:** my tests ran in desktop Chrome with software rendering. Safari/iOS, Firefox, low-RAM Android and real mobile-data speed are untested. Big regions could crash a 2 GB phone: keep regions small and use Data saver.
3. **GitHub Actions deploy** is untested.
4. **Accuracy of every description**: they are drafts. Nothing is reviewed.
5. **Accessibility:** keyboard use, labels and contrast were designed in but not audited; the 3D view itself is not screen-reader friendly (the structure list is the alternative).

## Design limits (by choice, v0.1)
- Click picking checks every mesh: fine for a region, slow if you load the whole body at once.
- The service worker never deletes old model versions (bump `VERSION` in `public/sw.js` to clear).
- Build tool re-reads the source per region, slow for very large bodies.
- The slice is a simple plane, not real cross-section imaging.
- Single language (English). No accounts, no cloud sync.
- Left/right and layers rely entirely on the source model being correct.

## Biggest risk to the project
Not the code: it is **content accuracy and keeping a lecturer involved.** Get Step 0 of the roadmap done first.
