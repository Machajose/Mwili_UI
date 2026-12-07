import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { boundingBoxOf, structureIdFromObject } from '../lib/atlas.js';
import { inferSystem } from '../lib/systems.js';

const SELECT_COLOR = '#ffb000';
const QUIZ_COLOR = '#00c2ff';

const RING = [[6, 0], [-6, 0], [0, 6], [0, -6]]; // extra pointer samples (pixels) so thin nerves and vessels are easy to hit
const isThin = (id) => {
  const sys = inferSystem(id);
  return sys === 'Nervous' || sys === 'Cardiovascular';
};

function applyAppearance(s, p) {
  const focusId = p.highlightId || p.selectedId;
  s.content.traverse((o) => {
    if (!o.isMesh) return;
    const id = structureIdFromObject(o, p.knownIds);
    o.visible = !(id && p.hiddenIds.has(id));
    const mat = o.material;
    const isHighlight = id && id === p.highlightId;
    const isSelected = id && id === p.selectedId && !p.highlightId;
        if (id && o.userData.sys === undefined) o.userData.sys = inferSystem(id);
        const related = id ? p.relatedMap?.get(id) : undefined; // supply view: colour of the linked nerve / artery / supplied structure
    const dim = !!(p.focus && focusId && id !== focusId && !related);
        // X-ray: muscles turn see-through so the bones and organs under them show; the selected muscle stays solid
    const fade = !!(p.xray && o.userData.sys === 'Muscular' && !isSelected && !isHighlight && !related && !dim);
          o.userData.dim = dim || fade; // faded structures must not catch the pointer
    const targetOpacity = dim ? 0.1 : fade ? 0.22 : o.userData.baseOpacity ?? 1;
    const transparent = dim || fade || (o.userData.baseOpacity ?? 1) < 1;
    if (mat.opacity !== targetOpacity || mat.transparent !== transparent) {
      mat.opacity = targetOpacity;
      mat.transparent = transparent;
      mat.depthWrite = !(dim || fade);
      mat.needsUpdate = true;
    }
    if (mat.emissive) {
            if (related && !isSelected && !isHighlight) {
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

function fit(s) {
  const box = s.box;
  if (!box || box.isEmpty()) return;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.01);
  const dist = (maxDim / 2 / Math.tan((s.camera.fov * Math.PI) / 360)) * 1.7;
  s.camera.position.set(center.x, center.y, center.z + dist); // look at the front (anterior) of the patient
  s.camera.near = dist / 100;
  s.camera.far = dist * 30;
  s.camera.updateProjectionMatrix();
  s.controls.target.copy(center);
  s.controls.update();
  s.requestRender();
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
  const maxDim = Math.max(size.x, size.y, size.z, 0.01);
  const dist = (maxDim / 2 / Math.tan((s.camera.fov * Math.PI) / 360)) * 1.7;
  const v = new THREE.Vector3(...d).normalize().multiplyScalar(dist);
  s.camera.position.copy(center).add(v);
  s.controls.target.copy(center);
  s.controls.update();
  s.requestRender();
}

export default function Viewer3D({ groups, knownIds, selectedId, highlightId, hiddenIds, relatedMap, xray, focus, slice, resetSignal, viewCmd, lowPower, onPick, onHover }) {
  const mountRef = useRef(null);
  const sRef = useRef(null);
  const propsRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

    propsRef.current = { groups, knownIds, selectedId, highlightId, hiddenIds, relatedMap, xray, focus, slice, onPick, onHover };

  // ---- one-time setup ----
  useEffect(() => {
    const mount = mountRef.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !lowPower, powerPreference: 'default' });
    } catch {
      setError('Your browser or device could not start 3D graphics (WebGL). Try updating your browser, turning on hardware acceleration, or using another browser. The structure list still works.');
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2));
    renderer.setClearColor(0x0f1720, 1);
    renderer.localClippingEnabled = false;
    const el = renderer.domElement;
    el.tabIndex = 0;
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', '3D anatomy view. Drag to rotate, scroll or pinch to zoom, right-drag to pan. Arrow keys also move the view.');
    mount.appendChild(el);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 100);
    scene.add(camera);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1.15));
    const headlight = new THREE.DirectionalLight(0xffffff, 1.6);
    headlight.position.set(0.4, 0.8, 1);
    camera.add(headlight);
    const content = new THREE.Group();
    scene.add(content);

    const controls = new OrbitControls(camera, el);
    controls.enableDamping = false; // render-on-demand: no continuous loop needed
    controls.screenSpacePanning = true;
    controls.listenToKeyEvents(el);

    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    const s = { renderer, scene, camera, content, controls, plane, box: new THREE.Box3(), raf: 0, disposed: false, groupsKey: '' };
    s.requestRender = () => {
      if (s.raf || s.disposed) return;
      s.raf = requestAnimationFrame(() => {
        s.raf = 0;
        if (!s.disposed) renderer.render(scene, camera);
      });
    };
    sRef.current = s;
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
  }, [selectedId, highlightId, hiddenIds, relatedMap, xray, focus, ready, groups]);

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
      {!error && ready && groups.length === 0 && <div className="viewer-empty">Load a region from the left to begin.</div>}
    </div>
  );
}
