import * as THREE from 'three';

export const FINGER_BONES = {
  thumb: ['first_metacarpal_bone', 'proximal_phalanx_of_first_finger_of_hand', 'distal_phalanx_of_first_finger_of_hand'],
  index: ['second_metacarpal_bone', 'proximal_phalanx_of_second_finger_of_hand', 'middle_phalanx_of_second_finger_of_hand', 'distal_phalanx_of_second_finger_of_hand'],
  middle: ['third_metacarpal_bone', 'proximal_phalanx_of_third_finger_of_hand', 'middle_phalanx_of_third_finger_of_hand', 'distal_phalanx_of_third_finger_of_hand'],
  ring: ['fourth_metacarpal_bone', 'proximal_phalanx_of_fourth_finger_of_hand', 'middle_phalanx_of_fourth_finger_of_hand', 'distal_phalanx_of_fourth_finger_of_hand'],
  little: ['fifth_metacarpal_bone', 'proximal_phalanx_of_fifth_finger_of_hand', 'middle_phalanx_of_fifth_finger_of_hand', 'distal_phalanx_of_fifth_finger_of_hand'],
};
// maximum bend (degrees) at each joint when fully curled
export const MAX_ANGLES = { thumb: [45, 70], index: [85, 100, 65], middle: [85, 100, 65], ring: [85, 100, 65], little: [85, 100, 65] };
export const boneId = (base, side) => `${base}_${side}`;

export function boneFrame(points) {
  const n = points.length / 3;
  const c = new THREE.Vector3();
  for (let i = 0; i < points.length; i += 3) c.add(new THREE.Vector3(points[i], points[i + 1], points[i + 2]));
  c.divideScalar(n);
  let xx = 0, xy = 0, xz = 0, yy = 0, yz = 0, zz = 0;
  for (let i = 0; i < points.length; i += 3) {
    const x = points[i] - c.x, y = points[i + 1] - c.y, z = points[i + 2] - c.z;
    xx += x * x; xy += x * y; xz += x * z; yy += y * y; yz += y * z; zz += z * z;
  }
  const m = new THREE.Matrix3().set(xx, xy, xz, xy, yy, yz, xz, yz, zz);
  const v = new THREE.Vector3(1, 0.7, 0.3).normalize();
  for (let i = 0; i < 40; i++) v.applyMatrix3(m).normalize();
  return { center: c, axis: v };
}

export function buildFinger(bones, palmar) {
  const frames = bones.map(boneFrame);
  const pivots = [];
  for (let i = 1; i < bones.length; i++) {
    const prev = frames[i - 1].center;
    const { center, axis } = frames[i];
    const ax = axis.clone();
    if (ax.dot(center.clone().sub(prev)) < 0) ax.negate();
    let min = Infinity;
    const pts = bones[i];
    for (let k = 0; k < pts.length; k += 3) {
      const d = (pts[k] - center.x) * ax.x + (pts[k + 1] - center.y) * ax.y + (pts[k + 2] - center.z) * ax.z;
      if (d < min) min = d;
    }
    pivots.push(center.clone().addScaledVector(ax, min));
  }
  const dir = frames[frames.length - 1].center.clone().sub(frames[0].center).normalize();
  const p = palmar.clone().addScaledVector(dir, -palmar.dot(dir));
  if (p.lengthSq() < 1e-8) p.set(0, 0, 1).addScaledVector(dir, -dir.z);
  p.normalize();
  const axis = new THREE.Vector3().crossVectors(dir, p).normalize();
  return { axis, pivots };
}

const rotAbout = (pivot, axis, rad) =>
  new THREE.Matrix4()
    .makeTranslation(pivot.x, pivot.y, pivot.z)
    .multiply(new THREE.Matrix4().makeRotationAxis(axis, rad))
    .multiply(new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z));

export function fingerMatrices(rig, curl, finger) {
  const maxes = MAX_ANGLES[finger];
  const out = [];
  let acc = new THREE.Matrix4();
  const c = Math.max(0, Math.min(1, curl));
  rig.pivots.forEach((pv, i) => {
    acc = acc.clone().multiply(rotAbout(pv, rig.axis, (maxes[i] * c * Math.PI) / 180));
    out.push(acc);
  });
  return out;
}