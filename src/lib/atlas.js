import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { inferSystem, SYSTEM_TINT, TINT_BY_SYSTEM } from './systems.js';

const BASE = import.meta.env.BASE_URL;
export const url = (path) => `${BASE}${path.replace(/^\//, '')}`;

export async function fetchJson(path) {
  const res = await fetch(url(path), { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Could not load ${path} (HTTP ${res.status})`);
  return res.json();
}

export function formatBytes(n) {
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/** Pick the file for a quality tier, falling back to the nearest one that exists. */
export function pickFile(region, quality) {
  const f = region.files;
  if (quality === 'lite') return f.lite || f.low || f.high;
  if (quality === 'low') return f.low || f.high;
  return f.high;
}

export const QUALITY_LABEL = { high: 'High detail', low: 'Data saver', lite: 'Lightest' };

/** Choose the default download quality: smaller files on Data Saver, slow connections and phones. */
export function autoQuality() {
  const c = typeof navigator !== 'undefined' ? navigator.connection : undefined;
  if (c?.saveData) return 'lite';
  if (c?.effectiveType === 'slow-2g' || c?.effectiveType === '2g') return 'lite';
  if (c?.effectiveType === '3g') return 'low';
  // Safari/Firefox do not expose connection info: treat small touch screens (phones) as Data saver by default.
  try {
    if (!c && window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 900) return 'low';
  } catch {
    /* ignore */
  }
  return 'high';
}

let loader;
function getLoader() {
  if (!loader) {
    loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
  }
  return loader;
}

/**
 * Download one region GLB with real progress and cancel support, then parse it.
 * onProgress({ loaded, total }) uses the file size from regions.json as the total, because browsers
 * report the compressed size in headers while the bytes we count are already decompressed.
 * Clones materials per mesh so highlighting one structure never colours another.
 */
export async function loadRegionGroup(path, { onProgress, signal, totalBytes = 0 } = {}) {
  const res = await fetch(url(path), { signal });
  if (!res.ok) throw new Error(`Could not load ${path} (HTTP ${res.status})`);
  let buffer;
  if (res.body && res.body.getReader) {
    const reader = res.body.getReader();
    const chunks = [];
    let loaded = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.byteLength;
      onProgress?.({ loaded, total: totalBytes });
    }
    const all = new Uint8Array(loaded);
    let off = 0;
    for (const c of chunks) {
      all.set(c, off);
      off += c.byteLength;
    }
    buffer = all.buffer;
  } else {
    buffer = await res.arrayBuffer();
  }
  const gltf = await getLoader().parseAsync(buffer, '');
  const group = gltf.scene;
  group.traverse((o) => {
    if (o.isMesh) {
      o.material = o.material.clone();
      if (TINT_BY_SYSTEM) {
        let p = o;
        let sys = '';
        while (p && !sys) {
          sys = inferSystem(p.name);
          p = p.parent;
        }
        if (SYSTEM_TINT[sys] && o.material.color) o.material.color.set(SYSTEM_TINT[sys]);
      }
      o.userData.baseOpacity = o.material.opacity ?? 1;
      o.userData.baseEmissive = o.material.emissive ? o.material.emissive.clone() : null;
    }
  });
  return group;
}

/** Walk up from a hit object until we find a node whose name is a known structure id. */
export function structureIdFromObject(obj, knownIds) {
  let o = obj;
  while (o) {
    if (o.name && knownIds.has(o.name)) return o.name;
    o = o.parent;
  }
  return null;
}

export function disposeGroup(group) {
  group.traverse((o) => {
    if (o.isMesh) {
      o.geometry?.dispose();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (!m) return;
        for (const k of Object.keys(m)) if (m[k] && m[k].isTexture) m[k].dispose();
        m.dispose();
      });
    }
  });
}

export function boundingBoxOf(groups) {
  const box = new THREE.Box3();
  groups.forEach((g) => box.expandByObject(g));
  return box;
}
