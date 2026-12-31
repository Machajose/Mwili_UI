/**
 * Splits one full-body GLB into region GLBs (high + low quality), compresses them with meshopt,
 * writes content-hashed file names (so the offline cache can never serve a stale model), and
 * writes public/data/regions.json.
 *
 * Usage:
 *   node tools/build-models.mjs --input raw/body.glb --map data-src/region-map.json [--out public] [--low-ratio 0.35]
 *   Add --extra raw/extra.glb to replace or add parts (made by tools/make-extra-models.py; it wins over the same names in --input).
 *   Add --only id1,id2 to build just those regions and keep every other built region as it is.
 *
 * Input expectations (see docs/GETTING-REAL-MODELS.md):
 *   - one glTF node per anatomical structure, with a mesh, named after the structure
 *   - metres, +Y up, +Z anterior (patient faces +Z), +X = patient's left
 */
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { flatten, prune, meshopt, simplify, weld, dedup, mergeDocuments, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { slugify, uniqueName, shortHash, parseArgs } from './lib/util.mjs';
import * as THREE from 'three';

const args = parseArgs(process.argv.slice(2));
const input = args.input;
const extra = args.extra;
const mapPath = args.map || 'data-src/region-map.json';
const outRoot = args.out || 'public';
const lowRatio = Number(args['low-ratio'] ?? 0.35);
const liteRatio = Number(args['lite-ratio'] ?? 0.12); // the lightest tier: much coarser
const only = args.only ? String(args.only).split(',') : null;
const keepMaterials = !!args['keep-materials']; // by default materials are flattened
// --rotate "x,y,z" in degrees: fixes a body that exports facing the wrong way / lying down.
// Target orientation: +Y up (head), +Z anterior (face/chest), +X = patient's LEFT.
let rotation = null;
if (args.rotate) {
  const parts = String(args.rotate).split(',').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    console.error('--rotate expects three comma-separated degrees, e.g. --rotate "0,180,0"');
    process.exit(1);
  }
  rotation = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...parts.map((d) => (d * Math.PI) / 180), 'XYZ'));
}

if (!input || !existsSync(input)) {
  console.error(`Input GLB not found: ${input ?? '(missing --input)'}\nSee docs/GETTING-REAL-MODELS.md for how to export one from Blender.`);
  process.exit(1);
}
if (extra && !existsSync(extra)) {
  console.error(`Extra GLB not found: ${extra}. Make it with tools/make-extra-models.py (see specs/tech-stack.md).`);
  process.exit(1);
}
if (!(lowRatio > 0 && lowRatio <= 1)) {
  console.error('--low-ratio must be > 0 and <= 1');
  process.exit(1);
}

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

const map = JSON.parse(readFileSync(mapPath, 'utf8'));
const excludeRes = (map.excludeNodePatterns || []).map((p) => new RegExp(p));
const liteRes = (map.liteExcludePatterns || []).map((p) => new RegExp(p)); // thin structures left out of the lightest tier only
const regionDefs = [...map.regions].sort((a, b) => a.order - b.order);
const badOnly = (only ?? []).filter((id) => !regionDefs.some((r) => r.id === id));
if (badOnly.length) {
  console.error(`--only names regions that are not in the map: ${badOnly.join(', ')}`);
  process.exit(1);
}
for (const r of regionDefs) r._res = (r.patterns || []).map((p) => new RegExp(p));

/** Keep only base colour: drop textures and shiny-surface extensions (smaller, faster on phones). */
function flattenMaterials(doc) {
  for (const mat of doc.getRoot().listMaterials()) {
    for (const ext of mat.listExtensions()) mat.setExtension(ext.extensionName, null);
    mat.setBaseColorTexture(null).setMetallicRoughnessTexture(null).setNormalTexture(null).setOcclusionTexture(null).setEmissiveTexture(null);
    mat.setMetallicFactor(0).setRoughnessFactor(0.7).setEmissiveFactor([0, 0, 0]);
  }
  for (const ext of doc.getRoot().listExtensionsUsed()) {
    if (ext.extensionName.startsWith('KHR_materials_')) ext.dispose();
  }
}

/** Normalise + flatten a freshly-read document. Returns { doc, nodes: [{node, slug, orig}] } */
async function prepare() {
  let doc;
  try {
    doc = await io.read(input);
  } catch (e) {
    console.error(`Could not read ${input}: ${e.message}\nIf the file uses Draco compression, re-export it from Blender with Compression turned OFF (this pipeline applies its own meshopt compression).`);
    process.exit(1);
  }
  const extraSlugs = new Set();
  if (extra) {
    const more = await io.read(extra);
    for (const n of more.getRoot().listNodes()) if (n.getMesh()) extraSlugs.add(slugify(n.getName()));
    for (const n of doc.getRoot().listNodes()) if (n.getMesh() && extraSlugs.has(slugify(n.getName()))) n.setMesh(null);
    mergeDocuments(doc, more);
    const [scene, ...others] = doc.getRoot().listScenes();
    for (const o of others) {
      for (const child of o.listChildren()) scene.addChild(child);
      o.dispose();
    }
  }
  await doc.transform(flatten(), ...(extra ? [unpartition()] : []));
  if (rotation) {
    for (const node of doc.getRoot().listNodes()) {
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(...node.getTranslation()),
        new THREE.Quaternion(...node.getRotation()),
        new THREE.Vector3(...node.getScale())
      );
      m.premultiply(rotation);
      const t = new THREE.Vector3();
      const q = new THREE.Quaternion();
      const sc = new THREE.Vector3();
      m.decompose(t, q, sc);
      node.setTranslation(t.toArray()).setRotation(q.toArray()).setScale(sc.toArray());
    }
  }
  const used = new Set();
  const nodes = [];
  for (const node of doc.getRoot().listNodes()) {
    if (!node.getMesh()) continue;
    const orig = node.getName() || node.getMesh().getName() || 'unnamed';
    const slug = uniqueName(slugify(orig), used);
    node.setName(slug);
    node.setExtras({ ...(node.getExtras() || {}), orig_name: orig });
    nodes.push({ node, slug, orig, fromExtra: extraSlugs.has(slug) });
  }
  return { doc, nodes };
}

function regionOf(slug) {
  const hits = regionDefs.filter((r) => (r.nodes || []).includes(slug) || r._res.some((re) => re.test(slug)));
  return hits;
}

// Pass 1: classify
const probe = await prepare();
const excluded = [];
const assignment = new Map(); // slug -> region id
const unassigned = [];
const conflicts = [];
for (const { slug, orig, fromExtra } of probe.nodes) {
  if (!fromExtra && excludeRes.some((re) => re.test(slug))) {
    excluded.push({ node: slug, orig_name: orig, reason: 'matched excludeNodePatterns' });
    continue;
  }
  const hits = regionOf(slug);
  if (hits.length === 0) unassigned.push(slug);
  else if (hits.length > 1) conflicts.push({ node: slug, regions: hits.map((h) => h.id) });
  else assignment.set(slug, hits[0].id);
}
if (conflicts.length) {
  console.error('Nodes matched more than one region:', JSON.stringify(conflicts, null, 2));
  process.exit(1);
}
const wanted = new Set(regionDefs.flatMap((r) => r.nodes || []));
const present = new Set(probe.nodes.map((n) => n.slug));
const missingFromInput = [...wanted].filter((n) => !present.has(n));
if (missingFromInput.length) console.warn(`WARNING: region-map lists nodes that are not in the input GLB: ${missingFromInput.join(', ')}`);
if (unassigned.length) console.warn(`WARNING: ${unassigned.length} node(s) not assigned to any region (they will NOT appear in the app): ${unassigned.slice(0, 20).join(', ')}${unassigned.length > 20 ? ', ...' : ''}`);

// Pass 2: build each region
const modelsDir = join(outRoot, 'models');
const dataDir = join(outRoot, 'data');
mkdirSync(modelsDir, { recursive: true });
mkdirSync(dataDir, { recursive: true });
const keepFiles = new Set();
const outRegions = [];
if (only) {
  const built = JSON.parse(readFileSync(join(dataDir, 'regions.json'), 'utf8')).regions.filter((r) => !only.includes(r.id));
  outRegions.push(...built);
  for (const r of built) for (const f of Object.values(r.files)) keepFiles.add(f.path.replace('models/', ''));
}

for (const r of regionDefs) {
  if (only && !only.includes(r.id)) continue;
  const members = [...assignment.entries()].filter(([, rid]) => rid === r.id).map(([slug]) => slug);
  if (members.length === 0) {
    console.warn(`Region "${r.id}" has no nodes in this input; skipped.`);
    continue;
  }
  const files = {};
  const liteOmitted = r.liteKeepAll ? [] : members.filter((slug) => liteRes.some((re) => re.test(slug))).sort();
  for (const quality of ['high', 'low', 'lite']) {
    const { doc, nodes } = await prepare();
    for (const { node, slug } of nodes) {
      if (!members.includes(slug) || (quality === 'lite' && liteOmitted.includes(slug))) node.dispose();
    }
    const steps = keepMaterials ? [prune()] : [flattenMaterials, dedup({ propertyTypes: [PropertyType.MATERIAL] }), prune()];
    if (quality === 'high' && r.highRatio) steps.push(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: r.highRatio, error: 0.001 }));
    if (quality === 'low') steps.push(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: r.lowRatio ?? lowRatio, error: 0.01 }));
    if (quality === 'lite') steps.push(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: r.liteRatio ?? liteRatio, error: 0.02 }));
    steps.push(meshopt({ encoder: MeshoptEncoder, level: quality === 'high' ? 'medium' : 'high' }));
    await doc.transform(...steps);
    const bytes = await io.writeBinary(doc);
    const name = `${r.id}.${quality}.${shortHash(bytes)}.glb`;
    writeFileSync(join(modelsDir, name), bytes);
    keepFiles.add(name);
    files[quality] = { path: `models/${name}`, bytes: bytes.length };
  }
  outRegions.push({
    id: r.id,
    label: r.label,
    order: r.order,
    placeholder: !!r.placeholder,
    nodes: members.sort(),
    liteOmitted,
    files,
  });
  console.log(`${r.id}: ${members.length} structures, high ${(files.high.bytes / 1024).toFixed(1)} KB, low ${(files.low.bytes / 1024).toFixed(1)} KB, lite ${(files.lite.bytes / 1024).toFixed(1)} KB (${liteOmitted.length} thin structures left out of lite)`);
}

outRegions.sort((a, b) => a.order - b.order);
if (only) {
  // regions that are planned but not built yet still count as unassigned
  const built = new Set(outRegions.flatMap((r) => r.nodes));
  unassigned.push(...[...assignment.keys()].filter((n) => !built.has(n)));
}

// remove stale generated models (only files that look like ours)
for (const f of readdirSync(modelsDir)) {
  if (/\.(high|low|lite)\.[0-9a-f]{8}\.glb$/.test(f) && !keepFiles.has(f)) unlinkSync(join(modelsDir, f));
}

writeFileSync(
  join(dataDir, 'regions.json'),
  JSON.stringify({ schema: 1, regions: outRegions, excluded, unassigned }, null, 2) + '\n'
);
console.log(`Wrote ${join(dataDir, 'regions.json')} (${outRegions.length} regions, ${excluded.length} excluded, ${unassigned.length} unassigned).`);