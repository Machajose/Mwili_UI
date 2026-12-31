/**
 * Builds the muscle attachment patches (origin and insertion areas) from Z-Anatomy's own marker meshes.
 *
 * Usage: node tools/build-attachments.mjs [--input raw/body.glb]     (run after models:build)
 * Writes public/models/attachments.<hash>.json (the shapes) and public/data/attachments.json:
 *   { path, bytes, sites: { muscleId: { origin: [mesh], insertion: [mesh], originBones: [ids], insertionBones: [ids] } } }
 *
 * In the source, "Temporalis muscle.o1l" is an origin area and "Temporalis muscle.el" an end (insertion) area.
 * The names are not fully reliable, so side comes from the position and the bone from measuring the distance.
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { flatten } from '@gltf-transform/functions';
import { gzipSync } from 'node:zlib';
import { readFileSync, writeFileSync, readdirSync, unlinkSync } from 'node:fs';
import { inferSystem } from '../src/lib/systems.js';
import { Box3, Matrix4, Triangle, Vector3 } from 'three';
import { slugify, uniqueName, shortHash, parseArgs } from './lib/util.mjs';
import { isFlipped, isIgnored, patchNamesFor } from './lib/attachments.mjs';

const args = parseArgs(process.argv.slice(2));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(args.input || 'raw/body.glb');
await doc.transform(flatten());

const { regions } = JSON.parse(readFileSync('public/data/regions.json', 'utf8'));
const built = regions.flatMap((r) => r.nodes);
const isBone = new Set(built.filter((n) => inferSystem(n) === 'Skeletal'));

/** A node's world-space vertices and triangles. */
function shape(node) {
  const m = new Matrix4().fromArray(node.getWorldMatrix());
  const pts = [];
  const tris = [];
  for (const prim of node.getMesh().listPrimitives()) {
    const pos = prim.getAttribute('POSITION');
    const start = pts.length;
    for (let i = 0; i < pos.getCount(); i++) pts.push(new Vector3(...pos.getElement(i, [])).applyMatrix4(m));
    const idx = prim.getIndices();
    const at = (i) => pts[start + (idx ? idx.getScalar(i) : i)];
    for (let i = 0; i < (idx ? idx.getCount() : pos.getCount()); i += 3) tris.push(new Triangle(at(i), at(i + 1), at(i + 2)));
  }
  return { pts, tris };
}

const used = new Set();
const bones = [];
const patches = new Map(); // "temporalis_muscle|o|l" -> [{ name, node, pts }]
for (const node of doc.getRoot().listNodes()) {
  if (!node.getMesh()) continue;
  const slug = uniqueName(slugify(node.getName() || node.getMesh().getName()), used);
  const m = slug.match(/^(.+)_([oe])(\d*)[lr]$/);
  if (m && isIgnored(m[1], m[2] + m[3])) node.dispose();
  else if (m) {
    const { pts } = shape(node);
    const x = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const end = isFlipped(m[1], m[2] + m[3]) ? { o: 'e', e: 'o' }[m[2]] : m[2];
    const key = `${m[1]}|${end}|${x > 0 ? 'l' : 'r'}`; // +X is the patient's left
    if (!patches.has(key)) patches.set(key, []);
    patches.get(key).push({ name: slug, node, pts });
  } else {
    if (isBone.has(slug)) {
      const { pts, tris } = shape(node);
      bones.push({ id: slug, tris, box: new Box3().setFromPoints(pts) });
    }
    node.dispose();
  }
}

const REACH = 0.012; // a patch more than 12 mm from every bone belongs to a bone that is not in the atlas
/** The bone a patch lies on: smallest average distance from a sample of the patch to the bone's surface. */
function boneOf(pts) {
  const sample = pts.filter((_, i) => i % Math.ceil(pts.length / 8) === 0);
  const near = new Vector3();
  let best = { id: '', d: REACH };
  for (const b of bones) {
    if (sample.some((p) => b.box.distanceToPoint(p) > REACH * 3)) continue;
    let sum = 0;
    for (const p of sample) {
      let d = Infinity;
      for (const t of b.tris) d = Math.min(d, t.closestPointToPoint(p, near).distanceToSquared(p));
      sum += Math.sqrt(d);
      if (sum / sample.length > best.d) break;
    }
    if (sum / sample.length < best.d) best = { id: b.id, d: sum / sample.length };
  }
  return best.id;
}

const sites = {};
const keep = new Set();
const boneCache = new Map();
for (const id of built.filter((n) => inferSystem(n) === 'Muscular')) {
  const side = (id.match(/_([lr])$/) || [])[1];
  if (!side) continue;
  const names = patchNamesFor(id.replace(/_[lr]$/, ''));
  const get = (list) => list.flatMap(([base, end]) => patches.get(`${base}|${end}|${side}`) ?? []);
  const origin = get(names.origin);
  const insertion = get(names.insertion);
  if (!origin.length && !insertion.length) continue;
  const bonesOf = (list) => {
    for (const p of list) {
      keep.add(p.name);
      if (!boneCache.has(p.name)) boneCache.set(p.name, boneOf(p.pts));
    }
    return [...new Set(list.map((p) => boneCache.get(p.name)).filter(Boolean))].sort();
  };
  sites[id] = { origin: origin.map((p) => p.name), insertion: insertion.map((p) => p.name), originBones: bonesOf(origin), insertionBones: bonesOf(insertion) };
}
// Plain JSON instead of GLB: for hundreds of tiny shapes the GLB headers were bigger than the shapes, and hosts compress JSON.
const UNIT = 0.0002; // positions are whole numbers of 0.2 mm, relative to the first point
const shapes = {};
for (const list of patches.values()) {
  for (const { name, node, pts } of list) {
    if (!keep.has(name)) continue;
    const seen = new Map();
    const at = pts[0].toArray().map((v) => Math.round(v / UNIT));
    const p = [];
    const remap = pts.map((v) => {
      const q = v.toArray().map((c, k) => Math.round(c / UNIT) - at[k]);
      const key = q.join();
      if (!seen.has(key)) {
        seen.set(key, p.length / 3);
        p.push(...q);
      }
      return seen.get(key);
    });
    const i = [];
    let start = 0;
    for (const prim of node.getMesh().listPrimitives()) {
      const idx = prim.getIndices();
      const n = prim.getAttribute('POSITION').getCount();
      for (let k = 0; k < (idx ? idx.getCount() : n); k++) i.push(remap[start + (idx ? idx.getScalar(k) : k)]);
      start += n;
    }
    shapes[name] = { at, p, i };
  }
}
const text = JSON.stringify({ unit: UNIT, shapes });
const path = `models/attachments.${shortHash(text)}.json`;
for (const f of readdirSync('public/models')) if (/^attachments\.[0-9a-f]{8}\.json$/.test(f)) unlinkSync(`public/models/${f}`);
writeFileSync(`public/${path}`, text);
const bytes = gzipSync(text).length; // what a phone downloads
writeFileSync('public/data/attachments.json', JSON.stringify({ schema: 1, path, bytes, sites }) + '\n');
console.log(`${Object.keys(sites).length} muscles, ${keep.size} patches, ${(text.length / 1024).toFixed(0)} KB, ${(bytes / 1024).toFixed(0)} KB compressed`);
if (args.report) {
  for (const [id, s] of Object.entries(sites)) {
    if (!id.endsWith('_l')) continue;
    const f = (l) => l.map((n) => `${n.match(/[oe]\d*[lr]$/)[0]}:${boneCache.get(n) || '?'}`).join(' ');
    console.log(`${id} | O ${f(s.origin)} | I ${f(s.insertion)}`);
  }
  console.log('NO PATCH:', built.filter((n) => inferSystem(n) === 'Muscular' && !/_r$/.test(n) && !sites[n]).join(' '));
}
