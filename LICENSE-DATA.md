# Licence for models and anatomical content

Covers: `public/models/**`, `public/data/**`, `data-src/**`, and any text describing anatomy.

**Licence: Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)**
Full legal text: https://creativecommons.org/licenses/by-sa/4.0/legalcode

Why: the real 3D models are derived from **Z-Anatomy**, which is CC BY-SA 4.0 (and in turn from BodyParts3D). ShareAlike means anything you derive from those models (splitting, compressing, renaming, simplifying) must be released under the same licence, with credit and a note that you changed it. The author's own demo placeholder shapes and sample text are released under the same licence for simplicity.

What this means in practice (plain-language summary, not legal advice):
- You may use, share and adapt the content, including in a free student app, if you keep the credit in `ATTRIBUTION.md` / the About page and say you made changes.
- Anyone who adapts your processed model files must also share them under CC BY-SA 4.0.
- The app's source code is MIT-licensed and kept separate from this content. If you plan to sell the product, take legal advice on how ShareAlike applies to a combined work first.
- **Some reference models inside Z-Anatomy carry stricter licences** (for example some are non-commercial). Check Z-Anatomy's own licence notes, and put those node names in `excludeNodePatterns` in `data-src/region-map.json` so they are dropped from every build. See docs/LEGAL-AND-SAFETY.md.
