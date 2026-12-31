import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BODY_PARTS } from '../src/lib/bodyParts.js';

test('every region can be reached from exactly one body part on the phone start screen', () => {
  const { regions } = JSON.parse(readFileSync('data-src/region-map.json', 'utf8'));
  assert.deepEqual(BODY_PARTS.flatMap((p) => p.regions).sort(), regions.map((r) => r.id).sort());
});
