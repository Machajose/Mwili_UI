import { createHash } from 'node:crypto';

/** Lowercase a-z, 0-9, underscore only. three.js GLTFLoader strips characters such as . : / [ ] and
 *  replaces spaces from node names, which can silently merge names (e.g. "Humerus.r" -> "Humerusr").
 *  Normalising names in the pipeline makes the browser name equal the file name, always. */
export function slugify(name) {
  const s = String(name ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\.(r|right)$/i, '_r')
    .replace(/\.(l|left)$/i, '_l')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return s || 'unnamed';
}

export function uniqueName(base, used) {
  let name = base;
  let i = 2;
  while (used.has(name)) name = `${base}_${i++}`;
  used.add(name);
  return name;
}

export function shortHash(bytes) {
  return createHash('sha256').update(bytes).digest('hex').slice(0, 8);
}

export function prettyFromSlug(slug) {
  return slug
    .replace(/_r$/, ' (right)')
    .replace(/_l$/, ' (left)')
    .replace(/_/g, ' ')
    .replace(/nerve ([ivx]+)(?= \(|$)/, (m, n) => `nerve (CN ${n.toUpperCase()})`)
    .replace(/^./, (c) => c.toUpperCase());
}

export function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) out[key] = true;
      else {
        out[key] = next;
        i++;
      }
    }
  }
  return out;
}
