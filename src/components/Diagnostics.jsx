import { useEffect, useMemo, useState } from 'react';
import { ITEMS, QUESTIONS, ROLE, STEPS } from '../data/venepuncture.js';

const ROLES = ['first', 'backup', 'avoid'];

export default function Diagnostics({ loadedNodes, regions, loading, onLoadRegion, nameOf, onMap, onFrame }) {
  const [side, setSide] = useState('r');
  const [mode, setMode] = useState('learn');
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);

  const ids = useMemo(() => ITEMS.map((i) => ({ ...i, node: `${i.id}_${side}` })), [side]);
  const missing = ids.filter((i) => !loadedNodes.has(i.node));
  const ready = missing.length === 0;
  const missingRegions = useMemo(() => {
    const out = new Map();
    for (const m of missing) {
      const r = regions.find((x) => x.nodes?.includes(m.node));
      if (r) out.set(r.id, r);
    }
    return [...out.values()];
  }, [missing, regions]);

  // light up the arm structures in the 3D view while this panel is open
  useEffect(() => {
    const map = new Map();
    ids.filter((i) => loadedNodes.has(i.node)).forEach((i) => map.set(i.node, ROLE[i.role].colour));
    onMap(map.size ? map : null);
    return () => onMap(null);
  }, [ids, loadedNodes, onMap]);

  // frame the elbow once everything needed is on screen
  useEffect(() => {
    if (ready) onFrame([ids[0].node]); // ids[0] is the first-choice vein, at the elbow
  }, [ready, side]); // eslint-disable-line react-hooks/exhaustive-deps

  const q = QUESTIONS[qi];
  const options = useMemo(() => {
    if (!q) return [];
    const rot = qi % q.options.length;
    return q.options.map((text, k) => ({ text, correct: k === 0 })).map((_, k, a) => a[(k + rot) % a.length]);
  }, [q, qi]);

  const answer = (o) => {
    if (picked) return;
    setPicked(o);
    if (o.correct) setScore((s) => s + 1);
  };
  const next = () => {
    setPicked(null);
    setQi((i) => i + 1);
  };
  const restart = () => {
    setQi(0);
    setPicked(null);
    setScore(0);
  };

  return (
    <section className="card dx">
      <h2>Venepuncture: choosing a vein</h2>
      <p className="small muted">Learning aid, draft content. Always follow your laboratory SOP.</p>

      <div className="dx-row">
        <div role="group" aria-label="Arm">
          <button className={side === 'r' ? 'chip on' : 'chip'} aria-pressed={side === 'r'} onClick={() => setSide('r')}>Right arm</button>
          <button className={side === 'l' ? 'chip on' : 'chip'} aria-pressed={side === 'l'} onClick={() => setSide('l')}>Left arm</button>
        </div>
        <div role="group" aria-label="Mode">
          <button className={mode === 'learn' ? 'chip on' : 'chip'} aria-pressed={mode === 'learn'} onClick={() => setMode('learn')}>Learn</button>
          <button className={mode === 'test' ? 'chip on' : 'chip'} aria-pressed={mode === 'test'} onClick={() => { setMode('test'); restart(); }}>Test</button>
        </div>
      </div>

      {!ready && (
        <div className="dx-load">
          <p className="small">The arm veins, artery and nerves are not on screen yet.</p>
          {missingRegions.length === 0 && <p className="small muted">None of the loaded regions contains them. Check that the upper limb region has been built.</p>}
          {missingRegions.map((r) => (
            <button key={r.id} className="primary" disabled={loading} onClick={() => onLoadRegion(r)}>
              {loading ? 'Loading…' : `Load ${r.label}`}
            </button>
          ))}
        </div>
      )}

      {ready && mode === 'learn' && (
        <>
          <ul className="dx-legend" aria-label="Colour key">
            {ROLES.map((r) => (
              <li key={r}><i style={{ background: ROLE[r].colour }} /> {ROLE[r].label}</li>
            ))}
          </ul>
          {ROLES.map((r) => (
            <div key={r} className="dx-group">
              <h3 style={{ color: ROLE[r].colour }}>{ROLE[r].label}</h3>
              <ul className="dx-list">
                {ids.filter((i) => i.role === r).map((i) => (
                  <li key={i.node}>
                    <button className="link" onClick={() => onFrame([i.node])}>{nameOf(i.node)}</button>
                    <p className="small">{i.why}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <h3>Steps in brief</h3>
          <ol className="small dx-steps">
            {STEPS.map((s) => <li key={s}>{s}</li>)}
          </ol>
        </>
      )}

      {ready && mode === 'test' && (
        <div className="dx-test">
          {q ? (
            <>
              <p className="small muted">Question {qi + 1} of {QUESTIONS.length}</p>
              <p><strong>{q.q}</strong></p>
              <ul className="dx-options">
                {options.map((o) => (
                  <li key={o.text}>
                    <button
                      className={picked ? (o.correct ? 'opt right' : o === picked ? 'opt wrong' : 'opt') : 'opt'}
                      disabled={!!picked}
                      onClick={() => answer(o)}
                    >
                      {o.text}
                    </button>
                  </li>
                ))}
              </ul>
              {picked && (
                <div role="status">
                  <p className="small"><strong>{picked.correct ? 'Correct. ' : 'Not quite. '}</strong>{q.why}</p>
                  <button className="primary" onClick={next}>{qi + 1 < QUESTIONS.length ? 'Next question' : 'See result'}</button>
                </div>
              )}
            </>
          ) : (
            <div role="status">
              <p><strong>You scored {score} out of {QUESTIONS.length}.</strong></p>
              <button className="primary" onClick={restart}>Try again</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
