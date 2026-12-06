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

/** Choose the default download quality: low on Data Saver or slow connections. */
export function autoQuality() {
  const c = typeof navigator !== 'undefined' ? navigator.connection : undefined;
  if (c?.saveData) return 'low';
  if (c?.effectiveType && ['slow-2g', '2g', '3g'].includes(c.effectiveType)) return 'low';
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

/** Load one region GLB. Clones materials per mesh so highlighting one structure never colours another. */
export function loadRegionGroup(path, onProgress) {
  return new Promise((resolve, reject) => {
    getLoader().load(
      url(path),
      (gltf) => {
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
        resolve(group);
      },
      (evt) => {
        if (onProgress && evt.lengthComputable && evt.total > 0) onProgress(Math.min(1, evt.loaded / evt.total));
      },
      (err) => reject(err instanceof Error ? err : new Error('Model failed to load'))
    );
  });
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
