import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SEARCH_EXAMPLES, searchAtlas } from '../src/lib/search.js';

const { structures } = JSON.parse(readFileSync('public/data/structures.json', 'utf8'));
const top = (q, n = 6) => searchAtlas(structures, q).results.slice(0, n).map((s) => s.id);

test('names, everyday words and topics find the right structures', () => {
  assert.ok(top('kneecap').every((id) => /^patella/.test(id)));
  assert.ok(top('collarbone').includes('clavicle_l'));
  assert.ok(top('collarb').includes('clavicle_l'), 'while still typing');
  assert.ok(top('calf muscles', 12).includes('soleus_muscle_r'));
  assert.ok(top('chewing', 20).some((id) => /masseter/.test(id)));
  assert.equal(top('stomach')[0], 'stomach');
  assert.match(top('facial nerve')[0], /^facial_nerve_vii/);
});
test('spelling mistakes are corrected, and said so', () => {
  const r = searchAtlas(structures, 'clavical');
  assert.equal(r.corrected, 'clavicle');
  assert.match(r.results[0].id, /^clavicle/);
  assert.match(searchAtlas(structures, 'stomache').results[0].id, /^stomach/);
});
test('nothing is invented for things that are not in the atlas', () => {
  for (const q of ['kidney', 'uterus', 'zzzzzz', '']) assert.deepEqual(searchAtlas(structures, q).results, [], q);
});
test('every example shown to students gives results', () => {
  for (const q of SEARCH_EXAMPLES) assert.ok(top(q).length > 0, q);
});
test('every everyday word finds something', async () => {
  const src = readFileSync('src/lib/search.js', 'utf8');
  const words = [...src.slice(src.indexOf('EVERYDAY = {'), src.indexOf('};')).matchAll(/^ {2}'?([a-z ]+)'?: \//gm)].map((m) => m[1]);
  assert.ok(words.length > 50);
  assert.deepEqual(words.filter((w) => !top(w).length), []);
});
