import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { url, structureIdFromObject } from '../lib/atlas.js';
import { FINGER_BONES, boneId } from '../lib/pose.js';
import { buildRest, fitHand, CARPALS } from '../lib/mirror.js';

const ALL_BONES = [...CARPALS, ...Object.values(FINGER_BONES).flat()];

export default function MirrorMode({ groups, known, side, onSide, regionLoaded, onLoadRegion, onClose }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const run = useRef({ on: false, raf: 0, stream: null, landmarker: null, three: null, L: null, rig: null, lastSeen: 0 });
  const live = useRef({ groups, known, side, alpha: 0.6 });
  const [phase, setPhase] = useState('idle');
  const [error, setError] = useState('');
  const [alpha, setAlpha] = useState(0.6);
  const [msg, setMsg] = useState('');
  live.current = { groups, known, side, alpha };

  const stop = useCallback(() => {
    const r = run.current;
    r.on = false;
    cancelAnimationFrame(r.raf);
    r.stream?.getTracks().forEach((t) => t.stop());
    r.stream = null;
    try { r.landmarker?.close(); } catch { /* ignore */ }
    r.landmarker = null;
    if (r.three) { r.three.renderer.dispose(); r.three = null; }
    r.rig = null;
    r.L = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setPhase('idle');
  }, []);

  useEffect(() => {
    const hide = () => document.hidden && run.current.on && stop();
    document.addEventListener('visibilitychange', hide);
    return () => { document.removeEventListener('visibilitychange', hide); stop(); };
  }, [stop]);

  function buildRig() {
    const r = run.current;
    const { groups: gs, known: kn, side: sd } = live.current;
    const byId = new Map();
    gs.forEach((g) => {
      g.updateWorldMatrix(true, true);
      g.traverse((o) => {
        if (o.isMesh) {
          const id = structureIdFromObject(o, kn);
          if (id) byId.set(id, o);
        }
      });
    });
    const cache = new Map();
    const pointsOf = (base) => {
      if (cache.has(base)) return cache.get(base);
      const m = byId.get(boneId(base, sd));
      let out = null;
      if (m) {
        const pos = m.geometry.attributes.position;
        const v = new THREE.Vector3();
        out = new Float32Array(pos.count * 3);
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
          out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z;
        }
      }
      cache.set(base, out);
      return out;
    };
    const rest = buildRest(pointsOf);
    if (!rest) return null;
    const group = new THREE.Group();
    const items = [];
    for (const base of ALL_BONES) {
      const src = byId.get(boneId(base, sd));
      if (!src) continue;
      const mat = new THREE.MeshStandardMaterial({ color: '#efe6d2', roughness: 0.55, metalness: 0.05, transparent: true, opacity: live.current.alpha, depthWrite: true });
      const mesh = new THREE.Mesh(src.geometry, mat);
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      group.add(mesh);
      items.push({ base, mesh, baseWorld: src.matrixWorld.clone() });
    }
    r.three.scene.add(group);
    return { rest, group, items, side: sd };
  }

  function onResult(res, vw, vh) {
    const r = run.current;
    const t = r.three;
    const lm = res.landmarks?.[0];
    const now = performance.now();
    if (!lm) {
      if (r.rig && now - r.lastSeen > 500) r.rig.group.visible = false;
      t.renderer.render(t.scene, t.camera);
      return;
    }
    r.lastSeen = now;
    if (r.rig && r.rig.side !== live.current.side) { t.scene.remove(r.rig.group); r.rig = null; }
    if (!r.rig) {
      r.rig = buildRig();
      if (!r.rig) {
        setMsg('The hand bones are not loaded yet. Load the Upper limb region, then try again.');
        return;
      }
      setMsg('');
    }
    const P = lm.map((p) => new THREE.Vector3(p.x * vw, (1 - p.y) * vh, -p.z * vw));
    r.L = r.L && r.L.length === 21 ? r.L.map((v, i) => v.lerp(P[i], 0.55)) : P;
    const fit = fitHand(r.rig.rest, r.L);
    r.rig.group.visible = true;
    for (const it of r.rig.items) {
      const m = fit.get(it.base);
      if (!m) continue;
      it.mesh.matrix.multiplyMatrices(m, it.baseWorld);
      it.mesh.matrixWorldNeedsUpdate = true;
      it.mesh.material.opacity = live.current.alpha;
    }
    t.renderer.render(t.scene, t.camera);
  }

  async function start() {
    setError('');
    setPhase('starting');
    const r = run.current;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser or connection cannot use the camera. Open the site over HTTPS.');
      const modelUrl = url('mediapipe/hand_landmarker.task');
      const head = await fetch(modelUrl, { method: 'HEAD' }).catch(() => null);
      if (!head || !head.ok || (head.headers.get('content-type') || '').includes('text/html')) {
        throw new Error('The hand model file is missing. Run "npm run setup:hand" and deploy again.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 540 } }, audio: false });
      r.stream = stream;
      const v = videoRef.current;
      v.srcObject = stream;
      await v.play();
      const vw = v.videoWidth || 640;
      const vh = v.videoHeight || 480;
      const renderer = new THREE.WebGLRenderer({ canvas: canvasRef.current, alpha: true, antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(vw, vh, false);
      renderer.setClearColor(0x000000, 0);
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xffffff, 0x556677, 1.4));
      const key = new THREE.DirectionalLight(0xffffff, 1.4);
      key.position.set(0.3, 0.6, 1);
      scene.add(key);
      const camera = new THREE.OrthographicCamera(0, vw, vh, 0, -4000, 4000);
      camera.position.z = 100;
      r.three = { renderer, scene, camera };
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
      const fileset = await FilesetResolver.forVisionTasks(url('mediapipe/wasm'));
      const make = (delegate) => HandLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: modelUrl, delegate }, runningMode: 'VIDEO', numHands: 1 });
      try { r.landmarker = await make('GPU'); } catch { r.landmarker = await make('CPU'); }
      r.on = true;
      let last = -1;
      const tick = () => {
        if (!r.on) return;
        if (v.readyState >= 2 && v.currentTime !== last) {
          last = v.currentTime;
          try { onResult(r.landmarker.detectForVideo(v, performance.now()), vw, vh); } catch { /* skip a bad frame */ }
        }
        r.raf = requestAnimationFrame(tick);
      };
      setPhase('running');
      tick();
    } catch (e) {
      stop();
      const denied = e?.name === 'NotAllowedError' || e?.name === 'SecurityError';
      setError(
        denied
          ? 'Camera permission was refused. Allow the camera for this site in your browser settings, then try again.'
          : e?.name === 'NotFoundError'
            ? 'No camera was found on this device.'
            : String(e?.message || '').slice(0, 200) || 'Could not start the camera.'
      );
      setPhase('error');
    }
  }

  const running = phase === 'running' || phase === 'starting';
  return (
    <section className="mirror" aria-label="Mirror mode">
      <div className="mirror-bar">
        <strong>Mirror</strong>
        {!running ? <button className="primary" onClick={start}>Start camera</button> : <button onClick={stop}>Stop camera</button>}
        <label className="small">
          Show my{' '}
          <select value={side} onChange={(e) => onSide(e.target.value)}>
            <option value="r">right hand</option>
            <option value="l">left hand</option>
          </select>
        </label>
        <label className="small">
          Real hand showing through{' '}
          <input type="range" min="0.25" max="1" step="0.05" value={alpha} onChange={(e) => setAlpha(Number(e.target.value))} />
        </label>
        <button className="icon" onClick={() => { stop(); onClose(); }} aria-label="Close mirror mode">×</button>
      </div>
      {!regionLoaded && (
        <p className="small mirror-note">
          Load the <button className="link" onClick={onLoadRegion}>Upper limb</button> region first, so the hand bones are available.
        </p>
      )}
      {msg && <p className="small mirror-note">{msg}</p>}
      {error && <p className="small mirror-error" role="alert">{error}</p>}
      <div className="mirror-stage" hidden={!running}>
        <div className="mirror-flip">
          <video ref={videoRef} playsInline muted />
          <canvas ref={canvasRef} />
        </div>
      </div>
      {!running && !error && <p className="small mirror-note">Hold your hand up to the camera. The bones are drawn on top of your real hand. Nothing is uploaded.</p>}
    </section>
  );
}