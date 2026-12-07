import test from 'node:test';
import assert from 'node:assert/strict';
import { namesFromText, resolveLinks } from '../tools/lib/links.mjs';

const known = new Set([
  'musculocutaneous_nerve_r', 'musculocutaneous_nerve_l', 'brachial_artery_r', 'brachial_artery_l',
  'accessory_nerve_xi_r', 'accessory_nerve_xi_l', 'superior_subscapular_nerve_r', 'inferior_subscapular_nerve_r',
  'posterior_interosseous_nerve_of_forearm_r', 'radial_nerve_r', 'radial_nerve_l',
]);

test('names are parsed from plain text and brackets are ignored', () => {
  assert.deepEqual(namesFromText('Musculocutaneous nerve (C5-C6)'), ['musculocutaneous_nerve']);
});
test('same side only', () => {
  const l = resolveLinks('brachialis_muscle_r', { nerve: 'Musculocutaneous nerve (C5-C6); small lateral part by the radial nerve', artery: 'Brachial artery, radial recurrent artery' }, known);
  assert.deepEqual(l.nerves.sort(), ['musculocutaneous_nerve_r', 'radial_nerve_r']);
  assert.deepEqual(l.arteries, ['brachial_artery_r']);
});
test('both-sides structures link to both sides', () => {
  const l = resolveLinks('trapezius_muscle_g', { nerve: 'Spinal accessory nerve (CN XI)', artery: '' }, known);
  assert.deepEqual(l.nerves.sort(), ['accessory_nerve_xi_l', 'accessory_nerve_xi_r']);
});
test('textbook names that differ from Z-Anatomy names, and groups', () => {
  const l = resolveLinks('subscapularis_muscle_r', { nerve: 'Upper and lower subscapular nerves (C5-C7)', artery: '' }, known);
  assert.deepEqual(l.nerves.sort(), ['inferior_subscapular_nerve_r', 'superior_subscapular_nerve_r']);
  const m = resolveLinks('extensor_digitorum_r', { nerve: 'Posterior interosseous nerve (C7-C8)', artery: '' }, known);
  assert.deepEqual(m.nerves, ['posterior_interosseous_nerve_of_forearm_r']);
});
test('unknown names are dropped, not invented', () => {
  assert.deepEqual(resolveLinks('x_r', { nerve: 'Imaginary nerve', artery: '' }, known), { nerves: [], arteries: [] });
});