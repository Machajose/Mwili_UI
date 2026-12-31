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
  [/nerve to mylohyoid/, ['nerve_to_mylohyoid_muscle']],
  [/nerve to piriformis/, ['nerve_to_piriformis_muscle']],
  [/nerve to subclavius/, ['subclavian_nerve']],
  [/deep temporal arteries/, ['anterior_deep_temporal_artery', 'posterior_deep_temporal_artery']],
  [/infraorbital artery/, ['infra_orbital_artery']],
  [/supraorbital artery/, ['supra_orbital_artery']],
  [/profunda brachii artery/, ['deep_brachial_artery']],
  [/thoracoacromial trunk/, ['thoraco_acromial_artery']],
  [/middle cerebral artery/, ['middle_cerebral_artery_m3_segment']],
  [/lenticulostriate arteries/, ['proximal_lateral_striate_branches', 'distal_lateral_striate_branches']],
  [/pontine branches/, ['lateral_pontine_branches_of_basilar_artery', 'medial_pontine_branches_of_basilar_artery']],
  [/(superior rectal|superior anorectal) artery/, ['superior_anorectal_artery']],
  [/oculomotor nerve/, ['oculomotor_nerve_iii']],
  [/trochlear nerve/, ['trochlear_nerve_iv']],
  [/abducens nerve/, ['abducens_nerve_vi']],
  [/optic nerve/, ['optic_nerve_ii']],
  [/circumflex artery/, ['circumflex_artery_of_heart']],
];

// Branches that have no mesh of their own in the model: light up the vessel or nerve they come from, and say so.
const PARENTS = [
  [/(masseteric nerve|deep temporal nerves|nerve to lateral pterygoid)/, 'anterior_division_of_mandibular_nerve'],
  [/(nerve to medial pterygoid)/, 'trigeminal_nerve_v'],
  [/(masseteric artery)/, 'maxillary_artery'],
  [/(pterygoid branches) of the maxillary artery/, 'maxillary_artery'],
  [/(ascending cervical artery)/, 'inferior_thyroid_artery'],
  [/(superior thyroid artery|lingual artery)/, 'external_carotid_artery'],
  [/(deep circumflex iliac artery)/, 'external_iliac_artery'],
  [/(dorsal scapular artery)/, 'deep_branch_of_transverse_cervical_artery'],
  [/(radial recurrent artery)/, 'radial_artery'],
  [/(anterior interosseous artery)/, 'common_interosseous_artery'],
  [/(cystic artery)/, 'proper_hepatic_artery'],
  [/(bronchial arteries)/, 'thoracic_aorta'],
  [/(oesophageal branches) of the thoracic aorta/, 'thoracic_aorta'],
  [/(superior hypophysial artery|inferior hypophysial artery|anterior choroidal artery)/, 'internal_carotid_artery'],
  [/(posterior choroidal arteries|thalamoperforating arteries|quadrigeminal artery)/, 'posterior_cerebral_artery'],
  [/(middle rectal artery|inferior vesical artery|artery to the ductus deferens|superior vesical artery)/, 'anterior_division_of_internal_iliac_artery'],
  [/(inferior rectal artery|artery of the bulb of the penis)/, 'internal_pudendal_artery'],
  [/(anterior tympanic artery|deep auricular artery)/, 'maxillary_artery'],
  [/(muscular branches) of the ophthalmic artery/, 'ophthalmic_artery'],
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
 * Midline structures and vessels have no side in their id and match as they are.
 * Returns { nerves: [...], arteries: [...] } (only ids that really exist), plus via: { parentId: 'branch name' }
 * for branches that are shown by the vessel or nerve they come from.
 */
export function resolveLinks(id, supply, knownIds) {
  const side = sideOf(id);
  const sides = side === 'g' || !side ? ['l', 'r'] : [side];
  const via = {};
  const pick = (text, wantSystem) => {
    const found = [];
    let rest = String(text || '').toLowerCase();
    const parents = [];
    for (const [re, parent] of PARENTS) {
      for (let m; (m = rest.match(re)); rest = rest.replace(re, ' ')) parents.push([parent, m[1]]);
    }
    for (const name of namesFromText(rest)) {
      if (knownIds.has(name) && wantSystem(name)) found.push(name);
      for (const sd of sides) {
        const cand = [`${name}_${sd}`, `${sd === 'l' ? 'left' : 'right'}_${name}`].find((c) => knownIds.has(c)) ?? `${name}_${sd}`;
        if (knownIds.has(cand) && wantSystem(cand)) found.push(cand);
        else if (knownIds.has(`${name}_g`) && wantSystem(`${name}_g`)) found.push(`${name}_g`);
      }
    }
    for (const [parent, branch] of parents) {
      for (const p of [parent, ...sides.map((sd) => `${parent}_${sd}`)]) {
        if (!knownIds.has(p)) continue;
        if (!found.includes(p)) via[p] = branch;
        else if (via[p]) via[p] += `, ${branch}`;
        found.push(p);
      }
    }
    return [...new Set(found)];
  };
  const links = {
    nerves: pick(supply?.nerve, (c) => /nerve|plexus/.test(baseOf(c))),
    arteries: pick(supply?.artery, (c) => /arter|striate|trunk|aorta|_arch|portal_vein/.test(baseOf(c))),
  };
  return Object.keys(via).length ? { ...links, via } : links;
}