import test from 'node:test';
import assert from 'node:assert/strict';
import { buildQuiz, makeRng, eligible, summarize, MIN_POOL } from '../src/lib/quiz.js';

const S = (id, system) => ({ id, name_en: id.toUpperCase(), system });
const pool = [S('a', 'bone'), S('b', 'bone'), S('c', 'bone'), S('d', 'bone'), S('e', 'muscle'), S('f', 'muscle'), S('g', 'gut')];

test('refuses to build a quiz from too few structures', () => {
  const r = buildQuiz({ pool: pool.slice(0, MIN_POOL - 1), mode: 'name', count: 5, rng: makeRng(1) });
  assert.equal(r.ok, false);
});

test('name mode: 4 distinct options, exactly one correct, answer present', () => {
  const r = buildQuiz({ pool, mode: 'name', count: 7, rng: makeRng(42) });
  assert.equal(r.ok, true);
  assert.equal(r.questions.length, 7);
  for (const q of r.questions) {
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options.map((o) => o.id)).size, 4);
    assert.equal(q.options.filter((o) => o.id === q.answerId).length, 1);
  }
});

test('questions are not repeated within a quiz', () => {
  const r = buildQuiz({ pool, mode: 'name', count: 7, rng: makeRng(7) });
  assert.equal(new Set(r.questions.map((q) => q.id)).size, 7);
});

test('count is capped at pool size', () => {
  const r = buildQuiz({ pool, mode: 'locate', count: 50, rng: makeRng(3) });
  assert.equal(r.questions.length, pool.length);
  assert.deepEqual(r.questions[0].options, []);
});

test('distractors prefer the same system', () => {
  // for a bone question there are 3 other bones, so all distractors should be bones
  const r = buildQuiz({ pool, mode: 'name', count: 7, rng: makeRng(5) });
  const q = r.questions.find((x) => ['a', 'b', 'c', 'd'].includes(x.id));
  assert.ok(q.options.every((o) => ['a', 'b', 'c', 'd'].includes(o.id)));
});

test('same seed gives the same quiz (reproducible)', () => {
  const a = buildQuiz({ pool, mode: 'name', count: 5, rng: makeRng(99) });
  const b = buildQuiz({ pool, mode: 'name', count: 5, rng: makeRng(99) });
  assert.deepEqual(a.questions, b.questions);
});

test('eligible() only keeps loaded, named structures', () => {
  const list = [S('a', 'x'), S('b', 'x'), { id: 'c', name_en: '', system: 'x' }];
  assert.deepEqual(eligible(list, new Set(['a', 'c'])).map((s) => s.id), ['a']);
});

test('summarize() scores correctly', () => {
  const s = summarize([{ id: 'a', correct: true }, { id: 'b', correct: false }, { id: 'c', correct: true }, { id: 'd', correct: true }]);
  assert.equal(s.correct, 3);
  assert.equal(s.percent, 75);
  assert.deepEqual(s.missed, ['b']);
});
