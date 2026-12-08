import * as THREE from 'three';
import { FINGER_BONES, boneFrame } from './pose.js';

const CARPALS = ['capitate_bone', 'hamate_bone', 'lunate_bone', 'pisiform_bone', 'scaphoid_bone', 'trapezium_bone', 'trapezoid_bone', 'triquetrum_bone'];
const LM = {
  thumb: [[2, 3], [3, 4]],
  index: [[5, 6], [6, 7], [7, 8]],
  middle: [[9, 10], [10, 11], [11, 12]],
  ring: [[13, 14], [14, 15], [15, 16]],
  little: [[17, 18], [18, 19], [19, 20]],
};

const ends = (pts, prevCenter) => {
  const { center, axis } = boneFrame(pts);
  const ax = axis.clone();
  if (prevCenter && ax.dot(center.clone().sub(prevCenter)) < 0) ax.negate();
  let lo = Infinity, hi = -Infinity;
  for (let k = 0; k < pts.length; k += 3) {
    const d = (pts[k] - center.x) * ax.x + (pts[k + 1] - center.y) * ax.y + (pts[k + 2] - center.z) * ax.z;
    if (d < lo) lo = d;
    if (d > hi) hi = d;
  }
  return { center, P: center.clone().addScaledVector(ax, lo), Q: center.clone().addScaledVector(ax, hi) };
};

export function buildRest(pointsOf) {
  const bones = {};
  const wrist = new THREE.Vector3();
  let nc = 0;
  for (const b of CARPALS) {
    const p = pointsOf(b);
    if (p) { wrist.add(boneFrame(p).center); nc++; }
  }
  if (!nc) return null;
  wrist.divideScalar(nc);
  for (const [finger, list] of Object.entries(FINGER_BONES)) {
    let prev = wrist;
    for (let i = 0; i < list.length; i++) {
      const p = pointsOf(list[i]);
      if (!p) return null;
      const e = ends(p, prev);
      bones[list[i]] = { ...e, finger, index: i };
      prev = e.center;
    }
  }
  const knuckle = bones[FINGER_BONES.middle[1]].P;
  const xHint = bones[FINGER_BONES.index[1]].P.clone().sub(bones[FINGER_BONES.little[1]].P);
  return { bones, wrist, knuckle, xHint };
}

const basis = (y, xHint) => {
  const yn = y.clone().normalize();
  const x = xHint.clone().addScaledVector(yn, -xHint.dot(yn)).normalize();
  const z = new THREE.Vector3().crossVectors(x, yn);
  return new THREE.Matrix4().makeBasis(x, yn, z);
};

export function fitHand(rest, L) {
  const yR = rest.knuckle.clone().sub(rest.wrist);
  const yT = L[9].clone().sub(L[0]);
  const R = new THREE.Matrix4().multiplyMatrices(basis(yT, L[5].clone().sub(L[17])), basis(yR, rest.xHint).transpose());
  const s = yT.length() / Math.max(yR.length(), 1e-9);
  const Smat = new THREE.Matrix4().makeScale(s, s, s);
  const T = (v) => new THREE.Matrix4().makeTranslation(v.x, v.y, v.z);
  const global = T(L[0]).multiply(R).multiply(Smat).multiply(T(rest.wrist.clone().negate()));
  const out = new Map();
  const q = new THREE.Quaternion().setFromRotationMatrix(R);
  for (const [finger, list] of Object.entries(FINGER_BONES)) {
    out.set(list[0], global);
    LM[finger].forEach(([a, b], i) => {
      const bone = rest.bones[list[i + 1]];
      const dir = bone.Q.clone().sub(bone.P).applyQuaternion(q).normalize();
      const target = L[b].clone().sub(L[a]).normalize();
      const arc = new THREE.Quaternion().setFromUnitVectors(dir, target);
      const Ra = new THREE.Matrix4().makeRotationFromQuaternion(arc);
      out.set(list[i + 1], T(L[a]).multiply(Ra).multiply(R).multiply(Smat).multiply(T(bone.P.clone().negate())));
    });
  }
  for (const c of CARPALS) out.set(c, global);
  return out;
}
export { CARPALS };