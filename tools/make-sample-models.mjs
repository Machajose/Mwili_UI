/**
 * Writes raw/placeholder-body.glb: crude PLACEHOLDER shapes (cylinders, spheres, boxes) laid out roughly like a
 * body, so the viewer, quiz, pipeline and tests can run before you have real anatomy models.
 * These shapes are NOT anatomically accurate and must never be shown to students as real anatomy.
 * Axes: metres, +Y up (superior), +Z anterior, +X = the patient's LEFT (patient faces +Z).
 */
import { Document, NodeIO } from '@gltf-transform/core';
import * as THREE from 'three';
import { mkdirSync } from 'node:fs';

const COLORS = {
  skeletal: '#e8dcc4',
  muscular: '#b5483f',
  respiratory: '#7fb2d9',
  cardiovascular: '#d1495b',
  digestive: '#c98b4e',
  urinary: '#9a4a4a',
};

const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene('body');
const materials = new Map();

function material(hex) {
  if (!materials.has(hex)) {
    const c = new THREE.Color(hex); // linear working space
    materials.set(
      hex,
      doc.createMaterial(`mat_${hex.slice(1)}`).setBaseColorFactor([c.r, c.g, c.b, 1]).setRoughnessFactor(0.75).setMetallicFactor(0)
    );
  }
  return materials.get(hex);
}

function add(name, geometry, { pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], system }) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
    new THREE.Vector3(...scale)
  );
  geometry.applyMatrix4(m);
  const position = doc.createAccessor().setType('VEC3').setArray(new Float32Array(geometry.attributes.position.array)).setBuffer(buffer);
  const normal = doc.createAccessor().setType('VEC3').setArray(new Float32Array(geometry.attributes.normal.array)).setBuffer(buffer);
  const idxArr = geometry.index.array;
  const indices = doc
    .createAccessor()
    .setType('SCALAR')
    .setArray(idxArr instanceof Uint32Array ? idxArr : new Uint32Array(idxArr))
    .setBuffer(buffer);
  const prim = doc
    .createPrimitive()
    .setAttribute('POSITION', position)
    .setAttribute('NORMAL', normal)
    .setIndices(indices)
    .setMaterial(material(COLORS[system]));
  const mesh = doc.createMesh(name).addPrimitive(prim);
  scene.addChild(doc.createNode(name).setMesh(mesh));
}

const cyl = (r, h) => new THREE.CylinderGeometry(r, r, h, 20, 1);
const ball = (r) => new THREE.SphereGeometry(r, 24, 16);
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14);

// Upper limb (patient's right = -X)
add('clavicle_r', cyl(0.008, 0.16), { pos: [-0.1, 1.42, 0.03], rot: [0, 0, Math.PI / 2], system: 'skeletal' });
add('scapula_r', box(0.1, 0.12, 0.012), { pos: [-0.14, 1.36, -0.09], system: 'skeletal' });
add('humerus_r', cyl(0.014, 0.3), { pos: [-0.2, 1.22, 0], system: 'skeletal' });
add('radius_r', cyl(0.009, 0.25), { pos: [-0.21, 0.94, 0.012], system: 'skeletal' });
add('ulna_r', cyl(0.009, 0.26), { pos: [-0.21, 0.94, -0.012], system: 'skeletal' });
add('biceps_brachii_r', cap(0.026, 0.16), { pos: [-0.2, 1.22, 0.04], system: 'muscular' });
add('triceps_brachii_r', cap(0.03, 0.17), { pos: [-0.2, 1.22, -0.04], system: 'muscular' });

// Thorax
add('sternum', box(0.04, 0.17, 0.01), { pos: [0, 1.3, 0.12], system: 'skeletal' });
add('heart', ball(0.05), { pos: [0.025, 1.24, 0.06], scale: [1, 1.15, 0.9], system: 'cardiovascular' });
add('lung_r', ball(0.09), { pos: [-0.1, 1.28, 0], scale: [0.8, 1.5, 0.9], system: 'respiratory' });
add('lung_l', ball(0.085), { pos: [0.1, 1.28, 0], scale: [0.8, 1.5, 0.9], system: 'respiratory' });
add('diaphragm', ball(0.16), { pos: [0, 1.09, 0], scale: [1, 0.22, 0.7], system: 'muscular' });

// Abdomen
add('liver', ball(0.1), { pos: [-0.08, 1.0, 0.03], scale: [1.2, 0.7, 0.8], system: 'digestive' });
add('stomach', ball(0.07), { pos: [0.08, 1.0, 0.04], scale: [0.9, 1.1, 0.8], system: 'digestive' });
add('kidney_r', ball(0.035), { pos: [-0.06, 0.94, -0.07], scale: [0.7, 1.3, 0.7], system: 'urinary' });
add('kidney_l', ball(0.035), { pos: [0.06, 0.96, -0.07], scale: [0.7, 1.3, 0.7], system: 'urinary' });

mkdirSync('raw', { recursive: true });
await new NodeIO().write('raw/placeholder-body.glb', doc);
console.log('Wrote raw/placeholder-body.glb (PLACEHOLDER geometry, not anatomically accurate).');
