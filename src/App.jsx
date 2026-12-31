import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Viewer3D from './components/Viewer3D.jsx';
import StructureCard from './components/StructureCard.jsx';
import Quiz from './components/Quiz.jsx';
import About from './components/About.jsx';
import HandMode from './components/HandMode.jsx';
import { CONFIG } from './config.js';
import { QUALITY_LABEL, autoQuality, disposeGroup, fetchJson, formatBytes, loadRegionGroup, pickFile } from './lib/atlas.js';
import { load, save } from './lib/storage.js';
import { eligible } from './lib/quiz.js';
import { LAYERS, inferSystem } from './lib/systems.js';
import { HAND_COLORS } from './lib/hand.js';
import MirrorMode from './components/MirrorMode.jsx';
import BodyMap from './components/BodyMap.jsx';
import { BODY_PARTS } from './lib/bodyParts.js';
import { SEARCH_EXAMPLES, searchAtlas } from './lib/search.js';
import { isOxygenRich, routeOf } from './lib/circulation.js';

const VIEWS = [
  ['front', 'Front'],
  ['back', 'Back'],
  ['left', 'Left'],
  ['right', 'Right'],
  ['top', 'Top'],
];

const percentOf = (list) => Math.min(99, Math.round((100 * list.reduce((n, s) => n + s.loaded, 0)) / Math.max(1, list.reduce((n, s) => n + s.total, 0))));

const PANEL_TITLES = { layers: 'Layers', view: 'View', tools: 'Tools', structures: 'Find a structure' };

// same breakpoint as the phone block in styles.css
function usePhone() {
  const [phone, setPhone] = useState(() => window.matchMedia('(max-width: 900px)').matches);
  useEffect(() => {
    const m = window.matchMedia('(max-width: 900px)');
    const on = () => setPhone(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return phone;
}

export default function App() {
  const [data, setData] = useState(null); // { regions, structures, attachments }
  const [loadError, setLoadError] = useState('');
  const [quality, setQuality] = useState(() => load('quality', 'auto')); // auto | high | low | lite
  const [status, setStatus] = useState({}); // regionId -> { state, progress, error }
  const [groups, setGroups] = useState([]); // [{ regionId, group }]
  const groupMap = useRef(new Map());
  const controllers = useRef(new Map()); // regionId -> AbortController of a download in progress
  const [tab, setTab] = useState('explore'); // explore | quiz | about
  const [selectedId, setSelectedId] = useState(null);
  const [hiddenIds, setHiddenIds] = useState(() => new Set());
  const [hiddenLayers, setHiddenLayers] = useState(() => new Set()); // body systems switched off
  const [focus, setFocus] = useState(false);
  const [mirrorOpen, setMirrorOpen] = useState(false);
  const [handOpen, setHandOpen] = useState(false); // live hand mode (camera) panel
  const [handMap, setHandMap] = useState(null); // structure id -> colour for the muscles leading the current pose
  const [handSide, setHandSide] = useState('r');
  const poseApi = useRef(null);
const onPose = useCallback((side, curls) => poseApi.current?.apply(side, curls) ?? false, []);
  const [handIsolate, setHandIsolate] = useState(true);
  const [xray, setXray] = useState(false); // muscles see-through, so bones and organs under them show
  const [isolateIds, setIsolateIds] = useState(null); // 'show only these' filter from the search box (null = off)
  const [immersive, setImmersive] = useState(false); // full-screen model view with a small control bar
  const phone = usePhone();
  const [home, setHome] = useState(true); // phone: the body map is showing
  const [panel, setPanel] = useState(null); // phone: open sheet: a PANEL_TITLES key or a body part id
  const [cardMin, setCardMin] = useState(false); // phone: details sheet folded down to its title
  const [immLayers, setImmLayers] = useState(false); // layers popover inside full screen
  const [immDetails, setImmDetails] = useState(false); // details sheet inside full screen
  const [lens, setLens] = useState(null); // 'supply' or 'attachments': light those up for the selected structure and dim the rest
  const [tour, setTour] = useState(null); // number of steps of the blood's journey lit so far, null = show the whole route
  const [patches, setPatches] = useState(null); // shapes of all muscle attachment areas, downloaded on first use
  const [patchState, setPatchState] = useState(''); // '' | 'loading' | 'error'
  const [frame, setFrame] = useState(null); // { ids, pad }: structures the camera should go to
  const [viewCmd, setViewCmd] = useState({ name: '', n: 0 });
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
    // demo models have no attachment areas, so that file may be missing
    Promise.all([fetchJson('data/regions.json'), fetchJson('data/structures.json'), fetchJson('data/attachments.json').catch(() => null)])
      .then(([r, s, attachments]) => {
        if (!cancelled) setData({ regions: r.regions, structures: s.structures, attachments });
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

  // leaving browser full screen (Esc, back gesture) also leaves the in-page full screen
  useEffect(() => {
    const onFs = () => {
      if (!document.fullscreenElement) setImmersive(false);
    };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setImmersive(false);
      setPanel(null);
    };
    document.addEventListener('fullscreenchange', onFs);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      window.removeEventListener('keydown', onKey);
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
  const regionOf = useMemo(() => new Map((data?.regions ?? []).flatMap((r) => r.nodes.map((n) => [n, r]))), [data]);
  const effectiveQuality = quality === 'auto' ? autoQuality() : quality;
  const anyPlaceholder = (data?.regions ?? []).some((r) => r.placeholder);
  const loadedNodes = useMemo(() => {
    const set = new Set();
    for (const { ids } of groups) ids.forEach((n) => set.add(n)); // only structures really present in the loaded file
    return set;
  }, [groups]);
  const searching = query.trim() !== '';
  const found = useMemo(() => searchAtlas(data?.structures ?? [], query), [data, query]); // the whole atlas, loaded or not
  const visibleStructures = useMemo(() => {
    if (searching) return found.results.filter((s) => loadedNodes.has(s.id));
    return (data?.structures ?? []).filter((s) => loadedNodes.has(s.id)).sort((a, b) => a.name_en.localeCompare(b.name_en));
  }, [data, loadedNodes, searching, found]);
  const shownCount = useMemo(() => visibleStructures.length, [visibleStructures]);
  const quizPool = useMemo(() => {
    const pool = eligible(data?.structures ?? [], loadedNodes);
    return CONFIG.quizOnlyReviewed ? pool.filter((s) => s.status === 'reviewed') : pool;
  }, [data, loadedNodes]);

  const layerOf = (s) => inferSystem(s.id) || s.system;
  const layerCounts = useMemo(() => {
    const c = {};
    for (const s of data?.structures ?? []) {
      if (!loadedNodes.has(s.id)) continue;
      const k = layerOf(s);
      if (k) c[k] = (c[k] || 0) + 1;
    }
    return c;
  }, [data, loadedNodes]);
  // who supplies whom, both ways: structure -> its nerves/arteries, and nerve/artery -> what it supplies
  const suppliesMap = useMemo(() => {
    const m = new Map();
    for (const s of data?.structures ?? []) {
      for (const k of ['nerves', 'arteries']) {
        for (const t of s.links?.[k] ?? []) {
          if (!m.has(t)) m.set(t, []);
          m.get(t).push(s.id);
        }
      }
    }
    return m;
  }, [data]);
  const connections = useMemo(() => {
    const s = selectedId ? structuresById.get(selectedId) : null;
    if (!selectedId) return null;
    const mk = (id) => ({ id, name: structuresById.get(id)?.name_en || id, loaded: loadedNodes.has(id), via: s?.links?.via?.[id] });
    const c = { nerves: (s?.links?.nerves ?? []).map(mk), arteries: (s?.links?.arteries ?? []).map(mk), supplies: (suppliesMap.get(selectedId) ?? []).map(mk) };
    return c.nerves.length || c.arteries.length || c.supplies.length ? c : null;
  }, [selectedId, structuresById, loadedNodes, suppliesMap]);
  const site = data?.attachments?.sites[selectedId] ?? null; // where the selected muscle starts and ends
  const attachedTo = useMemo(() => {
    if (!site) return null;
    const mk = (id) => ({ id, name: structuresById.get(id)?.name_en || id, loaded: loadedNodes.has(id) });
    return { origin: site.originBones.map(mk), insertion: site.insertionBones.map(mk) };
  }, [site, structuresById, loadedNodes]);
  // the blood's whole way from the heart to the selected structure and back
  const route = useMemo(() => (selectedId ? routeOf(selectedId, structuresById.get(selectedId)?.links?.arteries ?? [], knownIds) : null), [selectedId, structuresById, knownIds]);
  const journey = useMemo(() => {
    if (!route) return [];
    const middle = [...route.out, ...route.back].some((step) => step.includes(selectedId)) ? [] : [[selectedId]];
    return [...route.out, ...middle, ...route.back];
  }, [route, selectedId]);
  useEffect(() => setTour(null), [selectedId, lens]);
  useEffect(() => {
    if (tour === null) return undefined;
    const t = setTimeout(() => setTour(tour < journey.length ? tour + 1 : null), tour < journey.length ? 1000 : 2500);
    return () => clearTimeout(t);
  }, [tour, journey]);
  // vessels to join to the structure with a drawn branch, because the model has no small branches
  const branches = useMemo(() => {
    if (lens !== 'supply' || !route) return null;
    const upTo = tour ?? Infinity;
    return [
      ...(upTo >= route.out.length ? route.feeders : []),
      ...(upTo > route.out.length + 1 ? route.drains : []),
    ].map((id) => ({ from: id, color: isOxygenRich(id) ? '#ff4d4d' : '#4f7dff' }));
  }, [lens, route, tour]);
  const relatedMap = useMemo(() => {
    if (lens === 'attachments' && attachedTo && patches) return new Map([...attachedTo.origin, ...attachedTo.insertion].map((x) => [x.id, 'plain']));
    if (lens !== 'supply') return null;
    const m = new Map();
    if (tour === null) {
      connections?.supplies.forEach((x) => m.set(x.id, '#5ad1c0'));
      connections?.nerves.forEach((x) => m.set(x.id, '#ffd400'));
    }
    journey.slice(0, tour ?? undefined).flat().forEach((id) => m.set(id, isOxygenRich(id) ? '#ff4d4d' : '#4f7dff'));
    if (tour === null) route?.bridges.forEach((id) => m.has(id) || m.set(id, isOxygenRich(id) ? '#ff4d4d' : '#4f7dff'));
    m.delete(selectedId);
    return tour !== null || [...m.keys()].some((id) => loadedNodes.has(id)) ? m : null; // null = nothing to show yet
  }, [lens, connections, attachedTo, patches, route, journey, tour, selectedId, loadedNodes]);
  useEffect(() => {
    if (!relatedMap || !lens || tour !== null) return;
    if (lens === 'supply' && route) setFrame({ ids: [selectedId, ...journey.flat()], pad: phone ? 1.35 : 1.2, lift: phone ? 0.25 : -0.08 });
    else setFrame({ ids: [selectedId], pad: lens === 'supply' ? 1.9 : 1.4 });
  }, [relatedMap]); // eslint-disable-line react-hooks/exhaustive-deps
  const activeRelated = handOpen && handMap && handMap.size ? handMap : relatedMap; // what the viewer lights up
  const effectiveHidden = useMemo(() => {
    let set = hiddenIds;
    if (hiddenLayers.size > 0) {
      set = new Set(hiddenIds);
      for (const s of data?.structures ?? []) if (hiddenLayers.has(layerOf(s))) set.add(s.id);
    }
    if (isolateIds) {
      set = new Set(set);
      for (const s of data?.structures ?? []) if (!isolateIds.has(s.id)) set.add(s.id);
    }
    if (activeRelated && activeRelated.size) {
      set = new Set(set);
      activeRelated.forEach((_, id) => set.delete(id)); // the supply and hand views always show what they highlight
    }
    return set;
  }, [hiddenIds, hiddenLayers, isolateIds, data, activeRelated]);

  const loadRegion = useCallback(
    async (region, forced) => {
      if (controllers.current.has(region.id) || groupMap.current.has(region.id)) return;
      const q = forced || effectiveQuality;
      const file = pickFile(region, q);
      const controller = new AbortController();
      controllers.current.set(region.id, controller);
      const startedAt = performance.now();
      setStatus((s) => ({ ...s, [region.id]: { state: 'loading', loaded: 0, total: file.bytes, kbps: 0, secs: 0, quality: q } }));
      try {
        const group = await loadRegionGroup(file.path, {
          signal: controller.signal,
          totalBytes: file.bytes,
          onProgress: ({ loaded, total }) => {
            const secs = Math.max(0.5, (performance.now() - startedAt) / 1000);
            setStatus((s) => (s[region.id]?.state === 'loading' ? { ...s, [region.id]: { state: 'loading', loaded, total, kbps: loaded / 1024 / secs, secs, quality: q } } : s));
          },
        });
        if (controllers.current.get(region.id) !== controller) {
          disposeGroup(group); // cancelled while it was being prepared
          return;
        }
        controllers.current.delete(region.id);
        const nodeSet = new Set(region.nodes);
        const ids = new Set();
        group.traverse((o) => {
          if (o.name && nodeSet.has(o.name)) ids.add(o.name);
        });
        groupMap.current.set(region.id, group);
        setGroups((g) => [...g, { regionId: region.id, group, ids }].sort((a, b) => regionById.get(a.regionId).order - regionById.get(b.regionId).order));
        setStatus((s) => ({ ...s, [region.id]: { state: 'ready', quality: q } }));
      } catch (e) {
        if (controllers.current.get(region.id) !== controller) return; // cancelled on purpose: cancelRegion already reset the row
        controllers.current.delete(region.id);
        setStatus((s) => ({
          ...s,
          [region.id]: { state: 'error', error: online ? 'Download failed. Check your connection and try again.' : 'You are offline and this region was not saved on this device yet.' },
        }));
      }
    },
    [effectiveQuality, regionById, online]
  );

  const cancelRegion = useCallback((region) => {
    const c = controllers.current.get(region.id);
    if (!c) return;
    controllers.current.delete(region.id); // delete first so the aborted download knows it was cancelled on purpose
    c.abort();
    setStatus((s) => ({ ...s, [region.id]: { state: 'idle' } }));
  }, []);

  const unloadRegion = useCallback(
    (region) => {
      const g = groupMap.current.get(region.id);
      if (g) {
        disposeGroup(g);
        groupMap.current.delete(region.id);
      }
      setGroups((list) => list.filter((x) => x.regionId !== region.id));
      setStatus((s) => ({ ...s, [region.id]: { state: 'idle' } }));
      if (selectedId && region.nodes.includes(selectedId)) setSelectedId(null);
      setHiddenIds((h) => new Set([...h].filter((id) => !region.nodes.includes(id))));
      setIsolateIds(null);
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
        setLens(null);
        if (!id) setFocus(false);
      }
    },
    [tab]
  );

  const groupObjects = useMemo(() => groups.map((g) => g.group), [groups]);
  const selected = selectedId ? structuresById.get(selectedId) : null;
  const selectedRegion = selectedId ? (data?.regions ?? []).find((r) => r.nodes.includes(selectedId)) : null;
  const lowPower = effectiveQuality !== 'high';
  const imm = immersive && tab === 'explore';
  const compact = phone && !imm;
  const atHome = compact && tab === 'explore' && home && !handOpen && !mirrorOpen;
  const cameraOpen = handOpen || mirrorOpen;
  const sheetOpen = compact ? !panel && !atHome && (tab !== 'explore' || !!selectedId) : tab === 'explore' && !!selectedId && (!imm || immDetails);
  const folded = compact && tab === 'explore' && cardMin;
  const part = BODY_PARTS.find((p) => p.id === panel);
  const show = (name) => !compact || panel === name;
  const downloading = Object.values(status).some((s) => s.state === 'loading');

  // phone: once everything asked for on the body map has arrived, go to the model
  const seenGroups = useRef(0);
  useEffect(() => {
    if (groups.length > seenGroups.current && downloading) return;
    const arrived = groups.length > seenGroups.current;
    seenGroups.current = groups.length;
    if (arrived && atHome) {
      setHome(false);
      setPanel(null);
      setResetSignal((n) => n + 1);
    }
  }, [groups, downloading, atHome]);
  useEffect(() => setCardMin(false), [selectedId]);

  function openTab(t) {
    setTab(t);
    setPanel(null);
  }
  const quizFocus = tab === 'quiz' && !!highlightId;

  function setQualityPref(q) {
    setQuality(q);
    save('quality', q);
  }

  function toggleLayer(id) {
    setHiddenLayers((h) => {
      const n = new Set(h);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }

  // full screen: use the browser's own full screen where it exists (not on iPhone), and always the in-page mode
  function enterImmersive() {
    setImmersive(true);
    setPanel(null);
    setImmLayers(false);
    setImmDetails(false);
    try {
      document.documentElement.requestFullscreen?.()?.catch(() => {});
    } catch {
      /* the in-page mode still works */
    }
  }
  function exitImmersive() {
    setImmersive(false);
    setImmLayers(false);
    setImmDetails(false);
    try {
      if (document.fullscreenElement) document.exitFullscreen?.()?.catch(() => {});
    } catch {
      /* ignore */
    }
  }

  function soloLayer(id) {
    setHiddenLayers(new Set(LAYERS.map((l) => l.id).filter((x) => x !== id)));
  }

  function selectStructure(id) {
    setSelectedId(id);
    setPanel(null);
    setCardMin(false);
    setLens(null);
    setImmDetails(false);
  }

  // search result: open its card, download its region if needed, then go to it with everything else dimmed
  function openStructure(id) {
    setHome(false);
    selectStructure(id);
    setFocus(true);
    setFrame({ ids: [id], pad: 1.9 });
    if (!loadedNodes.has(id)) loadRegion(regionOf.get(id));
  }

  // what the open Supply / Attachments tab still has to download
  const lensIds = lens === 'attachments' ? [...(site?.originBones ?? []), ...(site?.insertionBones ?? [])] : lens === 'supply' ? [...(connections?.nerves ?? []).map((x) => x.id), ...journey.flat(), ...(route?.bridges ?? [])] : [];
  const lensRegions = [...new Set(lensIds.map((id) => regionOf.get(id)))].filter((r) => r && status[r.id]?.state !== 'ready');
  const needPatches = lens === 'attachments' && !!site && !patches;
  const lensLoading = lensRegions.filter((r) => status[r.id]?.state === 'loading');
  const lensInfo = {
    bytes: lensRegions.reduce((n, r) => n + pickFile(r, effectiveQuality).bytes, 0) + (needPatches ? data.attachments.bytes : 0),
    loading: lensLoading.length > 0 || patchState === 'loading',
    percent: percentOf(lensLoading.map((r) => status[r.id])),
    error: patchState === 'error' || lensRegions.some((r) => status[r.id]?.state === 'error') ? 'Download failed. Check your connection and try again.' : '',
    onLoad: () => {
      lensRegions.forEach((r) => loadRegion(r));
      if (!needPatches) return;
      setPatchState('loading');
      fetchJson(data.attachments.path).then(
        (p) => {
          setPatches(p);
          setPatchState('');
        },
        () => setPatchState('error')
      );
    },
  };
  const routeStep = (ids) => ids.map((id) => ({ id, name: structuresById.get(id)?.name_en || id, loaded: loadedNodes.has(id), via: selected?.links?.via?.[id], rich: isOxygenRich(id) }));
  // on a computer or good connection the missing parts come by themselves; on a phone the student sees the size and decides
  useEffect(() => {
    if (lens && effectiveQuality === 'high' && lensInfo.bytes > 0 && !lensInfo.loading) lensInfo.onLoad();
  }, [lens, selectedId]); // eslint-disable-line react-hooks/exhaustive-deps
  const selectedLoad = selectedRegion ? status[selectedRegion.id] : null;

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

  // used by both layouts: around the model on a computer, inside sheets on a phone
  const viewButtons = (
    <>
      {VIEWS.map(([k, label]) => (
        <button key={k} onClick={() => setViewCmd((v) => ({ name: k, n: v.n + 1 }))} aria-label={`${label} view`}>
          {label}
        </button>
      ))}
      <button onClick={() => setResetSignal((n) => n + 1)} aria-label="Reset view">
        Reset
      </button>
      {tab === 'explore' && (
        <button onClick={imm ? exitImmersive : enterImmersive} aria-label={imm ? 'Exit full screen' : 'Full screen'}>
          {imm ? 'Exit' : 'Full screen'}
        </button>
      )}
    </>
  );
  const toolButtons = (
    <>
      {tab === 'explore' && (
        <button className={handOpen ? 'primary' : ''} onClick={() => { setPanel(null); setMirrorOpen(false); setHandOpen((v) => !v); }} aria-pressed={handOpen}>
          Live hand
        </button>
      )}
      {tab === 'explore' && (
  <button className={mirrorOpen ? 'primary' : ''} onClick={() => { setPanel(null); setHandOpen(false); setHandMap(null); setMirrorOpen((v) => !v); }} aria-pressed={mirrorOpen}>
    Mirror
  </button>
)}
      <button onClick={() => setHiddenIds(new Set())} disabled={hiddenIds.size === 0}>
        Show all
      </button>
      <label className="slice">
        Slice: hide everything above this level
        <input type="range" min="0" max="1" step="0.01" value={slice} onChange={(e) => setSlice(Number(e.target.value))} aria-label="Slice level: lower values hide more of the model from the top" />
      </label>
    </>
  );
  const xrayButton = (
    <button className={xray ? 'primary small xray' : 'small xray'} onClick={() => setXray((v) => !v)} aria-pressed={xray}>
      X-ray: see bones through muscles
    </button>
  );
  const sliceNote = <p className="small muted slice-note">The slice only hides parts above a level. It is not real cross-sectional imaging.</p>;

  return (
    <div className={`app${imm ? ' immersive' : ''}${atHome ? ' home' : ''}`}>
      <header className="topbar">
        <h1 className="brand">
          <svg width="26" height="26" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M14 3v22" />
            <path d="M14 8c-4 0-7 1.5-9 4M14 8c4 0 7 1.5 9 4M14 13c-3.5 0-6 1.2-7.5 3.5M14 13c3.5 0 6 1.2 7.5 3.5M14 18c-2.5 0-4.5.9-5.5 2.6M14 18c2.5 0 4.5.9 5.5 2.6" />
          </svg>
          <span>{CONFIG.appName}</span>
        </h1>
        <nav aria-label="Sections">
          {['explore', 'quiz', 'about'].map((t) => (
            <button key={t} className={tab === t ? 'tab active' : 'tab'} aria-pressed={tab === t} onClick={() => openTab(t)}>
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

      <main className={compact && tab === 'about' ? 'layout reading' : 'layout'}>
        <aside className={`side${compact && panel ? ' open' : ''}${compact && panel === 'structures' ? ' full' : ''}`} aria-label="Regions and structures">
          {compact && panel && (
            <div className="sheet-head">
              <h2>{part ? part.label : PANEL_TITLES[panel]}</h2>
              <button className="icon" onClick={() => setPanel(null)} aria-label="Close panel" autoFocus={panel !== 'structures'}>
                ×
              </button>
            </div>
          )}
          {compact && panel === 'view' && <div className="row">{viewButtons}</div>}
          {compact && panel === 'tools' && (
            <div className="row">
              {toolButtons}
              {sliceNote}
              {xrayButton}
            </div>
          )}
          {!compact && <h2>Regions</h2>}
          {(!compact || part) && <ul className="regions">
            {data.regions.filter((r) => !part || part.regions.includes(r.id)).map((r) => {
              const stat = status[r.id] || {};
              const st = stat.state || 'idle';
              const file = pickFile(r, effectiveQuality);
              const pct = stat.total ? Math.min(99, Math.round((stat.loaded / stat.total) * 100)) : 0;
              const slow = st === 'loading' && stat.secs > 6 && stat.kbps < 30 && stat.quality !== 'lite' && !!r.files.lite;
              return (
                <li key={r.id}>
                  <div className="region-row">
                    <span className="region-name">
                      {r.label}
                      <span className="muted small region-meta">
                        {r.nodes.length} structures · {formatBytes(file.bytes)}
                      </span>
                    </span>
                    {st === 'ready' ? (
                      <button onClick={() => unloadRegion(r)} aria-label={`Unload ${r.label}`}>
                        Unload
                      </button>
                    ) : st === 'loading' ? (
                      <button onClick={() => cancelRegion(r)} aria-label={`Cancel loading ${r.label}`}>
                        Cancel
                      </button>
                    ) : (
                      <button className="primary" onClick={() => loadRegion(r)} aria-label={`Load ${r.label}, ${formatBytes(file.bytes)}`}>
                        Load
                      </button>
                    )}
                  </div>
                  {st === 'loading' && (
                    <>
                      <div className="bar" role="progressbar" aria-label={`Downloading ${r.label}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                        <span style={{ width: `${pct}%` }} />
                      </div>
                      <p className="small muted bar-text">
                        {pct >= 99 ? 'Preparing the model…' : `${formatBytes(stat.loaded || 0)} of ${formatBytes(stat.total || file.bytes)}`}
                        {stat.kbps > 0 && pct < 99 ? ` · ${Math.round(stat.kbps)} KB/s` : ''}
                      </p>
                      {slow && (
                        <p className="small hint">
                          Your connection looks slow.{' '}
                          <button
                            className="link"
                            onClick={() => {
                              cancelRegion(r);
                              setQualityPref('lite');
                              loadRegion(r, 'lite');
                            }}
                          >
                            Switch to the lightest version
                          </button>
                        </p>
                      )}
                    </>
                  )}
                  {st === 'error' && <p className="bad-text small">{stat.error}</p>}
                </li>
              );
            })}
          </ul>}
          {(!compact || part || panel === 'tools') && <><label className="small">
            Download quality{' '}
            <select value={quality} onChange={(e) => setQualityPref(e.target.value)}>
              <option value="auto">Auto ({QUALITY_LABEL[autoQuality()]})</option>
              <option value="high">High detail (biggest)</option>
              <option value="low">Data saver (smaller)</option>
              <option value="lite">Lightest (smallest, fewer fine structures)</option>
            </select>
          </label>
          <p className="small muted">Applies to regions you load next. Loaded regions are saved on this device for offline use.</p></>}

          {!compact && <h2>Layers</h2>}
          {show('layers') && <>
          <ul className="layers">
            {LAYERS.map((l) => {
              const off = hiddenLayers.has(l.id);
              const n = layerCounts[l.id] || 0;
              return (
                <li key={l.id}>
                  <div className="layer-row">
                    <button className={off ? 'layer off' : 'layer'} onClick={() => toggleLayer(l.id)} aria-pressed={!off} disabled={n === 0} aria-label={`${off ? 'Show' : 'Hide'} ${l.label}`}>
                      <span className="swatch" style={{ background: l.color }} aria-hidden="true" />
                      <span className="layer-name">{l.label}</span>
                      <span className="muted small">{n}</span>
                      <span aria-hidden="true">{off ? '○' : '●'}</span>
                    </button>
                    <button className="only" onClick={() => soloLayer(l.id)} disabled={n === 0} aria-label={`Show only ${l.label}`}>
                      Only
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          {!compact && xrayButton}
          {hiddenLayers.size > 0 && (
            <button className="link small" onClick={() => setHiddenLayers(new Set())}>
              Show all layers
            </button>
          )}
          </>}

          {!compact && <h2>Structures</h2>}
          {show('structures') && <>
          <input type="search" placeholder="Muscle, bone, nerve, organ or topic" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search the whole atlas" autoFocus={compact} />
          {tab !== 'quiz' && !searching && (
            <div className="chips examples" role="group" aria-label="Example searches">
              {SEARCH_EXAMPLES.map((x) => (
                <button key={x} className="chip" onClick={() => setQuery(x)}>
                  {x}
                </button>
              ))}
            </div>
          )}
          {tab !== 'quiz' && searching && visibleStructures.length > 0 && (
            <button className="small" onClick={() => setIsolateIds(new Set(visibleStructures.map((s) => s.id)))}>
              Show only these {shownCount} in 3D
            </button>
          )}
          {isolateIds && (
            <p className="small hint">
              Showing only {isolateIds.size} structures.{' '}
              <button className="link" onClick={() => setIsolateIds(null)}>
                Show everything
              </button>
            </p>
          )}
          {tab === 'quiz' && <p className="small muted">The list is hidden during the quiz so it does not give away answers.</p>}
          {tab !== 'quiz' && searching && (
            <>
              <p className="small muted" role="status">
                {found.results.length === 0
                  ? `Nothing found for “${query.trim()}”. Try another word; it may not be in the atlas yet.`
                  : found.corrected
                    ? `Showing results for “${found.corrected}”.`
                    : `${found.results.length} found${found.results.length > 60 ? ', showing the first 60' : ''}.`}
              </p>
              <ul className="list">
                {found.results.slice(0, 60).map((s) => (
                  <li key={s.id}>
                    <button className={s.id === selectedId ? 'item active' : 'item'} onClick={() => openStructure(s.id)}>
                      <span className="found-name">
                        {s.name_en}
                        <span className="muted small">
                          {regionOf.get(s.id).label.replace(/ \(.*/, '')}
                          {loadedNodes.has(s.id) ? '' : ` · downloads ${formatBytes(pickFile(regionOf.get(s.id), effectiveQuality).bytes)}`}
                        </span>
                      </span>
                      {s.status !== 'reviewed' && <span className="dot" title="Draft – not yet reviewed" aria-label="draft" />}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {tab !== 'quiz' && !searching && (
            <ul className="list">
              {!compact && visibleStructures.length === 0 && <li className="muted small">Search above, or load a region to see its structures.</li>}
              {visibleStructures.map((s) => (
                <li key={s.id}>
                  <button className={s.id === selectedId ? 'item active' : 'item'} onClick={() => selectStructure(s.id)}>
                    {s.name_en} {hiddenIds.has(s.id) && <span className="muted">(hidden)</span>}
                    {s.status !== 'reviewed' && <span className="dot" title="Draft – not yet reviewed" aria-label="draft" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
          </>}
        </aside>

        <section className="stage">
          {!compact && (
            <div className="toolbar">
              <button onClick={() => setResetSignal((n) => n + 1)}>Reset view</button>
              {toolButtons}
            </div>
          )}
          <Viewer3D
            groups={groupObjects}
            knownIds={knownIds}
            selectedId={tab === 'quiz' ? null : selectedId}
            highlightId={tab === 'quiz' ? highlightId : null}
            hiddenIds={effectiveHidden}
            relatedMap={tab === 'quiz' ? null : activeRelated}
            branches={tab === 'quiz' ? null : branches}
            xray={(xray || handOpen) && tab !== 'quiz'}
            ghost={(lens === 'attachments' && !!patches && tab !== 'quiz') || (lens === 'supply' && /Digestive|Respiratory|Lymphatic/.test(inferSystem(selectedId)))}
            patches={patches}
            site={lens === 'attachments' && tab !== 'quiz' ? site : null}
            frame={tab === 'quiz' ? null : frame}
            poseApi={poseApi}
            viewCmd={viewCmd}
            focus={tab === 'quiz' ? quizFocus : focus || !!relatedMap || (handOpen && handIsolate && !!handMap?.size)}
            slice={slice}
            resetSignal={resetSignal}
            lowPower={lowPower}
            onPick={onPick}
            onHover={setHover}
          />
          {(!compact || tab === 'quiz') && (
            <div className="viewchips" role="group" aria-label="Camera views">
              {viewButtons}
            </div>
          )}
          {atHome && (
            <BodyMap loading={downloading} hasModel={groups.length > 0} showParts={!panel} onPart={setPanel} onSearch={() => setPanel('structures')} onOpenModel={() => { setHome(false); setPanel(null); }} />
          )}
          {compact && tab === 'explore' && !atHome && !cameraOpen && (
            <>
              <div className="phone-top">
                <button onClick={() => { setHome(true); setPanel(null); }}>‹ Body</button>
                <button className="phone-search" onClick={() => setPanel('structures')}>
                  Search {data.structures.length} structures
                </button>
              </div>
              {!panel && (!sheetOpen || folded) && (
                <div className="phone-rail" role="group" aria-label="Model controls">
                  {['layers', 'view', 'tools'].map((p) => (
                    <button key={p} onClick={() => setPanel(p)}>
                      {PANEL_TITLES[p]}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          {imm && (
            <div className="imm-bar" role="toolbar" aria-label="Full screen controls">
              <button onClick={exitImmersive}>✕ Exit</button>
              <button onClick={() => setImmLayers((v) => !v)} aria-expanded={immLayers}>
                Layers
              </button>
              <button className={xray ? 'primary' : ''} onClick={() => setXray((v) => !v)} aria-pressed={xray}>
                X-ray
              </button>
              {selected && (
                <button className="imm-name" onClick={() => setImmDetails((v) => !v)} aria-expanded={immDetails}>
                  {selected.name_en} ▾
                </button>
              )}
              {immLayers && (
                <div className="imm-pop" role="group" aria-label="Layers">
                  {LAYERS.filter((l) => (layerCounts[l.id] || 0) > 0).map((l) => (
                    <div className="layer-row" key={l.id}>
                      <button className={hiddenLayers.has(l.id) ? 'layer off' : 'layer'} onClick={() => toggleLayer(l.id)} aria-pressed={!hiddenLayers.has(l.id)}>
                        <span className="swatch" style={{ background: l.color }} aria-hidden="true" />
                        <span className="layer-name">{l.label}</span>
                        <span aria-hidden="true">{hiddenLayers.has(l.id) ? '○' : '●'}</span>
                      </button>
                      <button className="only" onClick={() => soloLayer(l.id)} aria-label={`Show only ${l.label}`}>
                        Only
                      </button>
                    </div>
                  ))}
                  <button className="link small" onClick={() => setHiddenLayers(new Set())}>
                    Show all layers
                  </button>
                </div>
              )}
            </div>
          )}

          {mirrorOpen && tab === 'explore' && (
  <MirrorMode
    groups={groupObjects}
    known={loadedNodes}
    side={handSide}
    onSide={setHandSide}
    regionLoaded={['flexor_digitorum_profundus_r', 'flexor_digitorum_profundus_l'].some((id) => loadedNodes.has(id))}
    onLoadRegion={() => {
      const r = regionById.get('upper-limb');
      if (r) loadRegion(r);
    }}
    onClose={() => setMirrorOpen(false)}
  />
)}
          {handOpen && tab === 'explore' && (
            <HandMode
              known={loadedNodes}
              regionLoaded={['flexor_digitorum_profundus_r', 'flexor_digitorum_profundus_l'].some((id) => loadedNodes.has(id))}
              onLoadRegion={() => {
                const r = regionById.get('upper-limb');
                if (r) loadRegion(r);
              }}
              side={handSide}
              onSide={setHandSide}
              isolate={handIsolate}
              onIsolate={setHandIsolate}
              onPose={onPose}
              nameOf={(id) => structuresById.get(id)?.name_en || id}
              onHighlight={setHandMap}
              onSelect={selectStructure}
              onClose={() => {
                setHandOpen(false);
                setHandMap(null);
              }}
            />
          )}
          {handOpen && handMap && handMap.size > 0 && (
            <div className="legend" role="note">
              <span><i style={{ background: HAND_COLORS.flex }} />Flexors (curl)</span>
              <span><i style={{ background: HAND_COLORS.ext }} />Extensors (straighten)</span>
              <span><i style={{ background: HAND_COLORS.move }} />Thumb and spread</span>
            </div>
          )}
          {!(handOpen && handMap && handMap.size > 0) && relatedMap && (
            <div className="legend" role="note">
              <span><i style={{ background: '#ffb000' }} />Selected</span>
              {lens === 'attachments' && site.origin.length > 0 && <span><i style={{ background: '#e5383b' }} />Origin</span>}
              {lens === 'attachments' && site.insertion.length > 0 && <span><i style={{ background: '#3a86ff' }} />Insertion</span>}
              {lens === 'supply' && route && <span><i style={{ background: '#ff4d4d' }} />Oxygen-rich blood</span>}
              {lens === 'supply' && route && <span><i style={{ background: '#4f7dff' }} />Oxygen-poor blood</span>}
              {branches?.length > 0 && <span><i className="drawn" />Small branch (drawn, not in the model)</span>}
              {tour === null && lens === 'supply' && connections?.nerves.length > 0 && <span><i style={{ background: '#ffd400' }} />Nerve</span>}
              {tour === null && lens === 'supply' && connections?.supplies.length > 0 && <span><i style={{ background: '#5ad1c0' }} />Supplied</span>}
            </div>
          )}
          {tab !== 'quiz' && lens === 'supply' && route && (lensInfo.bytes > 0 || lensInfo.loading) && (
            <p className="journey" role="status">
              {lensInfo.loading ? `Loading the rest of the route to the heart… ${lensInfo.percent}%` : 'Part of the route is missing. '}
              {!lensInfo.loading && (
                <button className="link" onClick={lensInfo.onLoad}>
                  Show it all the way to the heart ({formatBytes(lensInfo.bytes)})
                </button>
              )}
            </p>
          )}
          {tour !== null && (
            <p className="journey" role="status">
              {tour} of {journey.length}: {journey[tour - 1].map((id) => structuresById.get(id)?.name_en || id).join(', ')}
            </p>
          )}
          {hover && tab !== 'quiz' && (
            <div className="tooltip" style={{ left: hover.x + 12, top: hover.y + 12 }}>
              {structuresById.get(hover.id)?.name_en || hover.id}
            </div>
          )}
          {!compact && sliceNote}
        </section>

        <aside className={`detail${sheetOpen ? ' open' : ''}${folded ? ' folded' : ''}`} aria-label="Details">
          {compact && tab === 'explore' && selectedId && (
            <button className="grip" onClick={() => setCardMin((v) => !v)} aria-expanded={!cardMin} aria-label={cardMin ? 'Show details' : 'Fold details'} />
          )}
          {tab === 'explore' && !selectedId && (
            <section className="card">
              <h2>How to use</h2>
              <ul className="small">
                <li>Load a region on the left (the size is shown first, so you control data use).</li>
                <li>Drag to rotate, scroll or pinch to zoom, right-drag to pan.</li>
                <li>Click a structure or pick it from the list.</li>
                <li>Orange glow = selected. Use Isolate to fade everything else.</li>
              </ul>
              <p className="small muted">{CONFIG.disclaimer}</p>
            </section>
          )}
          {tab === 'explore' && selectedId && (
            <StructureCard
              structure={selected}
              nodeId={selectedId}
              hidden={hiddenIds.has(selectedId)}
              isolated={focus && !lens}
              connections={connections}
              route={route && { out: route.out.map(routeStep), back: route.back.map(routeStep) }}
              playing={tour !== null}
              onPlay={() => setTour((t) => (t === null ? 1 : null))}
              attachedTo={attachedTo}
              lens={lensInfo}
              activeLens={lens}
              onLens={setLens}
              download={selectedLoad && { ...selectedLoad, percent: percentOf([{ loaded: 0, total: 0, ...selectedLoad }]), onRetry: () => loadRegion(selectedRegion) }}
              onSelect={selectStructure}
              placeholder={!!selectedRegion?.placeholder}
              onToggleHidden={() => toggleHidden(selectedId)}
              onIsolate={() => {
                setLens(null); // the supply and attachments views also dim, so only one can be on
                setFocus(true);
              }}
              onShowAll={() => {
                setLens(null);
                setFocus(false);
              }}
              onClose={() => {
                setSelectedId(null);
                setFocus(false);
                setLens(null);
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
          {tab === 'about' && <About onClose={() => openTab('explore')} anyPlaceholder={anyPlaceholder} />}
          {quizActive && tab !== 'quiz' && <p className="small muted">A quiz is in progress.</p>}
        </aside>
      </main>

      <footer className="footer small">
        <span>{CONFIG.disclaimer}</span> <button className="link" onClick={() => openTab('about')}>Credits &amp; licences</button>
      </footer>
    </div>
  );
}