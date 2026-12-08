import test from 'node:test';
import assert from 'node:assert/strict';
import { analyse, angleDeg, classify, highlightsFor } from '../src/lib/hand.js';

const P = (x, y, z = 0) => ({ x, y, z });

/** A synthetic hand in the y-z plane. curl 0..1 bends each finger's PIP/DIP by up to ~100 degrees. */
function makeHand({ curl = 0, thumbCurl = 0, spreadDeg = 20, pinch = false } = {}) {
  const lm = new Array(21);
  lm[0] = P(0, 0);
  const bases = [[-0.3, 1], [-0.1, 1.05], [0.1, 1], [0.3, 0.95]];
  const ids = [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
  const fan = [-spreadDeg / 2, -spreadDeg / 6, spreadDeg / 6, spreadDeg / 2];
  bases.forEach(([bx, by], f) => {
    let dir = (fan[f] * Math.PI) / 180;
    let [x, y, z] = [bx, by, 0];
    lm[ids[f][0]] = P(x, y, z);
    let bend = 0;
    for (let k = 1; k < 4; k++) {
      bend += (curl * 100 * Math.PI) / 180 * (k === 1 ? 1 : 1); // PIP and DIP bend towards the palm (+z)
      x += Math.sin(dir) * 0.45 * Math.cos(bend);
      y += Math.cos(dir) * 0.45 * Math.cos(bend);
      z += 0.45 * Math.sin(bend);
      lm[ids[f][k]] = P(x, y, z);
    }
  });
  // thumb: out to the side
  let [x, y, z] = [-0.35, 0.3, 0];
  lm[1] = P(x, y, z);
  let bend = 0;
  for (let k = 2; k <= 4; k++) {
    bend += (thumbCurl * 50 * Math.PI) / 180;
    x += -0.4 * Math.cos(bend) * 0.8;
    y += 0.4 * Math.cos(bend) * 0.6;
    z += 0.4 * Math.sin(bend);
    lm[k] = P(x, y, z);
  }
  if (pinch) lm[4] = P(lm[8].x + 0.01, lm[8].y, lm[8].z);
  return lm;
}

test('angle at a joint', () => {
  assert.ok(Math.abs(angleDeg(P(0, 0), P(1, 0), P(2, 0)) - 180) < 1e-9);
  assert.ok(Math.abs(angleDeg(P(1, 0), P(0, 0), P(0, 1)) - 90) < 1e-9);
});
test('flat open hand: nothing curled, not a fist', () => {
  const a = analyse(makeHand({ curl: 0, spreadDeg: 15 }));
  for (const f of ['index', 'middle', 'ring', 'little']) assert.ok(a.curls[f] < 0.1, f);
  assert.equal(classify(a), 'open');
});
test('wide open hand reads as spread', () => {
  assert.equal(classify(analyse(makeHand({ curl: 0, spreadDeg: 55 }))), 'spread');
});
test('curled fingers and thumb read as a fist', () => {
  const a = analyse(makeHand({ curl: 1, thumbCurl: 1 }));
  assert.ok(a.curls.index > 0.7);
  assert.equal(classify(a), 'fist');
});
test('thumb out with curled fingers reads as thumbs up', () => {
  assert.equal(classify(analyse(makeHand({ curl: 1, thumbCurl: 0 }))), 'thumbs-up');
});
test('thumb tip on index tip reads as pinch', () => {
  assert.equal(classify(analyse(makeHand({ curl: 0.3, pinch: true }))), 'pinch');
});
test('missing landmarks are ignored, not crashed on', () => {
  assert.equal(analyse(null), null);
  assert.equal(analyse([]), null);
});
test('muscle highlights keep only ids that exist and use the chosen side', () => {
  const known = new Set(['flexor_digitorum_profundus_r', 'flexor_digitorum_profundus_l', 'extensor_digitorum_r']);
  const m = highlightsFor('fist', 'r', known);
  assert.deepEqual([...m.keys()], ['flexor_digitorum_profundus_r']);
  const e = highlightsFor('open', 'r', known);
  assert.deepEqual([...e.keys()], ['extensor_digitorum_r']);
  assert.equal(highlightsFor('partial', 'r', known).size, 0);
});