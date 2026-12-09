/**
 * Turns the plain-text Supply fields (nerve / artery) into links to real structure ids.
 * Pure functions, no file access, so they can be unit tested.
 */

// Phrases whose Z-Anatomy name differs from the textbook name, or that name several structures at once.
const ALIASES = [
  [/upper and lower subscapular nerves?/, ['superior_subscapular_nerve', 'inferior_subscapular_nerve']],
  [/lateral and medial pectoral nerves?/, ['lateral_pectoral_nerve', 'medial_pectoral_nerve']],
  [/lower subscapular nerve/, ['inferior_subscapular_nerve']],
  [/upper subscapular nerve/, ['superior_subscapular_nerve']],
  [/spinal accessory nerve/, ['accessory_nerve_xi']],
  [/posterior interosseous nerve/, ['posterior_interosseous_nerve_of_forearm']],
  [/anterior interosseous nerve/, ['anterior_interosseous_nerve_of_forearm']],
  [/medial pectoral nerve/, ['medial_pectoral_nerve']],
  [/ulnar collateral arteries/, ['superior_ulnar_collateral_artery', 'inferior_ulnar_collateral_artery']],
  [/pectoral branch of the thoracoacromial trunk/, ['pectoral_branches_of_thoraco_acromial_artery']],
  [/pectoral branches of the thoracoacromial trunk/, ['pectoral_branches_of_thoraco_acromial_artery']],
  [/accessory nerve/, ['accessory_nerve_xi']],
  [/facial nerve/, ['facial_nerve_vii']],
  [/hypoglossal nerve/, ['hypoglossal_nerve_xii']],
  [/mandibular nerve/, ['mandibular_nerve']],
];

const LEAD = /^(deep branch of the|superficial branch of the|recurrent branch of the|superficial palmar branch of the|small lateral part by the|muscular branches of the|clavicular branch of the|deltoid branch of the)\s+/;

const slug = (s) => s.toLowerCase().replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '_');
const sideOf = (id) => (id.match(/_([lrg])$/) || [])[1] || '';
const baseOf = (id) => id.replace(/_[lrg]$/, '');

/** Names (without side suffix) mentioned in one supply text, e.g. "Median nerve (C6-C7)" -> ['median_nerve']. */
export function namesFromText(text) {
  let t = String(text || '').toLowerCase().replace(/\([^)]*\)/g, ' ');
  const out = [];
  for (const [re, ids] of ALIASES) {
    if (re.test(t)) {
      out.push(...ids);
      t = t.replace(re, ' ');
    }
  }
  for (let p of t.split(/,|;|:|\.|\band\b|\bor\b/)) {
    p = p.trim().replace(LEAD, '');
    const s = slug(p);
    if (s) out.push(s);
  }
  return out;
}

/**
 * Resolve links for one structure id against the set of all known node ids.
 * Same-side rule: a _r muscle links to _r nerves and arteries; a _l muscle to _l; a _g (both sides) muscle to both.
 * Returns { nerves: [...], arteries: [...] } (only ids that really exist).
 */
export function resolveLinks(id, supply, knownIds) {
  const side = sideOf(id);
  const sides = side === 'g' || !side ? ['l', 'r'] : [side];
  const pick = (text, wantSystem) => {
    const found = [];
    for (const name of namesFromText(text)) {
      for (const sd of sides) {
        const cand = `${name}_${sd}`;
        if (knownIds.has(cand) && wantSystem(cand)) found.push(cand);
        else if (knownIds.has(`${name}_g`) && wantSystem(`${name}_g`)) found.push(`${name}_g`);
      }
    }
    return [...new Set(found)];
  };
  return {
    nerves: pick(supply?.nerve, (c) => /nerve|plexus/.test(baseOf(c))),
    arteries: pick(supply?.artery, (c) => /artery|arter|trunk/.test(baseOf(c))),
  };
}