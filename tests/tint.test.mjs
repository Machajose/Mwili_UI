import test from 'node:test';
import assert from 'node:assert/strict';
import { organTint, jitter } from '../src/lib/tint.js';

test('arteries are red, veins blue, tendons pale', () => {
  assert.equal(organTint('brachial_artery_r'), '#c23a34');
  assert.equal(organTint('cephalic_vein_l'), '#4f62c9');
  assert.equal(organTint('calcaneal_tendon_r'), '#e6dcc6');
  assert.equal(organTint('liver'), '#8a3b2e');
});
test('muscles and bones keep the system colour', () => {
  assert.equal(organTint('biceps_brachii_r'), null);
  assert.equal(organTint('femur_l'), null);
});
test('jitter is stable and the same for both sides', () => {
  const a = jitter('#c9705f', 'biceps_brachii_r').getHexString();
  const b = jitter('#c9705f', 'biceps_brachii_l').getHexString();
  assert.equal(a, b);
  assert.notEqual(jitter('#c9705f', 'biceps_brachii_r').getHexString(), jitter('#c9705f', 'triceps_brachii_r').getHexString());
});
