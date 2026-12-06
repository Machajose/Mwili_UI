import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { slugify, uniqueName } from '../tools/lib/util.mjs';
import { validateContent } from '../tools/lib/validate.mjs';

import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('slugify makes safe, stable names (three.js strips . : / [ ] from node names)', () => {
  assert.equal(slugify('Humerus.r'), 'humerus_r');
  assert.equal(slugify('Humerus.l'), 'humerus_l');
  assert.equal(slugify('Biceps brachii (right)'), 'biceps_brachii_right');
  assert.equal(slugify('Épaule/Gauche'), 'epaule_gauche');
  assert.equal(slugify('...'), 'unnamed');
  assert.match(slugify('A:B[1]'), /^[a-z0-9_]+$/);
});

test('uniqueName never returns a duplicate', () => {
  const used = new Set();
  assert.deepEqual([uniqueName('x', used), uniqueName('x', used), uniqueName('x', used)], ['x', 'x_2', 'x_3']);
});

test('generated region files are meshopt-compressed and keep node names', async () => {
  await MeshoptDecoder.ready;
  const regions = JSON.parse(readFileSync('public/data/regions.json', 'utf8')).regions;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  for (const r of regions) {
    for (const q of ['high', 'low']) {
      const doc = await io.read(`public/${r.files[q].path}`);
      const used = doc.getRoot().listExtensionsUsed().map((e) => e.extensionName);
      assert.ok(used.includes('EXT_meshopt_compression'), `${r.id}.${q} should use meshopt`);
      const names = doc.getRoot().listNodes().filter((n) => n.getMesh()).map((n) => n.getName()).sort();
      assert.deepEqual(names, [...r.nodes].sort(), `${r.id}.${q} node names must equal regions.json`);
    }
    assert.ok(r.files.low.bytes <= r.files.high.bytes, `${r.id}: low should not be larger than high`);
  }
});

test('file names are content-hashed (offline cache can never go stale)', () => {
  const regions = JSON.parse(readFileSync('public/data/regions.json', 'utf8')).regions;
  for (const r of regions) for (const q of ['high', 'low']) assert.match(r.files[q].path, /\.[0-9a-f]{8}\.glb$/);
});

test('development validation passes on the committed content', () => {
  const { errors } = validateContent({});
  assert.deepEqual(errors, []);
});

test('RELEASE validation blocks placeholder geometry unless explicitly allowed', () => {
  // self-contained: builds a tiny fake project so this test passes whatever data you currently have
  const root = mkdtempSync(join(tmpdir(), 'atlas-val-'));
  mkdirSync(join(root, 'public/data'), { recursive: true });
  mkdirSync(join(root, 'public/models'), { recursive: true });
  for (const q of ['high', 'low']) writeFileSync(join(root, `public/models/a.${q}.00000000.glb`), 'x');
  const file = (q) => ({ path: `models/a.${q}.00000000.glb`, bytes: 1 });
  writeFileSync(join(root, 'public/data/regions.json'), JSON.stringify({ regions: [{ id: 'a', label: 'A', order: 1, placeholder: true, nodes: ['n'], files: { high: file('high'), low: file('low') } }], excluded: [], unassigned: [] }));
  writeFileSync(join(root, 'public/data/structures.json'), JSON.stringify({ meta: { dataLicense: 'CC-BY-SA-4.0' }, structures: [{ id: 'n', name_en: 'N', system: 'x', region: 'a', status: 'draft', source: 'placeholder' }] }));
  const blocked = validateContent({ root, release: true, allowPlaceholder: false });
  assert.ok(blocked.errors.some((e) => /RELEASE BLOCKED/.test(e)));
  const allowed = validateContent({ root, release: true, allowPlaceholder: true });
  assert.ok(!allowed.errors.some((e) => /RELEASE BLOCKED/.test(e)));
});

test('all model files referenced exist', () => {
  const regions = JSON.parse(readFileSync('public/data/regions.json', 'utf8')).regions;
  for (const r of regions) for (const q of ['high', 'low']) assert.ok(existsSync(`public/${r.files[q].path}`));
});
