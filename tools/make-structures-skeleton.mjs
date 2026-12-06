/**
 * Adds a stub entry to public/data/structures.json for every node in regions.json that has none.
 * Never edits or deletes existing entries (your lecturers' work is safe).
 * Stubs are 'draft' with empty summaries; names are best-effort prettified from the node name.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { prettyFromSlug } from './lib/util.mjs';
import { inferSystem } from '../src/lib/systems.js';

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
      name_en: prettyFromSlug(node),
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
writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
console.log(`Added ${added} stub structure(s). Total: ${data.structures.length}. Fill in system, summary and Latin names, then have a lecturer review.`);
