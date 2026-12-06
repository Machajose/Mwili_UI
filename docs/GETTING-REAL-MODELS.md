# Getting real anatomy models in (the hard part)

> **Honesty note:** my build environment could not download Z-Anatomy or open Blender files, so I tested the pipeline only on synthetic GLBs that mimic a Blender export (nested groups, dotted and spaced names, awkward transforms). The Blender steps below follow Blender's documented glTF exporter and the Z-Anatomy / Open 3D Model project notes, but **expect to adjust them**. Budget a weekend for the first successful import.

## The sources (all openly licensed, check current terms before use)
| Source | What | Licence (as I found it) |
|---|---|---|
| **Z-Anatomy** (github.com/Z-Anatomy, z-anatomy.com) | Whole-body labelled models (about 4,400 structures), Blender and other formats | CC BY-SA 4.0. **Some bundled reference models have non-commercial licences.** Check its licence notes. |
| **BodyParts3D** (lifesciencedb.jp/bp3d) | The underlying open dataset, OBJ files named by FMA ID | Currently stated as CC BY 4.0 (older releases CC BY-SA 2.1 JP). Verify on its page. |
| **Open 3D Model for Education** (caskanatomy.info / anatomytool.org) | Models + a web viewer, built on Z-Anatomy | CC BY-SA family |

Easy Anat itself states its models come from Z-Anatomy / BodyParts3D. You are going to the same open source, not copying them.

## Step A: get the source model
Download the Z-Anatomy Blender model (see the Z-Anatomy GitHub org README for the current file and link) and install **Blender** (free).

## Step B: clean up in Blender
1. Hide or delete everything that is not an anatomical mesh: labels, leader lines, helper empties, skins/backgrounds. (The pipeline ignores nodes without meshes, but extra meshes will inflate the file.)
2. **Apply all transforms** (Object → Apply → All Transforms) so positions are real.
3. Orientation target: **+Y up (head), +Z toward the front of the body, +X = patient's left, 1 unit = 1 metre.** Blender is Z-up; the glTF exporter's "+Y Up" option converts this. If the body comes out lying down or facing backwards, don't fix by hand, use `--rotate "x,y,z"` (degrees) in `models:build`.
4. Keep each anatomical structure as one named object. Names become IDs.
5. Check licences: identify any objects from non-commercial reference models and note their names.

## Step C: export
File → Export → glTF 2.0 (.glb). Format **GLB**; **Compression OFF** (do not use Draco: the pipeline applies meshopt and cannot read Draco); Include: Selected Objects or visible only; Apply Modifiers ON; Normals ON; Materials ON; no animations. Save as `raw/body.glb`. A whole body can be hundreds of MB: that is fine, it only lives on your computer.

## Step D: inspect, then define regions
```bash
npm run models:inspect          # counts nodes and triangles; writes raw/node-names.txt (slug, original name, triangles)
```
Check the printed size: the tallest axis should be Y. Open `raw/node-names.txt`, then edit `data-src/region-map.json`: one entry per region, use `nodes` (exact slugs) and/or `patterns` (regex on slugs, e.g. `"^(humerus|radius|ulna)_[rl]$"`). A node may belong to only ONE region (the build fails otherwise). Set `"placeholder": false`. Put licence-restricted nodes in `excludeNodePatterns`.

## Step E: build
```bash
# big files need more memory:
NODE_OPTIONS=--max-old-space-size=8192 npm run models:build
```
Read the output: it lists excluded and **unassigned** nodes (unassigned nodes will NOT appear in the app). Then:
```bash
npm run content:skeleton        # stub cards for new nodes
npm run content:validate
npm run dev
```
Remove the demo regions from `region-map.json` and delete the demo entries from `structures.json` when your real ones are in.

## Things that will bite you (known)
- **Duplicate or odd names** in the source: the pipeline makes them unique (`_2`), but check `raw/node-names.txt` and fix real duplicates by renaming in Blender.
- **Low-quality (Data-saver) models** simplify thin structures (nerves, vessels, small muscles) and can break them. Check each region's `.low` file visually; raise `lowRatio` per region in `region-map.json` if needed.
- **Build time/memory:** the tool re-reads the source for every region and quality. Fine for a few regions; slow for 30+. Optimising it is a known to-do.
- **Textures:** if your source has image textures, they inflate files. Prefer flat colours per system.
- **Far-from-origin models:** if the body is very far from the origin, the view may start oddly; re-centre in Blender.
