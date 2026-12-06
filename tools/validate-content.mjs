import { validateContent } from './lib/validate.mjs';

const release = process.argv.includes('--release') || process.env.RELEASE === '1';
const allowPlaceholder = process.env.ALLOW_PLACEHOLDER === '1';
const { errors, warnings, stats } = validateContent({ release, allowPlaceholder });

console.log(`Content check (${release ? 'RELEASE' : 'development'} mode):`, JSON.stringify(stats));
for (const w of warnings) console.warn(`  warning: ${w}`);
for (const e of errors) console.error(`  ERROR: ${e}`);
if (errors.length) {
  console.error(`\n${errors.length} error(s). Fix them before continuing.`);
  process.exit(1);
}
console.log('OK');
