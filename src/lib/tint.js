import * as THREE from 'three';

/**
 * Natural colours by structure name. Returns a hex colour, or null to keep the system colour.
 * Order matters: the first matching rule wins.
 */
const RULES = [
  [/tooth|teeth|enamel/, '#f2efe6'],
  [/tendon|aponeurosis|retinaculum|ligament|fascia|raphe|linea_alba/, '#e6dcc6'],
  [/cartilage/, '#d4dde0'],
  [/artery|aorta|arteri/, '#c23a34'],
  [/vein|vena_cava|venous|sinus_of_dura/, '#4f62c9'],
  [/liver/, '#8a3b2e'],
  [/gallbladder|gall_bladder/, '#6f8f3c'],
  [/stomach/, '#d88a80'],
  [/spleen/, '#7a3a52'],
  [/pancrea/, '#e0b86a'],
  [/duoden|jejun|ileum|small_intestine/, '#e0a08a'],
  [/colon|caecum|cecum|rectum|large_intestine|sigmoid|appendix/, '#cf8c74'],
  [/oesophag|esophag/, '#d68a80'],
  [/heart|ventricle|atrium|atrial|myocardi|auricle_of_heart/, '#a8323a'],
  [/lung|pulmon/, '#e3a5a0'],
  [/trachea|bronch|larynx/, '#e8c9c0'],
  [/bladder/, '#d9a090'],
  [/thyroid|suprarenal|thymus|pineal/, '#b0524a'],
  [/gyrus|cerebell|corpus_callosum|thalamus|midbrain|pons|medulla_oblongata/, '#d8b4a6'],
];

export function organTint(id) {
  const k = String(id).toLowerCase().replace(/_(l|r|g)$/, '');
  for (const [re, hex] of RULES) if (re.test(k)) return hex;
  return null;
}

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000; // 0..1, the same every time for the same name
}

/** Small, stable variation so neighbouring muscles and bones are not one flat colour. */
export function jitter(hex, id, amount = 0.05) {
  const base = String(id).toLowerCase().replace(/_(l|r|g)$/, ''); // both sides get the same shade
  const c = new THREE.Color(hex);
  const hsl = {};
  c.getHSL(hsl);
  const a = hash(base) - 0.5;
  const b = hash(`${base}#`) - 0.5;
  c.setHSL(hsl.h + b * amount * 0.3, Math.min(1, Math.max(0, hsl.s * (1 + b * amount * 2))), Math.min(0.95, Math.max(0.05, hsl.l + a * amount * 2)));
  return c;
}
