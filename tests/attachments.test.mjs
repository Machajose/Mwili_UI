import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveLinks } from '../tools/lib/links.mjs';

const json = (p) => JSON.parse(readFileSync(p, 'utf8'));
const { sites, path } = json('public/data/attachments.json');
const { shapes } = json(`public/${path}`);
const { structures } = json('public/data/structures.json');
const ids = new Set(structures.map((s) => s.id));

test('attachment patches lie on the bones textbooks give', () => {
  const at = (id) => [sites[id].originBones, sites[id].insertionBones];
  assert.deepEqual(at('rectus_femoris_muscle_l'), [['hip_bone_l'], ['patella_l']]);
  assert.deepEqual(at('long_head_of_biceps_brachii_r'), [['scapula_r'], ['radius_r']]);
  assert.deepEqual(at('sternocleidomastoid_muscle_l'), [['clavicle_l', 'manubrium_of_sternum'], ['temporal_bone_l']]);
  // the source has these the other way round
  assert.deepEqual(at('serratus_anterior_muscle_l')[1], ['scapula_l']);
  assert.deepEqual(at('scalenus_anterior_muscle_r')[1], ['first_rib_r']);
  assert.deepEqual(at('ascending_part_of_trapezius_muscle_l'), [['occipital_bone'], ['clavicle_l']]);
});
test('left muscles never use right-side bones, and every patch and bone exists', () => {
  for (const [id, s] of Object.entries(sites)) {
    assert.ok(ids.has(id), id);
    const other = id.endsWith('_l') ? /_r$/ : /_l$/;
    for (const b of [...s.originBones, ...s.insertionBones]) assert.ok(ids.has(b) && !other.test(b), `${id}: ${b}`);
    for (const p of [...s.origin, ...s.insertion]) assert.ok(shapes[p], p);
  }
});
test('every muscle has supply that can be shown in 3D, and every link exists', () => {
  assert.deepEqual(structures.filter((s) => s.system === 'Muscular' && !s.links).map((s) => s.id), []);
  for (const s of structures) for (const l of [...(s.links?.nerves ?? []), ...(s.links?.arteries ?? [])]) assert.ok(ids.has(l), `${s.id}: ${l}`);
});
test('a branch missing from the model is shown by its parent, and labelled', () => {
  const l = resolveLinks('x_l', { nerve: 'Masseteric nerve (mandibular nerve, CN V3)', artery: 'Masseteric artery, transverse facial artery' }, new Set(['maxillary_artery_l', 'maxillary_artery_r', 'transverse_facial_artery_l', 'anterior_division_of_mandibular_nerve_l']));
  assert.deepEqual(l.arteries, ['transverse_facial_artery_l', 'maxillary_artery_l']);
  assert.deepEqual(l.via, { anterior_division_of_mandibular_nerve_l: 'masseteric nerve', maxillary_artery_l: 'masseteric artery' });
});
