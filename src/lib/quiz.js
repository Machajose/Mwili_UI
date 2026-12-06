// Pure quiz logic (no React, no three.js) so it can be unit-tested.

/** Small deterministic PRNG (mulberry32) so tests are repeatable. */
export function makeRng(seed = Date.now()) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A structure can be quizzed if it has a name and is part of a loaded region. */
export function eligible(structures, loadedNodeSet) {
  return structures.filter((s) => s.name_en && loadedNodeSet.has(s.id));
}

export const MIN_POOL = 4; // need at least 4 structures to build 4 distinct options

/**
 * mode "name":   question shows a highlighted structure, player picks its name from 4 options.
 * mode "locate": question names a structure, player taps it in the 3D view. `options` is empty.
 * Distractors prefer the same system (harder, more fair), then fall back to any other structure.
 */
export function buildQuiz({ pool, mode, count, rng }) {
  if (pool.length < MIN_POOL) return { ok: false, reason: `Load at least ${MIN_POOL} structures (open more regions) to start a quiz.`, questions: [] };
  const n = Math.min(count, pool.length);
  const targets = shuffle(pool, rng).slice(0, n);
  const questions = targets.map((target) => {
    const q = { id: target.id, mode, prompt: target.name_en, answerId: target.id, options: [] };
    if (mode === 'name') {
      const same = pool.filter((s) => s.id !== target.id && s.system && s.system === target.system);
      const other = pool.filter((s) => s.id !== target.id && !same.includes(s));
      const distractors = [...shuffle(same, rng), ...shuffle(other, rng)].slice(0, 3);
      q.options = shuffle([target, ...distractors], rng).map((s) => ({ id: s.id, label: s.name_en }));
    }
    return q;
  });
  return { ok: true, reason: '', questions };
}

export function summarize(answers) {
  const total = answers.length;
  const correct = answers.filter((a) => a.correct).length;
  return { total, correct, percent: total ? Math.round((correct / total) * 100) : 0, missed: answers.filter((a) => !a.correct).map((a) => a.id) };
}
