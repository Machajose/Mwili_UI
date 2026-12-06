import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Checks that the content is internally consistent and, in release mode, safe to publish.
 * Returns { errors: string[], warnings: string[], stats }.
 */
export function validateContent({ root = '.', release = false, allowPlaceholder = false } = {}) {
  const errors = [];
  const warnings = [];
  const read = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));

  let regions, structures;
  try {
    regions = read('public/data/regions.json');
  } catch (e) {
    return { errors: [`Cannot read public/data/regions.json (${e.message}). Run: npm run setup:demo  (or npm run models:build)`], warnings, stats: {} };
  }
  try {
    structures = read('public/data/structures.json');
  } catch (e) {
    return { errors: [`Cannot read public/data/structures.json (${e.message})`], warnings, stats: {} };
  }

  const slugRe = /^[a-z0-9_]+$/;
  const allNodes = new Map(); // node -> region id
  for (const r of regions.regions) {
        for (const q of ['high', 'low', 'lite']) {
      const f = r.files?.[q];
      if (!f) {
        if (q !== 'lite') errors.push(`Region ${r.id}: missing ${q} file entry`); // the lightest tier is optional
      } else if (!existsSync(join(root, 'public', f.path))) {
        errors.push(`Region ${r.id}: file not found: public/${f.path}`);
      }
    }
    for (const n of r.nodes) {
      if (!slugRe.test(n)) errors.push(`Node name "${n}" is not a safe slug (a-z, 0-9, underscore only)`);
      if (allNodes.has(n)) errors.push(`Node "${n}" appears in two regions`);
      allNodes.set(n, r.id);
    }
  }

  const byId = new Map();
  const statusValues = new Set(['draft', 'reviewed']);
  for (const s of structures.structures) {
    if (byId.has(s.id)) errors.push(`Duplicate structure id: ${s.id}`);
    byId.set(s.id, s);
    if (!allNodes.has(s.id)) errors.push(`Structure "${s.id}" has no matching node in any region GLB`);
    else if (allNodes.get(s.id) !== s.region) errors.push(`Structure "${s.id}" says region "${s.region}" but its node is in "${allNodes.get(s.id)}"`);
    if (!s.name_en?.trim()) errors.push(`Structure "${s.id}" has no name_en`);
    if (!s.system?.trim()) warnings.push(`Structure "${s.id}" has no system`);
    if (!statusValues.has(s.status)) errors.push(`Structure "${s.id}": status must be draft or reviewed`);
    if (s.status === 'reviewed' && (!s.reviewed_by?.trim() || !s.reviewed_on?.trim())) {
      errors.push(`Structure "${s.id}" is 'reviewed' but reviewed_by / reviewed_on are empty`);
    }
    if (s.status === 'draft' && (s.reviewed_by || s.reviewed_on)) warnings.push(`Structure "${s.id}" is draft but has reviewer fields`);
    if (!s.source) errors.push(`Structure "${s.id}" has no source (placeholder | z-anatomy | original | ...)`);
  }
  for (const [node, region] of allNodes) {
    if (!byId.has(node)) warnings.push(`Node "${node}" (${region}) has no entry in structures.json (the app will show "no data yet"). Run: npm run content:skeleton`);
  }

  const stats = {
    regions: regions.regions.length,
    nodes: allNodes.size,
    structures: byId.size,
    reviewed: [...byId.values()].filter((s) => s.status === 'reviewed').length,
    placeholderRegions: regions.regions.filter((r) => r.placeholder).length,
    excluded: regions.excluded?.length ?? 0,
    unassigned: regions.unassigned?.length ?? 0,
  };

  if (stats.unassigned) warnings.push(`${stats.unassigned} node(s) in the source GLB are not assigned to any region`);

  if (release) {
    if (stats.placeholderRegions && !allowPlaceholder) {
      errors.push(`RELEASE BLOCKED: ${stats.placeholderRegions} region(s) still contain PLACEHOLDER geometry. Replace with real models (docs/GETTING-REAL-MODELS.md). To publish a clearly-labelled demo anyway, set ALLOW_PLACEHOLDER=1.`);
    }
    if (stats.structures && stats.reviewed === 0) {
      warnings.push('No structure has been reviewed by a lecturer yet. The app will label everything "Draft". Do not present it as verified teaching material.');
    }
    for (const f of ['ATTRIBUTION.md', 'LICENSE-DATA.md', 'LICENSE']) {
      if (!existsSync(join(root, f))) errors.push(`Missing ${f}`);
    }
    try {
      if (/YOUR NAME/i.test(readFileSync(join(root, 'LICENSE'), 'utf8'))) errors.push('LICENSE still says YOUR NAME. Put the copyright holder (you or your organisation) there.');
    } catch {
      /* missing LICENSE is already reported above */
    }
    try {
      const cfg = readFileSync(join(root, 'src/config.js'), 'utf8');
      if (/quizOnlyReviewed:\s*false/.test(cfg)) warnings.push('src/config.js: quizOnlyReviewed is false, so quiz questions can use unreviewed (draft) structures. Set it to true before students use the real atlas.');
      if (/CHANGE-ME/.test(cfg)) errors.push('src/config.js still contains CHANGE-ME (set the contact e-mail used by "Report an issue").');
    } catch {
      errors.push('src/config.js missing');
    }
    const nonOriginal = [...byId.values()].filter((s) => s.source === 'z-anatomy' && !/CC-BY-SA/i.test(structures.meta?.dataLicense || ''));
    if (nonOriginal.length) errors.push('Structures derived from Z-Anatomy require meta.dataLicense to be CC-BY-SA-4.0 in structures.json');
  }

  return { errors, warnings, stats };
}
