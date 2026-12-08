/**
 * Hand-pose logic for the live hand mode. Pure functions: no camera, no MediaPipe, no browser APIs,
 * so they can be unit tested. Input is MediaPipe's 21 hand landmarks (preferably worldLandmarks, in metres).
 *
 * Landmark ids: 0 wrist; thumb 1-4 (CMC, MCP, IP, tip); index 5-8; middle 9-12; ring 13-16; little 17-20
 * (each finger: MCP, PIP, DIP, tip).
 *
 * The thresholds are first guesses and are meant to be tuned on real hands.
 */

export const FINGERS = ['thumb', 'index', 'middle', 'ring', 'little'];
const CHAIN = { thumb: [1, 2, 3, 4], index: [5, 6, 7, 8], middle: [9, 10, 11, 12], ring: [13, 14, 15, 16], little: [17, 18, 19, 20] };

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const sub = (a, b) => [a.x - b.x, a.y - b.y, a.z - b.z];
const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
const len = (u) => Math.hypot(u[0], u[1], u[2]);

/** Angle in degrees at point b between the segments b->a and b->c (180 = a straight line). */
export function angleDeg(a, b, c) {
  const u = sub(a, b);
  const v = sub(c, b);
  const d = len(u) * len(v);
  if (d === 0) return 180;
  return (Math.acos(Math.max(-1, Math.min(1, dot(u, v) / d))) * 180) / Math.PI;
}

/** 0 = straight, 1 = fully curled. Fingers use the middle joint (PIP); the thumb averages its two joints. */
export function fingerCurl(lm, finger) {
  const [a, b, c, d] = CHAIN[finger];
  if (finger === 'thumb') {
    const m = (angleDeg(lm[a], lm[b], lm[c]) + angleDeg(lm[b], lm[c], lm[d])) / 2;
    return clamp01((165 - m) / (165 - 118));
  }
  return clamp01((165 - angleDeg(lm[a], lm[b], lm[c])) / (165 - 80));
}

/** Everything the rest of the app needs from one frame: curl per finger, pinch ratio and finger spread. */
export function analyse(lm) {
  if (!lm || lm.length < 21) return null;
  const curls = {};
  for (const f of FINGERS) curls[f] = fingerCurl(lm, f);
  const size = len(sub(lm[9], lm[0])) || 1; // wrist to middle-finger base: a ruler that scales with the hand
  const pinch = len(sub(lm[4], lm[8])) / size; // thumb tip to index tip, in hand sizes
  const spread = angleBetween(sub(lm[8], lm[5]), sub(lm[20], lm[17])); // angle between index and little finger directions
  return { curls, pinch, spread };
}

function angleBetween(u, v) {
  const d = len(u) * len(v);
  if (d === 0) return 0;
  return (Math.acos(Math.max(-1, Math.min(1, dot(u, v) / d))) * 180) / Math.PI;
}

const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;

/** Name the pose: 'thumbs-up' | 'pinch' | 'point' | 'fist' | 'spread' | 'open' | 'partial'. */
export function classify({ curls, pinch, spread }) {
  const four = mean([curls.index, curls.middle, curls.ring, curls.little]);
  const others = mean([curls.middle, curls.ring, curls.little]);
  if (pinch < 0.35 && curls.index > 0.15 && others < 0.75) return 'pinch';
  if (curls.thumb < 0.3 && four >= 0.7) return 'thumbs-up';
  if (curls.index < 0.3 && others >= 0.6) return 'point';
  if (four >= 0.7) return 'fist';
  if (four < 0.25) return spread > 38 ? 'spread' : 'open';
  return 'partial';
}

export const STATE_INFO = {
  fist: { label: 'Fist', text: 'The deep and superficial finger flexors curl the fingers, and flexor pollicis longus curls the thumb.' },
  open: { label: 'Open hand', text: 'The finger extensors (extensor digitorum, indicis and digiti minimi) hold the fingers straight; extensor pollicis longus straightens the thumb.' },
  spread: { label: 'Fingers spread', text: 'The dorsal interossei abduct the fingers away from the middle finger; abductor digiti minimi spreads the little finger; extensor digitorum keeps them straight.' },
  pinch: { label: 'Pinch', text: 'Flexor pollicis longus and brevis, opponens pollicis and adductor pollicis bring the thumb to the index finger, whose flexors curl it.' },
  point: { label: 'Pointing', text: 'Extensor indicis and extensor digitorum hold the index finger out while the finger flexors curl the other three.' },
  'thumbs-up': { label: 'Thumbs up', text: 'Abductor pollicis longus and extensor pollicis brevis and longus lift the thumb while the finger flexors close the other fingers.' },
  partial: { label: 'Partly curled', text: 'Curl a finger fully or open your hand to see which muscles lead the movement.' },
};

const FLEX = ['flexor_digitorum_profundus', 'radial_head_of_flexor_digitorum_superficialis', 'humero_ulnar_head_of_flexor_digitorum_superficialis'];
const EXT = ['extensor_digitorum', 'extensor_indicis', 'extensor_digiti_minimi'];
const THUMB_FLEX = ['flexor_pollicis_longus', 'deep_head_of_flexor_pollicis_brevis', 'superficial_head_of_flexor_pollicis_brevis'];
const THUMB_EXT = ['extensor_pollicis_longus', 'extensor_pollicis_brevis', 'abductor_pollicis_longus'];

/** Muscle base names (no side suffix) that lead each pose. The colour tells flexors from extensors and the rest. */
const GROUPS = {
  fist: { flex: [...FLEX, ...THUMB_FLEX] },
  open: { ext: [...EXT, 'extensor_pollicis_longus'] },
  spread: { move: ['dorsal_interossei_muscles_of_hand', 'abductor_digiti_minimi_of_hand'], ext: ['extensor_digitorum'] },
  pinch: { flex: [...THUMB_FLEX, ...FLEX.slice(0, 1)], move: ['opponens_pollicis_muscle', 'oblique_head_of_adductor_pollicis', 'transverse_head_of_adductor_pollicis'] },
  point: { ext: ['extensor_indicis', 'extensor_digitorum'], flex: FLEX },
  'thumbs-up': { ext: THUMB_EXT, flex: FLEX },
  partial: {},
};
export const HAND_COLORS = { flex: '#ff7a45', ext: '#4fd1c5', move: '#ffd400' };

/** Map of structure id -> highlight colour for one pose and hand side ('r' or 'l'). Only ids in `known` are kept. */
export function highlightsFor(state, side, known) {
  const out = new Map();
  const g = GROUPS[state] || {};
  for (const kind of ['flex', 'ext', 'move']) {
    for (const base of g[kind] || []) {
      const id = `${base}_${side}`;
      if (!known || known.has(id)) out.set(id, HAND_COLORS[kind]);
    }
  }
  return out;
}