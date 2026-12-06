/**
 * Prints what is inside a GLB so you can plan region-map.json and licence exclusions.
 *   node tools/inspect-glb.mjs raw/body.glb
 * Also writes raw/node-names.txt (one slug per line, with original name and triangle count).
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { flatten, getBounds } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import { writeFileSync, mkdirSync } from 'node:fs';
import { slugify, uniqueName } from './lib/util.mjs';

const file = process.argv[2];
if (!file) {
  console.error('Usage: node tools/inspect-glb.mjs <file.glb>');
  process.exit(1);
}
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(file);
await doc.transform(flatten());
const used = new Set();
const rows = [];
let tris = 0;
for (const node of doc.getRoot().listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  let t = 0;
  for (const p of mesh.listPrimitives()) t += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
  tris += t;
  const orig = node.getName() || mesh.getName() || 'unnamed';
  rows.push({ slug: uniqueName(slugify(orig), used), orig, tris: Math.round(t) });
}
const b = getBounds(doc.getRoot().listScenes()[0]);
const size = b.max.map((v, i) => (v - b.min[i]).toFixed(3));
console.log(`Mesh nodes: ${rows.length}`);
console.log(`Triangles:  ${Math.round(tris).toLocaleString()}`);
console.log(`Size (x,y,z): ${size.join(' x ')}   <- the tallest axis should be Y; the chest should face +Z`);
console.log(`Extensions used: ${doc.getRoot().listExtensionsUsed().map((e) => e.extensionName).join(', ') || 'none'}`);
console.log('\nHeaviest 15 nodes:');
for (const r of [...rows].sort((a, c) => c.tris - a.tris).slice(0, 15)) console.log(`  ${String(r.tris).padStart(8)}  ${r.slug}  (${r.orig})`);
mkdirSync('raw', { recursive: true });
writeFileSync('raw/node-names.txt', rows.map((r) => `${r.slug}\t${r.orig}\t${r.tris}`).join('\n') + '\n');
console.log('\nWrote raw/node-names.txt (slug, original name, triangles).');
