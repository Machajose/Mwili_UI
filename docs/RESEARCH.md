# Research notes (what I looked at, what I found, what I could not verify)

## How I studied Easy Anat
I read its public pages and menus (home and "à propos"). I did **not** decompile or reverse-engineer its code, deliberately: the site gives no open-source licence, and anything I extracted could not legally be reused. What I could learn from public descriptions was enough: **features** are not protected, only their code and content are.

What it offers (public descriptions): free 3D anatomy (rotate, isolate, structure cards, muscle insertions, sections), annotated CT/MRI and Visible Human slices, movement views, tiered quizzes (path, free, time trial, daily), pathologies and plates sections. Made by a French radiology resident (Robin Rigaudeau), tied to the EDN Pro exam-prep company; in French. Says its 3D data derive from Z-Anatomy / BodyParts3D (CC BY-SA 4.0).
**Not verified:** its page weight, how it loads/caches models, what is inside Pathologies and Plates, its internal tech stack.

## Comparable open projects (where I read their public README or pages)
- **BodyVista** (FreedomIntelligence): open, multilingual 3D anatomy and physiology with quizzes, built on Z-Anatomy. Notes some non-commercial exceptions in its catalogue.
- **Open Anatomy Explorer / OPANEX** (Ghent University): open atlas with student and instructor interfaces.
- **Open 3D Model for Education** (caskanatomy.info, anatomytool.org): models and viewer built on Z-Anatomy.
- **3D Anatomy Atlas** (Three.js community): about 4,450 structures, region-chunked downloads (about 21 to 55 MB).
Worth forking or comparing before you build further: BodyVista and OPANEX in particular. This starter is smaller and deliberately simple so you can understand all of it.

## Technical choices and why
- **three.js + GLB + meshopt** (compressed, fast to decode, small downloads); regions load on demand; Data-saver copies.
- **Render on demand** (no continuous animation loop) so phones do not drain battery.
- **Hash-named files + cache-first service worker** so offline works and updates never serve a stale model.
- **No backend** in v0.1: nothing to hack, nothing to host, nothing to register with the data regulator.
- **Visible Human / CT/MRI:** I found conflicting statements on its terms (NLM terms vs data catalogue licence labels). Deliberately left out of v0.1.

## Not verified at all
Real Z-Anatomy import (see GETTING-REAL-MODELS), Safari/iOS, real low-end phone performance, the GitHub Actions workflow, current licence wording of each source on the day you download.
