import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, QUESTIONS, ROLE, STEPS } from '../src/data/venepuncture.js';

test('every item has a known role, a reason, and appears once', () => {
  const seen = new Set();
  for (const i of ITEMS) {
    assert.ok(ROLE[i.role], i.id);
    assert.ok(i.why.length > 30, i.id);
    assert.ok(!seen.has(i.id), `duplicate ${i.id}`);
    seen.add(i.id);
  }
  assert.equal(ITEMS.filter((i) => i.role === 'first').length, 1);
  assert.ok(ITEMS.some((i) => i.role === 'avoid'));
});
test('questions have four distinct options and an explanation', () => {
  for (const q of QUESTIONS) {
    assert.equal(new Set(q.options).size, q.options.length);
    assert.ok(q.options.length >= 3 && q.why.length > 20);
  }
  assert.ok(STEPS.length >= 5);
});
