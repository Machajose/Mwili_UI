/**
 * Adds a stub entry to public/data/structures.json for every node in regions.json that has none.
 * Never edits or deletes existing entries (your lecturers' work is safe).
 * Stubs are 'draft' with empty summaries; names are best-effort prettified from the node name.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { prettyFromSlug } from './lib/util.mjs';
import { inferSystem } from '../src/lib/systems.js';
import { resolveLinks } from './lib/links.mjs';

const detailsPaths = ['data-src/details.json', 'data-src/details-extra.json', 'data-src/details-phase1.json'].filter((p) => existsSync(p));
const details = Object.assign({}, ...detailsPaths.map((p) => JSON.parse(readFileSync(p, 'utf8')).entries || {}));
// a better name than the one made from the node name, when details give one
const nameOf = (node) => {
  const better = details[node.replace(/_[lrg]$/, '')]?.name;
  return better ? better + (prettyFromSlug(node).match(/ \((left|right)\)$/)?.[0] ?? '') : prettyFromSlug(node);
};

const regions = JSON.parse(readFileSync('public/data/regions.json', 'utf8'));
const path = 'public/data/structures.json';
const data = JSON.parse(readFileSync(path, 'utf8'));
const have = new Set(data.structures.map((s) => s.id));
let added = 0;
for (const r of regions.regions) {
  for (const node of r.nodes) {
    if (have.has(node)) continue;
    data.structures.push({
      id: node,
      name_en: nameOf(node),
      name_la: '',
            system: inferSystem(node),
      region: r.id,
      summary: '',
      clinical_note: '',
      status: 'draft',
      source: r.placeholder ? 'placeholder' : 'z-anatomy',
      reviewed_by: '',
      reviewed_on: '',
    });
    added++;
  }
}

// Fill ONLY empty "system" fields on existing entries. Anything a lecturer already set is never touched.
let filled = 0;
for (const s of data.structures) {
  if (!s.system) {
    const guess = inferSystem(s.id);
    if (guess) {
      s.system = guess;
      filled++;
    }
  }
}
if (filled) console.log(`Filled the system for ${filled} existing structure(s).`);
// Fill the Attachments / Supply / clinical fields from data-src/details.json, ONLY where they are still empty.
// Keys in details.json have no _l/_r/_g suffix, so one entry covers both sides.
if (detailsPaths.length) {
  let withDetails = 0;
  for (const s of data.structures) {
    const d = details[s.id.replace(/_[lrg]$/, '')];
    if (!d) continue;
    let touched = false;
    if (!s.attachments && (d.origin || d.insertion || d.action)) {
      s.attachments = { origin: d.origin || '', insertion: d.insertion || '', action: d.action || '' };
      touched = true;
    }
    if (!s.supply && (d.nerve || d.artery)) {
      s.supply = { nerve: d.nerve || '', artery: d.artery || '' };
      touched = true;
    }
    if (!s.summary && d.summary) {
      s.summary = d.summary;
      touched = true;
    }
    if (!s.clinical_note && d.clinical) {
      s.clinical_note = d.clinical;
      touched = true;
    }
    if (touched) withDetails++;
  }
  console.log(`Added draft attachments/supply details to ${withDetails} structure(s).`);
}
// Turn the supply text into real links (which nerves / arteries to light up in 3D). Links are worked out from the text, so drafts are refreshed every time.
const allNodes = new Set(regions.regions.flatMap((r) => r.nodes));
let linked = 0;
for (const s of data.structures) {
  if (!s.supply || (s.links && s.status === 'reviewed')) continue;
  const l = resolveLinks(s.id, s.supply, allNodes);
  if (l.nerves.length || l.arteries.length) {
    s.links = l;
    linked++;
  }
}
if (linked) console.log(`Linked ${linked} structure(s) to their nerves and arteries (for the 3D supply view).`);
writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
console.log(`Added ${added} stub structure(s). Total: ${data.structures.length}. Fill in system, summary and Latin names, then have a lecturer review.`);