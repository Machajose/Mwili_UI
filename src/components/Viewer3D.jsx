import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { boundingBoxOf, structureIdFromObject } from '../lib/atlas.js';
import { inferSystem } from '../lib/systems.js';
import { organTint, jitter } from '../lib/tint.js';
import { FINGER_BONES, boneId, buildFinger, fingerMatrices } from '../lib/pose.js';

const BRAIN_SURFACE = /gyrus|gyri|sulcus|sulci|lobule|_pole_/; // about 150 overlapping pieces: at normal dimming they add up to a fog

const SELECT_COLOR = '#ffb000';
const QUIZ_COLOR = '#00c2ff';

const RING = [[6, 0], [-6, 0], [0, 6], [0, -6]]; // extra pointer samples (pixels) so thin nerves and vessels are easy to hit
const isThin = (id) => {
  const sys = inferSystem(id);
  return sys === 'Nervous' || sys === 'Cardiovascular';
};

const SURFACE = {
  Skeletal: { rough: 0.66, coat: 0 },
  Muscular: { rough: 0.5, coat: 0.25, coatRough: 0.5 },
  Nervous: { rough: 0.42, coat: 0.35, coatRough: 0.35 },
  Cardiovascular: { rough: 0.38, coat: 0.55, coatRough: 0.3 },
  Respiratory: { rough: 0.55, coat: 0.15, coatRough: 0.5 },
  Digestive: { rough: 0.45, coat: 0.4, coatRough: 0.35 },
  Lymphatic: { rough: 0.5, coat: 0.25, coatRough: 0.45 },
};

function polish(o, id, fancy) {
  o.userData.polished = true;
  const old = o.material;
  if (!old || !old.isMeshStandardMaterial) return;
  const sys = o.userData.sys ?? inferSystem(id);
  const spec = SURFACE[sys] || { rough: 0.55, coat: 0 };
  const named = organTint(id);
  const colour = named ? jitter(named, id, 0.03) : sys === 'Skeletal' ? jitter('#d9cdb0', id, 0.04) : sys === 'Muscular' ? jitter('#' + old.color.getHexString(), id, 0.05) : old.color.clone();
  const tendon = named === '#e6dcc6';
  const coat = tendon ? 0.1 : spec.coat;
  let m;
  if (fancy && coat > 0) {
    m = new THREE.MeshPhysicalMaterial({
      map: old.map, side: old.side, vertexColors: old.vertexColors, flatShading: old.flatShading,
      metalness: 0, clearcoat: coat, clearcoatRoughness: spec.coatRough ?? 0.5,
    });
  } else {
    m = old.clone();
    m.metalness = 0;
  }
  m.color.copy(colour);
  o.userData.baseColor = colour;
  if (/^(cornea|vitreous_body)_/.test(id)) o.userData.baseOpacity = 0.25; // clear in life: the iris and retina show through
  m.roughness = tendon ? 0.6 : spec.rough;
  o.material = m;
}

function applyAppearance(s, p) {
  const focusId = p.highlightId || p.selectedId;
  s.content.traverse((o) => {
    if (!o.isMesh) return;
    const id = structureIdFromObject(o, p.knownIds);
    if (id && !o.userData.polished) polish(o, id, s.fancy);
    o.visible = !(id && p.hiddenIds.has(id)) && !o.userData.poseHide;
    const mat = o.material;
    const isHighlight = id && id === p.highlightId;
    const isSelected = id && id === p.selectedId && !p.highlightId;
        if (id && o.userData.sys === undefined) o.userData.sys = inferSystem(id);
        const related = id ? p.relatedMap?.get(id) : undefined; // colour of a linked nerve / artery, or 'plain' = just keep it solid
        const ghost = (isSelected && p.ghost) || (related && o.userData.sys === 'Digestive'); // see through to the bones or vessels behind it (the liver is on the way back from the gut)
        const dim = !!(p.focus && (focusId || p.relatedMap?.size) && id !== focusId && !related && !o.userData.posed);
        // X-ray: muscles turn see-through so the bones and organs under them show; the selected muscle stays solid
    const fade = !!(p.xray && o.userData.sys === 'Muscular' && !isSelected && !isHighlight && !related && !dim);
          o.userData.dim = dim || fade; // faded structures must not catch the pointer
    const targetOpacity = dim ? (p.highlightId ? 0.1 : BRAIN_SURFACE.test(id) ? 0.01 : 0.04) : fade ? 0.22 : ghost ? 0.35 : o.userData.baseOpacity ?? 1;
    const transparent = dim || fade || ghost || (o.userData.baseOpacity ?? 1) < 1;
    if (mat.opacity !== targetOpacity || mat.transparent !== transparent) {
      mat.opacity = targetOpacity;
      mat.transparent = transparent;
      mat.depthWrite = !transparent;
      mat.needsUpdate = true;
    }
    if (o.userData.baseColor) mat.color.set(related && related !== 'plain' && !isSelected ? related : o.userData.baseColor);
    if (mat.emissive) {
            if (related && related !== 'plain' && !isSelected && !isHighlight) {
        mat.emissive.set(related);
        mat.emissiveIntensity = 0.7;
      } else if (isHighlight || isSelected) {
        mat.emissive.set(isHighlight ? QUIZ_COLOR : SELECT_COLOR);
        mat.emissiveIntensity = 0.55;
      } else {
        if (o.userData.baseEmissive) mat.emissive.copy(o.userData.baseEmissive);
        else mat.emissive.set('#000000');
        mat.emissiveIntensity = 1;
      }
    }
  });
}

// how far back the camera must be to show the whole model
function fitDistance(s, size) {
  const tan = Math.tan((s.camera.fov * Math.PI) / 360);
  const maxDim = Math.max(size.x, size.y, size.z, 0.01);
  // the second value keeps wide models (both arms) inside a narrow phone screen; full window height, because phone sheets open and close
  const aspect = Math.min(s.camera.aspect, s.renderer.domElement.clientWidth / window.innerHeight);
  return Math.max((maxDim / 2 / tan) * 1.7, (size.x / 2 / (tan * aspect)) * 1.15 + size.z / 2);
}

function fit(s) {
  const box = s.box;
  if (!box || box.isEmpty()) return;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const dist = fitDistance(s, size);
  s.camera.position.set(center.x, center.y, center.z + dist); // look at the front (anterior) of the patient
  s.camera.near = dist / 100;
  s.camera.far = dist * 30;
  s.camera.updateProjectionMatrix();
  s.controls.target.copy(center);
  s.controls.update();
  s.requestRender();
}

// The side a structure shows best from: across its thinnest direction, from outside the body, turned a little to keep depth.
// (+X is the patient's left, +Z the front.)
function bestSide(center, size) {
  const outward = center.x < 0 ? -1 : 1;
  const front = center.z < -0.03 ? -1 : 1;
  const fromSide = size.x < size.z * 0.8 && Math.abs(center.x) > 0.02;
  return new THREE.Vector3(outward * (fromSide ? 1 : Math.abs(center.x) > 0.02 ? 0.3 : 0), 0.05, front * (fromSide ? 0.45 : 1)).normalize();
}

// Move the camera to one or more structures (the first one must be loaded). False if it is not.
// lift moves the subject down the screen (as a share of its size), clear of bars over the top of the model.
function frameOn(s, { ids, pad, lift = 0 }) {
  const objs = ids.map((id) => s.content.getObjectByName(id));
  if (!objs[0]) return false;
  const box = new THREE.Box3();
  objs.forEach((o) => o && box.expandByObject(o));
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const radius = Math.max(size.length() / 2, 0.05); // small structures keep some surroundings
  const dist = (radius * pad) / Math.tan((s.camera.fov * Math.PI) / 360) / Math.min(1, s.camera.aspect);
  const side = bestSide(center, size);
  center.y += radius * lift;
  s.controls.target.copy(center);
  s.camera.position.copy(center).addScaledVector(side, dist);
  s.camera.near = dist / 100;
  s.camera.updateProjectionMatrix();
  s.controls.update();
  s.requestRender();
  return true;
}

// Coloured areas on the bones where a muscle starts and ends (data from tools/build-attachments.mjs)
const PATCH_COLORS = { origin: '#e5383b', insertion: '#3a86ff' };
function patchMeshes({ unit, shapes }, site) {
  const group = new THREE.Group();
  for (const end of ['origin', 'insertion']) {
    for (const name of site[end]) {
      const { at, p, i } = shapes[name];
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(p.map((v, k) => (v + at[k % 3]) * unit), 3));
      geo.setIndex(i);
      // the patch lies exactly on the bone, so pull it slightly towards the camera
      const mat = new THREE.MeshBasicMaterial({ color: PATCH_COLORS[end], side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      group.add(new THREE.Mesh(geo, mat));
    }
  }
  return group;
}

// ---- small branches: a dashed line from a vessel to the structure it feeds or drains ----
const TOUCHING = 0.003; // metres: closer than this needs no branch
const TOO_FAR = 0.06; // a guess over a longer way would mislead
function samplePoints(obj, max = 700) {
  const meshes = [];
  obj.traverse((o) => o.isMesh && meshes.push(o));
  const step = Math.ceil(meshes.reduce((n, m) => n + m.geometry.attributes.position.count, 0) / max);
  return meshes.flatMap((m) => {
    m.updateWorldMatrix(true, false);
    const pos = m.geometry.attributes.position;
    return Array.from({ length: Math.ceil(pos.count / step) }, (_, i) => new THREE.Vector3().fromBufferAttribute(pos, i * step).applyMatrix4(m.matrixWorld));
  });
}
function branchMeshes(s, targetId, branches) {
  const group = new THREE.Group();
  const target = s.content.getObjectByName(targetId);
  if (!target) return group;
  const ends = samplePoints(target);
  const middle = new THREE.Box3().setFromPoints(ends).getCenter(new THREE.Vector3());
  for (const { from, color } of branches) {
    const vessel = s.content.getObjectByName(from);
    if (!vessel) continue;
    let best = Infinity;
    let a, b;
    for (const p of samplePoints(vessel)) {
      for (const q of ends) {
        const d = p.distanceToSquared(q);
        if (d < best) [best, a, b] = [d, p, q];
      }
    }
    const gap = Math.sqrt(best);
    if (gap < TOUCHING || gap > TOO_FAR) continue;
    // run a little into the structure, with a slight bend so it does not look like a pointer line
    const end = b.clone().lerp(middle, Math.min(0.4, 0.012 / Math.max(b.distanceTo(middle), 0.001)));
    const bend = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, gap * 0.15, 0));
    const curve = new THREE.QuadraticBezierCurve3(a, bend, end);
    const dashes = Math.max(3, Math.round(curve.getLength() / 0.0085));
    const mesh = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.0018, (curve.getLength() / dashes) * 0.4, 3, 8), new THREE.MeshBasicMaterial({ color, toneMapped: false }), dashes);
    const m = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    for (let i = 0; i < dashes; i++) {
      const t = (i + 0.5) / dashes;
      turn.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, curve.getTangent(t));
      mesh.setMatrixAt(i, m.compose(curve.getPoint(t), turn, new THREE.Vector3(1, 1, 1)));
    }
    mesh.name = `branch:${from}`;
    group.add(mesh);
  }
  return group;
}

// ---- live hand: bend the finger bones ----
function clearPose(s) {
  if (!s.pose) return;
  for (const m of s.pose.meshes) {
    m.matrix.copy(m.userData.poseBase);
    m.matrixAutoUpdate = true;
    m.matrixWorldNeedsUpdate = true;
    m.userData.posed = false;
  }
  s.content.traverse((o) => {
    if (o.userData?.poseHide) o.userData.poseHide = false;
  });
  s.pose = null;
}

function buildPose(s, side, knownIds) {
  const byId = new Map();
  s.content.traverse((o) => {
    if (o.isMesh) {
      const id = structureIdFromObject(o, knownIds);
      if (id) byId.set(id, o);
    }
  });
  s.content.updateWorldMatrix(true, true);
  const worldPoints = (mesh) => {
    const pos = mesh.geometry.attributes.position;
    const v = new THREE.Vector3();
    const out = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z;
    }
    return out;
  };
  const centre = (ids) => {
    const c = new THREE.Vector3();
    let n = 0;
    for (const id of ids) {
      const m = byId.get(id);
      if (m) {
        c.add(new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()));
        n++;
      }
    }
    return n ? c.divideScalar(n) : null;
  };
  const flex = centre([boneId('flexor_digitorum_profundus', side), boneId('flexor_pollicis_longus', side)]);
  const ext = centre([boneId('extensor_digitorum', side), boneId('extensor_pollicis_longus', side)]);
  const palmar = flex && ext ? flex.sub(ext).normalize() : new THREE.Vector3(0, 0, 1);
  const rigs = {};
  const meshes = [];
  const box = new THREE.Box3();
  let found = 0;
  for (const [finger, bases] of Object.entries(FINGER_BONES)) {
    const ms = bases.map((b) => byId.get(boneId(b, side)));
    if (ms.some((m) => !m)) continue;
    const rig = buildFinger(ms.map(worldPoints), palmar);
    rig.bones = ms.slice(1);
    rigs[finger] = rig;
    ms.forEach((m) => {
      box.expandByObject(m);
      m.userData.poseBase = m.matrix.clone();
      m.userData.baseWorld = m.matrixWorld.clone();
      m.userData.parentInv = m.parent ? m.parent.matrixWorld.clone().invert() : new THREE.Matrix4();
      m.userData.posed = true;
      meshes.push(m);
    });
    found++;
  }
  if (!found) return null;
  const grown = box.clone().expandByScalar(box.getSize(new THREE.Vector3()).length() * 0.08);
  s.content.traverse((o) => {
    if (!o.isMesh || o.userData.posed) return;
    const id = structureIdFromObject(o, knownIds);
    if (!id || inferSystem(id) === 'Skeletal') return;
    if (grown.containsPoint(new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()))) o.userData.poseHide = true;
  });
  return { side, rigs, meshes, box, found };
}

function movePose(s, curls) {
  for (const [finger, rig] of Object.entries(s.pose.rigs)) {
    const mats = fingerMatrices(rig, curls[finger] ?? 0, finger);
    rig.bones.forEach((m, i) => {
      const world = mats[i].clone().multiply(m.userData.baseWorld);
      m.matrix.copy(m.userData.parentInv).multiply(world);
      m.matrixAutoUpdate = false;
      m.matrixWorldNeedsUpdate = true;
    });
  }
  s.requestRender();
}

function applyPose(s, p, side, curls) {
  if (!curls) {
    clearPose(s);
    applyAppearance(s, p);
    s.requestRender();
    return true;
  }
  if (s.pose && s.pose.side !== side) clearPose(s);
  if (!s.pose) {
    s.pose = buildPose(s, side, p.knownIds);
    if (!s.pose) return false;
    applyAppearance(s, p);
    const c = s.pose.box.getCenter(new THREE.Vector3());
    const size = s.pose.box.getSize(new THREE.Vector3()).length();
    const dist = size * 1.6;
    const dir = s.camera.position.clone().sub(s.controls.target).normalize();
    s.controls.target.copy(c);
    s.camera.position.copy(c).addScaledVector(dir, dist);
    s.camera.near = dist / 100;
    s.camera.updateProjectionMatrix();
    s.controls.update();
  }
  movePose(s, curls);
  return true;
}
const VIEW_DIRS = {
  front: [0, 0, 1],
  back: [0, 0, -1],
  left: [1, 0, 0], // the patient's left side (the camera is on the viewer's right of a front view)
  right: [-1, 0, 0],
  top: [0, 1, 0.001],
};

function setView(s, name) {
  const d = VIEW_DIRS[name];
  if (!d || !s.box || s.box.isEmpty()) return;
  const size = s.box.getSize(new THREE.Vector3());
  const center = s.box.getCenter(new THREE.Vector3());
  const dist = fitDistance(s, size);
  const v = new THREE.Vector3(...d).normalize().multiplyScalar(dist);
  s.camera.position.copy(center).add(v);
  s.controls.target.copy(center);
  s.controls.update();
  s.requestRender();
}

export default function Viewer3D({ groups, knownIds, selectedId, highlightId, hiddenIds, relatedMap, xray, focus, slice, resetSignal, viewCmd, poseApi, lowPower, ghost, frame, patches, site, branches, onPick, onHover }) {
  const mountRef = useRef(null);
  const sRef = useRef(null);
  const propsRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

    propsRef.current = { groups, knownIds, selectedId, highlightId, hiddenIds, relatedMap, xray, focus, ghost, slice, onPick, onHover };

  // ---- one-time setup ----
  useEffect(() => {
    const mount = mountRef.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !lowPower, alpha: true, powerPreference: 'default' });
    } catch {
      setError('Your browser or device could not start 3D graphics (WebGL). Try updating your browser, turning on hardware acceleration, or using another browser. The structure list still works.');
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.localClippingEnabled = false;
    const el = renderer.domElement;
    el.tabIndex = 0;
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', '3D anatomy view. Drag to rotate, scroll or pinch to zoom, right-drag to pan. Arrow keys also move the view.');
    mount.appendChild(el);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 100);
    scene.add(camera);
   const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();
scene.environment = envTex;
scene.environmentIntensity = 0.75;
scene.add(new THREE.HemisphereLight(0xffffff, 0x334455, 0.55));
const headlight = new THREE.DirectionalLight(0xffffff, 1.5);
headlight.position.set(0.4, 0.8, 1);
camera.add(headlight);
const rim = new THREE.DirectionalLight(0x9fc4ff, 0.9);
rim.position.set(-0.7, 0.4, -1);
camera.add(rim);
    const content = new THREE.Group();
    scene.add(content);

    const controls = new OrbitControls(camera, el);
    controls.enableDamping = false; // render-on-demand: no continuous loop needed
    controls.screenSpacePanning = true;
    controls.listenToKeyEvents(el);

    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    const s = { renderer, scene, camera, content, controls, plane, box: new THREE.Box3(), raf: 0, disposed: false, groupsKey: '', fancy: !lowPower};
    s.requestRender = () => {
      if (s.raf || s.disposed) return;
      s.raf = requestAnimationFrame(() => {
        s.raf = 0;
        if (!s.disposed) renderer.render(scene, camera);
      });
    };
    sRef.current = s;
    if (poseApi) poseApi.current = { apply: (side, curls) => applyPose(s, propsRef.current, side, curls) };
    controls.addEventListener('change', s.requestRender);

    const resize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      s.requestRender();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(mount);
    resize();

        const castOne = (clientX, clientY) => {
      const p = propsRef.current;
      const rect = el.getBoundingClientRect();
      ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const sliceActive = renderer.clippingPlanes.length > 0;
      for (const hit of raycaster.intersectObjects(content.children, true)) {
        if (!hit.object.visible) continue; // Raycaster ignores .visible, so filter here
        if (hit.object.userData.dim) continue; // faded structures are not pickable
        if (sliceActive && hit.point.y > plane.constant) continue; // do not pick clipped-away parts
        const id = structureIdFromObject(hit.object, p.knownIds);
        if (id) return { id, dist: hit.distance };
      }
      return null;
    };

    // The pointer ray plus four close neighbours: a thin nerve or vessel next to the pointer wins over
    // the big structure behind it, but only when it is not clearly deeper than what is directly under the pointer.
    const castAt = (clientX, clientY) => {
      const center = castOne(clientX, clientY);
      const tol = Math.max(0.002, s.box.getSize(new THREE.Vector3()).length() * 0.02);
      let best = center;
      for (const [dx, dy] of RING) {
        const h = castOne(clientX + dx, clientY + dy);
        if (!h || !isThin(h.id)) continue;
        if (!best) best = h;
        else if (!isThin(best.id)) {
          if (!center || h.dist <= center.dist + tol) best = h;
        } else if (h.dist < best.dist) best = h;
      }
      return best ? best.id : null;
    };

    let down = null;
    const onDown = (e) => {
      down = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      down = null;
      if (moved < 6) propsRef.current.onPick(castAt(e.clientX, e.clientY));
    };
    let lastHover = 0;
    const onMove = (e) => {
      if (e.pointerType === 'touch' || e.buttons) return;
      const now = performance.now();
      if (now - lastHover < 80) return;
      lastHover = now;
      const id = castAt(e.clientX, e.clientY);
      propsRef.current.onHover(id ? { id, x: e.clientX, y: e.clientY } : null);
    };
    const onLeave = () => propsRef.current.onHover(null);
    const onLost = (e) => {
      e.preventDefault();
      setError('The 3D view lost its graphics context (common on low-memory phones). Reload the page, or unload some regions to free memory.');
    };
    const onRestored = () => {
      setError('');
      s.requestRender();
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('webglcontextlost', onLost);
    el.addEventListener('webglcontextrestored', onRestored);

    setReady(true);
    return () => {
      s.disposed = true;
      if (s.raf) cancelAnimationFrame(s.raf);
      ro.disconnect();
      controls.dispose();
      // groups are owned by the app (they are re-added if this effect re-runs), so only detach them here
      content.clear();
      envTex.dispose();
      renderer.dispose();
      if (el.parentNode === mount) mount.removeChild(el);
      sRef.current = null;
      setReady(false);
    };
    // lowPower is read once on purpose; changing it needs a reload
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- sync loaded groups ----
  useEffect(() => {
    const s = sRef.current;
    if (!s || !ready) return;
    const key = groups.map((g) => g.uuid).join(',');
    const wasEmpty = s.groupsKey === '';
    s.content.clear();
    groups.forEach((g) => s.content.add(g));
    s.groupsKey = key;
    s.box = boundingBoxOf(groups);
    applyAppearance(s, propsRef.current);
    if (wasEmpty && groups.length) fit(s);
    else s.requestRender();
  }, [groups, ready]);

  // ---- appearance (selection, highlight, hide, focus) ----
  useEffect(() => {
    const s = sRef.current;
    if (!s || !ready) return;
    applyAppearance(s, propsRef.current);
    s.requestRender();
  }, [selectedId, highlightId, hiddenIds, relatedMap, xray, focus, ghost, ready, groups]);

  // ---- muscle attachment areas ----
  useEffect(() => {
    const s = sRef.current;
    if (!s || !ready || !patches || !site) return undefined;
    const group = patchMeshes(patches, site);
    s.scene.add(group);
    s.requestRender();
    return () => {
      s.scene.remove(group);
      group.children.forEach((m) => {
        m.geometry.dispose();
        m.material.dispose();
      });
      if (!s.disposed) s.requestRender();
    };
  }, [patches, site, ready]);

  // ---- small branches drawn between the vessels and the structure ----
  useEffect(() => {
    const s = sRef.current;
    if (!s || !ready || !branches?.length || !selectedId) return undefined;
    const group = branchMeshes(s, selectedId, branches);
    s.scene.add(group);
    s.requestRender();
    return () => {
      s.scene.remove(group);
      group.children.forEach((m) => {
        m.geometry.dispose();
        m.material.dispose();
        m.dispose();
      });
      if (!s.disposed) s.requestRender();
    };
  }, [branches, selectedId, groups, ready]);

  // ---- go to one structure (waits until its region has arrived) ----
  const framed = useRef(null);
  useEffect(() => {
    const s = sRef.current;
    if (s && ready && frame && framed.current !== frame && frameOn(s, frame)) framed.current = frame;
  }, [frame, groups, ready]);

  // ---- slice (cross-section style clipping) ----
  useEffect(() => {
    const s = sRef.current;
    if (!s || !ready) return;
    if (slice >= 0.995 || s.box.isEmpty()) {
      s.renderer.clippingPlanes = [];
    } else {
      s.plane.constant = s.box.min.y + slice * (s.box.max.y - s.box.min.y);
      s.renderer.clippingPlanes = [s.plane];
    }
    s.requestRender();
  }, [slice, ready, groups]);

  // ---- reset view ----
  useEffect(() => {
    const s = sRef.current;
    if (s && ready) fit(s);
  }, [resetSignal, ready]);

    // ---- view buttons (front, back, sides, top) ----
  useEffect(() => {
    const s = sRef.current;
    if (s && ready && viewCmd?.name) setView(s, viewCmd.name);
  }, [viewCmd, ready]);

  return (
    <div className="viewer" ref={mountRef}>
      {error && (
        <div className="viewer-error" role="alert">
          {error}
        </div>
      )}
      {!error && ready && groups.length === 0 && <div className="viewer-empty">Load a region to begin.</div>}
    </div>
  );
}
