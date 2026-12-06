import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Viewer3D from './components/Viewer3D.jsx';
import StructureCard from './components/StructureCard.jsx';
import Quiz from './components/Quiz.jsx';
import About from './components/About.jsx';
import { CONFIG } from './config.js';
import { autoQuality, disposeGroup, fetchJson, formatBytes, loadRegionGroup } from './lib/atlas.js';
import { load, save } from './lib/storage.js';
import { eligible } from './lib/quiz.js';
import { SYSTEM_TINT, TINT_BY_SYSTEM } from './lib/systems.js';

export default function App() {
  const [data, setData] = useState(null); // { regions, structures }
  const [loadError, setLoadError] = useState('');
  const [quality, setQuality] = useState(() => load('quality', 'auto')); // auto | high | low
  const [status, setStatus] = useState({}); // regionId -> { state, progress, error }
  const [groups, setGroups] = useState([]); // [{ regionId, group }]
  const groupMap = useRef(new Map());
  const [tab, setTab] = useState('explore'); // explore | quiz | about
  const [selectedId, setSelectedId] = useState(null);
  const [hiddenIds, setHiddenIds] = useState(() => new Set());
  const [focus, setFocus] = useState(false);
  const [slice, setSlice] = useState(1);
  const [resetSignal, setResetSignal] = useState(0);
  const [query, setQuery] = useState('');
  const [hover, setHover] = useState(null);
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [highlightId, setHighlightId] = useState(null);
  const [quizActive, setQuizActive] = useState(false);
  const [lastPick, setLastPick] = useState({ id: null, n: 0 });
  const pickCounter = useRef(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchJson('data/regions.json'), fetchJson('data/structures.json')])
      .then(([r, s]) => {
        if (!cancelled) setData({ regions: r.regions, structures: s.structures });
      })
      .catch((e) => !cancelled && setLoadError(e.message || 'Could not load atlas data.'));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  // free GPU memory when the page is closed
  useEffect(() => {
    const map = groupMap.current;
    return () => {
      map.forEach((g) => disposeGroup(g));
      map.clear();
    };
  }, []);

  const structuresById = useMemo(() => new Map((data?.structures ?? []).map((s) => [s.id, s])), [data]);
  const knownIds = useMemo(() => new Set((data?.regions ?? []).flatMap((r) => r.nodes)), [data]);
  const regionById = useMemo(() => new Map((data?.regions ?? []).map((r) => [r.id, r])), [data]);
  const effectiveQuality = quality === 'auto' ? autoQuality() : quality;
  const anyPlaceholder = (data?.regions ?? []).some((r) => r.placeholder);
  const loadedNodes = useMemo(() => {
    const set = new Set();
    for (const { regionId } of groups) regionById.get(regionId)?.nodes.forEach((n) => set.add(n));
    return set;
  }, [groups, regionById]);
  const visibleStructures = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.structures ?? [])
      .filter((s) => loadedNodes.has(s.id))
      .filter((s) => !q || s.name_en.toLowerCase().includes(q) || (s.name_la || '').toLowerCase().includes(q) || (s.system || '').toLowerCase().includes(q))
      .sort((a, b) => a.name_en.localeCompare(b.name_en));
  }, [data, loadedNodes, query]);
  const quizPool = useMemo(() => {
    const pool = eligible(data?.structures ?? [], loadedNodes);
    return CONFIG.quizOnlyReviewed ? pool.filter((s) => s.status === 'reviewed') : pool;
  }, [data, loadedNodes]);

  const loadRegion = useCallback(
    async (region) => {
      const st = status[region.id]?.state;
      if (st === 'loading' || st === 'ready') return;
      const file = region.files[effectiveQuality] || region.files.high;
      setStatus((s) => ({ ...s, [region.id]: { state: 'loading', progress: 0 } }));
      try {
        const group = await loadRegionGroup(file.path, (p) => setStatus((s) => ({ ...s, [region.id]: { state: 'loading', progress: p } })));
        groupMap.current.set(region.id, group);
        setGroups((g) => [...g, { regionId: region.id, group }].sort((a, b) => regionById.get(a.regionId).order - regionById.get(b.regionId).order));
        setStatus((s) => ({ ...s, [region.id]: { state: 'ready', progress: 1 } }));
      } catch (e) {
        setStatus((s) => ({
          ...s,
          [region.id]: { state: 'error', progress: 0, error: online ? 'Download failed. Check your connection and try again.' : 'You are offline and this region was not saved on this device yet.' },
        }));
      }
    },
    [status, effectiveQuality, regionById, online]
  );

  const unloadRegion = useCallback(
    (region) => {
      const g = groupMap.current.get(region.id);
      if (g) {
        disposeGroup(g);
        groupMap.current.delete(region.id);
      }
      setGroups((list) => list.filter((x) => x.regionId !== region.id));
      setStatus((s) => ({ ...s, [region.id]: { state: 'idle', progress: 0 } }));
      if (selectedId && region.nodes.includes(selectedId)) setSelectedId(null);
      setHiddenIds((h) => new Set([...h].filter((id) => !region.nodes.includes(id))));
    },
    [selectedId]
  );

  const onPick = useCallback(
    (id) => {
      if (tab === 'quiz') {
        pickCounter.current += 1;
        setLastPick({ id, n: pickCounter.current });
      } else {
        setSelectedId(id);
        if (!id) setFocus(false);
      }
    },
    [tab]
  );

  const groupObjects = useMemo(() => groups.map((g) => g.group), [groups]);
  const selected = selectedId ? structuresById.get(selectedId) : null;
  const selectedRegion = selectedId ? (data?.regions ?? []).find((r) => r.nodes.includes(selectedId)) : null;
  const lowPower = effectiveQuality === 'low';
  const quizFocus = tab === 'quiz' && !!highlightId;

  function setQualityPref(q) {
    setQuality(q);
    save('quality', q);
  }

  function toggleHidden(id) {
    setHiddenIds((h) => {
      const n = new Set(h);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }

  if (loadError) {
    return (
      <div className="fatal" role="alert">
        <h1>Could not start the atlas</h1>
        <p>{loadError}</p>
        <p className="small">If you are developing: run <code>npm run setup:demo</code> first. If you are a student: check your connection and reload.</p>
        <button onClick={() => window.location.reload()}>Reload</button>
      </div>
    );
  }
  if (!data) return <div className="fatal">Loading atlas…</div>;

  return (
    <div className="app">
      <header className="topbar">
        <h1>{CONFIG.appName}</h1>
        <nav aria-label="Sections">
          {['explore', 'quiz', 'about'].map((t) => (
            <button key={t} className={tab === t ? 'tab active' : 'tab'} aria-pressed={tab === t} onClick={() => setTab(t)}>
              {t === 'explore' ? 'Explore' : t === 'quiz' ? 'Quiz' : 'About'}
            </button>
          ))}
        </nav>
      </header>

      {anyPlaceholder && (
        <div className="banner-warn" role="status">
          DEMO MODE: the shapes you see are crude placeholders, not real anatomy. Do not use for study.
        </div>
      )}
      {!online && (
        <div className="banner-info" role="status">
          You are offline. Regions you opened before are still available.
        </div>
      )}

      <main className="layout">
        <aside className="side" aria-label="Regions and structures">
          <h2>Regions</h2>
          <ul className="regions">
            {data.regions.map((r) => {
              const st = status[r.id]?.state || 'idle';
              const file = r.files[effectiveQuality] || r.files.high;
              return (
                <li key={r.id}>
                  <div className="region-row">
                    <span>{r.label}</span>
                    {st === 'ready' ? (
                      <button onClick={() => unloadRegion(r)} aria-label={`Unload ${r.label}`}>
                        Unload
                      </button>
                    ) : st === 'loading' ? (
                      <span className="muted small">Loading {Math.round((status[r.id]?.progress || 0) * 100) || '…'}%</span>
                    ) : (
                      <button className="primary" onClick={() => loadRegion(r)} aria-label={`Load ${r.label}, ${formatBytes(file.bytes)}`}>
                        Load ({formatBytes(file.bytes)})
                      </button>
                    )}
                  </div>
                  {st === 'error' && <p className="bad-text small">{status[r.id].error}</p>}
                </li>
              );
            })}
          </ul>
          <label className="small">
            Download quality{' '}
            <select value={quality} onChange={(e) => setQualityPref(e.target.value)}>
              <option value="auto">Auto ({autoQuality()})</option>
              <option value="high">High detail (bigger)</option>
              <option value="low">Data saver (smaller)</option>
            </select>
          </label>
          <p className="small muted">Applies to regions you load next. Loaded regions are saved on this device for offline use.</p>
                    {TINT_BY_SYSTEM && (
            <div className="small" aria-label="Colour key">
              <strong>Colour key</strong>
              <ul style={{ listStyle: 'none', padding: 0, margin: '6px 0 12px', display: 'grid', gap: 4 }}>
                {[
                  ['Bones and cartilage', SYSTEM_TINT.Skeletal],
                  ['Muscles', SYSTEM_TINT.Muscular],
                  ['Nerves', SYSTEM_TINT.Nervous],
                  ['Arteries', '#d9534f'],
                  ['Veins', '#5b6fe0'],
                ].map(([label, color]) => (
                  <li key={label} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span aria-hidden="true" style={{ width: 14, height: 14, borderRadius: 3, background: color, display: 'inline-block' }} />
                    {label}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <h2>Structures</h2>
          <input type="search" placeholder="Search name or system" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search structures" />
          {tab === 'quiz' && <p className="small muted">The list is hidden during the quiz so it does not give away answers.</p>}
          {tab !== 'quiz' && (
            <ul className="list">
              {visibleStructures.length === 0 && <li className="muted small">Load a region to see its structures.</li>}
              {visibleStructures.map((s) => (
                <li key={s.id}>
                  <button className={s.id === selectedId ? 'item active' : 'item'} onClick={() => setSelectedId(s.id)}>
                    {s.name_en} {hiddenIds.has(s.id) && <span className="muted">(hidden)</span>}
                    {s.status !== 'reviewed' && <span className="dot" title="Draft – not yet reviewed" aria-label="draft" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <section className="stage">
          <div className="toolbar">
            <button onClick={() => setResetSignal((n) => n + 1)}>Reset view</button>
            <button onClick={() => setHiddenIds(new Set())} disabled={hiddenIds.size === 0}>
              Show all
            </button>
            <label className="slice">
              Slice: hide everything above this level
              <input type="range" min="0" max="1" step="0.01" value={slice} onChange={(e) => setSlice(Number(e.target.value))} aria-label="Slice level: lower values hide more of the model from the top" />
            </label>
          </div>
          <Viewer3D
            groups={groupObjects}
            knownIds={knownIds}
            selectedId={tab === 'quiz' ? null : selectedId}
            highlightId={tab === 'quiz' ? highlightId : null}
            hiddenIds={hiddenIds}
            focus={tab === 'quiz' ? quizFocus : focus}
            slice={slice}
            resetSignal={resetSignal}
            lowPower={lowPower}
            onPick={onPick}
            onHover={setHover}
          />
          {hover && tab !== 'quiz' && (
            <div className="tooltip" style={{ left: hover.x + 12, top: hover.y + 12 }}>
              {structuresById.get(hover.id)?.name_en || hover.id}
            </div>
          )}
          <p className="small muted slice-note">The slice only hides parts above a level. It is not real cross-sectional imaging.</p>
        </section>

        <aside className="detail" aria-label="Details">
          {tab === 'explore' && !selectedId && (
            <section className="card">
              <h2>How to use</h2>
              <ul className="small">
                <li>Load a region on the left (the size is shown first, so you control data use).</li>
                <li>Drag to rotate, scroll or pinch to zoom, right-drag to pan.</li>
                <li>Click a structure or pick it from the list.</li>
                <li>Orange glow = selected. Use Isolate to dim everything else.</li>
              </ul>
              <p className="small muted">{CONFIG.disclaimer}</p>
            </section>
          )}
          {tab === 'explore' && selectedId && (
            <StructureCard
              structure={selected}
              nodeId={selectedId}
              hidden={hiddenIds.has(selectedId)}
              focus={focus}
              placeholder={!!selectedRegion?.placeholder}
              onToggleHidden={() => toggleHidden(selectedId)}
              onToggleFocus={() => setFocus((f) => !f)}
              onClose={() => {
                setSelectedId(null);
                setFocus(false);
              }}
            />
          )}
          {tab === 'quiz' && (
            <Quiz
              pool={quizPool}
              nameOf={(id) => structuresById.get(id)?.name_en || id}
              lastPick={lastPick}
              onHighlight={setHighlightId}
              onActive={setQuizActive}
            />
          )}
          {tab === 'about' && <About onClose={() => setTab('explore')} anyPlaceholder={anyPlaceholder} />}
          {quizActive && tab !== 'quiz' && <p className="small muted">A quiz is in progress.</p>}
        </aside>
      </main>

      <footer className="footer small">
        <span>{CONFIG.disclaimer}</span> <button className="link" onClick={() => setTab('about')}>Credits &amp; licences</button>
      </footer>
    </div>
  );
}
