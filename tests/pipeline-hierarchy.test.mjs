import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';

// Builds a GLB shaped like a real Blender export: nested empties with transforms, dotted/spaced names.
function realisticDoc() {
  const doc = new Document();
  const buf = doc.createBuffer();
  const scene = doc.createScene('s');
  const mat = doc.createMaterial('m');
  const mk = (name) => {
    const g = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    const pos = doc.createAccessor().setType('VEC3').setArray(new Float32Array(g.attributes.position.array)).setBuffer(buf);
    const nrm = doc.createAccessor().setType('VEC3').setArray(new Float32Array(g.attributes.normal.array)).setBuffer(buf);
    const idx = doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(g.index.array)).setBuffer(buf);
    const prim = doc.createPrimitive().setAttribute('POSITION', pos).setAttribute('NORMAL', nrm).setIndices(idx).setMaterial(mat);
    return doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim));
  };
  const skeleton = doc.createNode('Skeletal system').setTranslation([0, 1, 0]);
  const arm = doc.createNode('Arm bones').setTranslation([0.5, 0, 0]);
  skeleton.addChild(arm);
  arm.addChild(mk('Humerus.r'));
  arm.addChild(mk('Humerus.l').setTranslation([0.2, 0, 0]));
  arm.addChild(mk('Kidney cortex')); // pretend this one is NC-licensed
  arm.addChild(mk('Mystery bone')); // not in any region
  scene.addChild(skeleton);
  return doc;
}

test('nested, awkwardly-named export: names cleaned, positions kept, exclusions and unassigned reported', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'atlas-'));
  const input = join(dir, 'in.glb');
  await new NodeIO().write(input, realisticDoc());
  writeFileSync(
    join(dir, 'map.json'),
    JSON.stringify({
      excludeNodePatterns: ['^kidney'],
      regions: [{ id: 'arm', label: 'Arm', order: 1, placeholder: false, nodes: ['humerus_r', 'humerus_l'], patterns: [] }],
    })
  );
  execFileSync('node', ['tools/build-models.mjs', '--input', input, '--map', join(dir, 'map.json'), '--out', join(dir, 'out')], { stdio: 'pipe' });

  const regions = JSON.parse(readFileSync(join(dir, 'out/data/regions.json'), 'utf8'));
  assert.deepEqual(regions.regions[0].nodes, ['humerus_l', 'humerus_r']);
  assert.deepEqual(regions.excluded.map((e) => e.node), ['kidney_cortex']);
  assert.deepEqual(regions.unassigned, ['mystery_bone']);

  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(join(dir, 'out', regions.regions[0].files.high.path));
  const names = doc.getRoot().listNodes().filter((n) => n.getMesh()).map((n) => n.getName()).sort();
  assert.deepEqual(names, ['humerus_l', 'humerus_r']);
  // world position must survive flatten + quantize + compression: parent y=1, arm x=0.5, humerus_l x+0.2
  const b = getBounds(doc.getRoot().listScenes()[0]);
  const cy = (b.min[1] + b.max[1]) / 2;
  const cx = (b.min[0] + b.max[0]) / 2;
  assert.ok(Math.abs(cy - 1) < 0.01, `center y should be ~1, got ${cy}`);
  assert.ok(Math.abs(cx - 0.6) < 0.01, `center x should be ~0.6, got ${cx}`);
  // original names are kept for traceability
  const orig = doc.getRoot().listNodes().filter((n) => n.getMesh()).map((n) => n.getExtras().orig_name).sort();
  assert.deepEqual(orig, ['Humerus.l', 'Humerus.r']);
});

test('pipeline fails loudly when the input is missing', () => {
  assert.throws(() => execFileSync('node', ['tools/build-models.mjs', '--input', '/nonexistent.glb'], { stdio: 'pipe' }));
});

test('--rotate fixes orientation (180 deg about Y mirrors x)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'atlas-rot-'));
  const input = join(dir, 'in.glb');
  await new NodeIO().write(input, realisticDoc());
  writeFileSync(join(dir, 'map.json'), JSON.stringify({ excludeNodePatterns: [], regions: [{ id: 'arm', label: 'Arm', order: 1, nodes: ['humerus_r', 'humerus_l'], patterns: [] }] }));
  execFileSync('node', ['tools/build-models.mjs', '--input', input, '--map', join(dir, 'map.json'), '--out', join(dir, 'out'), '--rotate', '0,180,0'], { stdio: 'pipe' });
  const regions = JSON.parse(readFileSync(join(dir, 'out/data/regions.json'), 'utf8'));
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(join(dir, 'out', regions.regions[0].files.high.path));
  const b = getBounds(doc.getRoot().listScenes()[0]);
  const cx = (b.min[0] + b.max[0]) / 2;
  assert.ok(Math.abs(cx + 0.6) < 0.01, `center x should be ~-0.6 after rotation, got ${cx}`);
});

test('inspect tool runs on a GLB and lists nodes', () => {
  // run in a temp folder: the tool writes raw/node-names.txt and must not overwrite the real list
  const cwd = mkdtempSync(join(tmpdir(), 'inspect-'));
  const out = execFileSync('node', [resolve('tools/inspect-glb.mjs'), resolve('raw/placeholder-body.glb')], { encoding: 'utf8', cwd });
  assert.match(out, /Mesh nodes: 16/);
});
