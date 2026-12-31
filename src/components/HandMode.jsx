import { useCallback, useEffect, useRef, useState } from 'react';
import { url } from '../lib/atlas.js';
import { FINGERS, STATE_INFO, analyse, classify, highlightsFor } from '../lib/hand.js';

const EDGES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
const LABEL = { thumb: 'Thumb', index: 'Index', middle: 'Middle', ring: 'Ring', little: 'Little' };

/**
 * Live hand mode: reads the camera in the browser (nothing is uploaded), measures finger curl with MediaPipe,
 * names the pose and asks the 3D viewer to light up the forearm muscles that lead it.
 */
export default function HandMode({ known, regionLoaded, onLoadRegion, side, onSide, isolate, onIsolate, onPose, nameOf, onHighlight, onSelect, onClose }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const run = useRef({ on: false, raf: 0, stream: null, landmarker: null, curls: null, state: 'partial', pending: 'partial', same: 0, lastUi: 0, lastSeen: 0 });
  const sideRef = useRef(side);
  const knownRef = useRef(known);
  const moveRef = useRef(true);
const [moveBones, setMoveBones] = useState(true);
const [poseMsg, setPoseMsg] = useState('');
moveRef.current = moveBones;
  sideRef.current = side;
  knownRef.current = known;
  const [phase, setPhase] = useState('idle'); // idle | starting | running | error
  const [error, setError] = useState('');
  const [ui, setUi] = useState({ seen: false, state: 'partial', curls: null });
  const [ids, setIds] = useState([]);

  const stop = useCallback(() => {
    const r = run.current;
    r.on = false;
    cancelAnimationFrame(r.raf);
    r.stream?.getTracks().forEach((t) => t.stop());
    r.stream = null;
    try {
      r.landmarker?.close();
    } catch {
      /* ignore */
    }
    r.landmarker = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    const c = canvasRef.current;
    c?.getContext('2d')?.clearRect(0, 0, c.width, c.height);
    onHighlight(null);
    onPose?.(sideRef.current, null);
    setIds([]);
    setPhase('idle');
  }, [onHighlight]);

  // the camera must never stay on after the panel closes or the page hides
  useEffect(() => {
    const hide = () => document.hidden && run.current.on && stop();
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      stop();
    };
  }, [stop]);


  useEffect(() => {
  if (!moveBones) {
    onPose?.(sideRef.current, null);
    setPoseMsg('');
  }
}, [moveBones, onPose]);

  // switching hand side re-lights the right arm straight away
  useEffect(() => {
    const r = run.current;
    if (!r.on) return;
    const m = highlightsFor(r.state, side, knownRef.current);
    onHighlight(m);
    setIds([...m.keys()]);
  }, [side, onHighlight]);

  function draw(lm) {
    const c = canvasRef.current;
    const v = videoRef.current;
    if (!c || !v) return;
    if (c.width !== v.videoWidth) {
      c.width = v.videoWidth || 640;
      c.height = v.videoHeight || 480;
    }
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    if (!lm) return;
    g.lineWidth = 3;
    g.strokeStyle = '#5ad1c0';
    g.beginPath();
    for (const [a, b] of EDGES) {
      g.moveTo(lm[a].x * c.width, lm[a].y * c.height);
      g.lineTo(lm[b].x * c.width, lm[b].y * c.height);
    }
    g.stroke();
    g.fillStyle = '#ffb000';
    for (const p of lm) {
      g.beginPath();
      g.arc(p.x * c.width, p.y * c.height, 4, 0, 6.3);
      g.fill();
    }
  }

  function onFrame(res) {
    const r = run.current;
    const now = performance.now();
    const world = res.worldLandmarks?.[0];
    const a = world ? analyse(world) : null;
    draw(res.landmarks?.[0] || null);
    if (!a) {
      if (now - r.lastSeen > 700 && r.curls) {
        r.curls = null;
        r.state = 'partial';
        r.same = 0;
        onHighlight(null);
        onPose?.(sideRef.current, null);
        setIds([]);
        setUi({ seen: false, state: 'partial', curls: null });
      }
      return;
    }
    r.lastSeen = now;
    // smooth the curls a little, and only change the pose after it has held for 4 frames (no flicker)
    r.curls = r.curls ? Object.fromEntries(FINGERS.map((f) => [f, r.curls[f] * 0.6 + a.curls[f] * 0.4])) : a.curls;
    if (moveRef.current && onPose) {
  const ok = onPose(sideRef.current, r.curls);
  setPoseMsg(ok ? '' : 'The hand bones are not loaded yet. Press Load upper limb, or wait a moment.');
}

    const seen = classify({ curls: r.curls, pinch: a.pinch, spread: a.spread });
    if (seen === r.pending) r.same++;
    else {
      r.pending = seen;
      r.same = 1;
    }
    let changed = false;
    if (r.same >= 4 && r.state !== r.pending) {
      r.state = r.pending;
      changed = true;
    }
    if (changed) {
      const m = highlightsFor(r.state, sideRef.current, knownRef.current);
      onHighlight(m);
      setIds([...m.keys()]);
    }
    if (changed || now - r.lastUi > 90) {
      r.lastUi = now;
      setUi({ seen: true, state: r.state, curls: r.curls });
    }
  }

  async function start() {
    setError('');
    setPhase('starting');
    const r = run.current;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser or connection cannot use the camera. Open the site over HTTPS.');
      // check the model file first: a missing file would otherwise come back as a confusing error later
      const modelUrl = url('mediapipe/hand_landmarker.task');
      const head = await fetch(modelUrl, { method: 'HEAD' }).catch(() => null);
      if (!head || !head.ok || (head.headers.get('content-type') || '').includes('text/html')) {
        throw new Error('The hand model file is missing. Run "npm run setup:hand" and deploy again.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      r.stream = stream;
      const v = videoRef.current;
      v.srcObject = stream;
      await v.play();
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
      const fileset = await FilesetResolver.forVisionTasks(url('mediapipe/wasm'));
      const make = (delegate) => HandLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: modelUrl, delegate }, runningMode: 'VIDEO', numHands: 1 });
      try {
        r.landmarker = await make('GPU');
      } catch {
        r.landmarker = await make('CPU'); // older phones and some browsers have no usable GPU delegate
      }
      r.on = true;
      r.curls = null;
      r.state = 'partial';
      let last = -1;
      const tick = () => {
        if (!r.on) return;
        if (v.readyState >= 2 && v.currentTime !== last) {
          last = v.currentTime;
          try {
            onFrame(r.landmarker.detectForVideo(v, performance.now()));
          } catch {
            /* skip a bad frame */
          }
        }
        r.raf = requestAnimationFrame(tick);
      };
      setPhase('running');
      tick();
    } catch (e) {
      r.stream?.getTracks().forEach((t) => t.stop());
      r.stream = null;
      r.on = false;
      const denied = e?.name === 'NotAllowedError' || e?.name === 'SecurityError';
      const raw = String(e?.message || '');
      setError(
        denied
          ? 'Camera permission was refused. Allow the camera for this site in your browser settings, then try again.'
          : e?.name === 'NotFoundError'
            ? 'No camera was found on this device.'
            : /zip archive|StartGraph|Initialize was not ok/.test(raw)
              ? 'The hand model file looks damaged. Delete public/mediapipe/hand_landmarker.task, run "npm run setup:hand" and deploy again.'
              : raw.slice(0, 200) || 'Could not start the camera.'
      );
      setPhase('error');
    }
  }

  const info = STATE_INFO[ui.state] || STATE_INFO.partial;
  return (
    <section className="hand-panel" aria-label="Live hand mode">
      <div className="hand-head">
        <strong>Live hand</strong>
        <button className="icon" onClick={() => { stop(); onClose(); }} aria-label="Close live hand mode">
          ×
        </button>
      </div>

      {!regionLoaded && (
        <p className="small">
          Load the <button className="link" onClick={onLoadRegion}>Upper limb</button> region first, so there are muscles to light up.
        </p>
      )}

      <div className="hand-cam" hidden={phase !== 'running' && phase !== 'starting'}>
        <video ref={videoRef} playsInline muted />
        <canvas ref={canvasRef} />
      </div>

      <div className="row">
        {phase === 'running' || phase === 'starting' ? (
          <button onClick={stop}>{phase === 'starting' ? 'Starting…' : 'Stop camera'}</button>
        ) : (
          <button className="primary" onClick={start}>Start camera</button>
        )}
        <label className="small">
          Show my{' '}
          <select value={side} onChange={(e) => onSide(e.target.value)} aria-label="Which hand">
            <option value="r">right hand</option>
            <option value="l">left hand</option>
          </select>
        </label>
      </div>

      {phase === 'idle' && <p className="small muted">Your camera video stays on this device. Nothing is uploaded or saved. The first start downloads about 20 MB of tracking files, then they are kept for next time.</p>}
      {phase === 'error' && <p className="bad-text small" role="alert">{error}</p>}

      {phase === 'running' && (
        <>
          {!ui.seen && <p className="small muted">Hold your hand in view, palm or back towards the camera.</p>}
          {ui.seen && (
            <>
              <div className="curls" aria-label="Finger curl">
                {FINGERS.map((f) => (
                  <div className="curl" key={f}>
                    <span className="small muted">{LABEL[f]}</span>
                    <div className="bar"><span style={{ width: `${Math.round((ui.curls?.[f] ?? 0) * 100)}%` }} /></div>
                  </div>
                ))}
              </div>
              <p className="hand-state"><strong>{info.label}</strong></p>
              <p className="small">{info.text}</p>
              {ids.length > 0 && (
                <div className="chips">
                  {ids.map((id) => (
                    <button key={id} className="chip" onClick={() => onSelect(id)} disabled={!known.has(id)}>
                      {nameOf(id)}
                    </button>
                  ))}
                </div>
              )}
              <label className="small hand-iso">
                <input type="checkbox" checked={moveBones} onChange={(e) => setMoveBones(e.target.checked)} /> Move the 3D finger bones with mine
              </label>
              {poseMsg && <p className="hand-note">{poseMsg}</p>}
              <label className="small hand-iso">
                <input type="checkbox" checked={isolate} onChange={(e) => onIsolate(e.target.checked)} /> Fade everything else
              </label>
            </>
          )}
          <p className="small muted">Draft teaching summary, simplified: movements involve more muscles than the ones lit. Not yet lecturer reviewed.</p>
        </>
      )}
    </section>
  );
}