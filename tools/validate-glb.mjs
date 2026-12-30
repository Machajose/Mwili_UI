// Checks every built model file with the Khronos glTF validator.
// Run after `npm run models:build`:  npm run models:check
// Add --strict to also fail on warnings.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import validator from 'gltf-validator';

const strict = process.argv.includes('--strict');
const regionsPath = 'public/data/regions.json';
if (!existsSync(regionsPath)) {
  console.error('No public/data/regions.json. Run npm run models:build first.');
  process.exit(1);
}
const regions = JSON.parse(readFileSync(regionsPath, 'utf8')).regions;
let errors = 0;
let warnings = 0;
let files = 0;

for (const r of regions) {
  for (const [tier, f] of Object.entries(r.files || {})) {
    const path = join('public', f.path);
    if (!existsSync(path)) {
      console.error(`MISSING  ${r.id} ${tier}: ${path}`);
      errors++;
      continue;
    }
    const bytes = new Uint8Array(readFileSync(path));
    const rep = await validator.validateBytes(bytes, { uri: f.path, maxIssues: 50, ignoredIssues: ['UNSUPPORTED_EXTENSION'] });
    files++;
    const { numErrors, numWarnings } = rep.issues;
    errors += numErrors;
    warnings += numWarnings;
    const tag = numErrors ? 'ERROR  ' : numWarnings ? 'warning' : 'ok     ';
    console.log(`${tag}  ${r.id} ${tier}  (${numErrors} errors, ${numWarnings} warnings)`);
    for (const m of rep.issues.messages.filter((x) => x.severity <= 1).slice(0, 5)) {
      console.log(`           ${m.severity === 0 ? 'error' : 'warn'} ${m.code} at ${m.pointer}: ${m.message}`);
    }
  }
}
console.log(`\n${files} files checked: ${errors} errors, ${warnings} warnings.`);
if (errors || (strict && warnings)) process.exit(1);
