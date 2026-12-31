import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inferSystem } from '../src/lib/systems.js';
import { organTint } from '../src/lib/tint.js';

const json = (p) => JSON.parse(readFileSync(p, 'utf8'));
const { regions, unassigned } = json('public/data/regions.json');
const built = regions.flatMap((r) => r.nodes);

test('every structure in a built region has a card and a body system', () => {
  const cards = new Set(json('public/data/structures.json').structures.map((s) => s.id));
  assert.deepEqual(built.filter((n) => !cards.has(n)), [], 'no card: run npm run content:skeleton');
  assert.deepEqual(built.filter((n) => !inferSystem(n)), [], 'no body system: extend inferSystem');
});

test('no structure of the source model matches two regions (the model build would stop)', () => {
  const defs = json('data-src/region-map.json').regions.map((r) => ({ id: r.id, res: r.patterns.map((p) => new RegExp(p)) }));
  const clashes = [...built, ...unassigned].filter((n) => defs.filter((d) => d.res.some((re) => re.test(n))).length > 1);
  assert.deepEqual(clashes, []);
});

test('brain ventricles are not mistaken for heart ventricles', () => {
  for (const id of ['lateral_ventricle_l', 'third_ventricle', 'fourth_ventricle']) {
    assert.equal(inferSystem(id), 'Nervous');
    assert.notEqual(organTint(id), organTint('left_ventricle'));
  }
  assert.equal(inferSystem('left_ventricle'), 'Cardiovascular');
});

test('pulmonary vessels keep the model colours (blue arteries, red veins)', () => {
  for (const id of ['pulmonary_trunk', 'left_pulmonary_artery', 'right_superior_pulmonary_vein']) assert.equal(organTint(id), null);
  assert.ok(organTint('radial_artery_l'));
});
