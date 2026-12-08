/**
 * Prepares the files the live hand mode needs, so the app never loads code from another website
 * (the strict security policy forbids that, and it keeps the app working on poor connections):
 *   public/mediapipe/wasm/*              copied from the installed @mediapipe/tasks-vision package
 *   public/mediapipe/hand_landmarker.task  downloaded once from Google's model storage
 * Run with: npm run setup:hand. It is safe to run again. A failure only prints a warning (the rest of the
 * atlas works without it); add --strict to make a failure stop the build.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const strict = process.argv.includes('--strict');
const outDir = join(root, 'public', 'mediapipe');
const wasmSrc = join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const modelPath = join(outDir, 'hand_landmarker.task');

function problem(msg) {
  console.warn(`setup:hand: ${msg}`);
  if (strict) process.exit(1);
}

mkdirSync(join(outDir, 'wasm'), { recursive: true });

if (!existsSync(wasmSrc)) {
  problem('node_modules/@mediapipe/tasks-vision is missing. Run: npm install');
} else {
  let n = 0;
  for (const f of readdirSync(wasmSrc)) {
    copyFileSync(join(wasmSrc, f), join(outDir, 'wasm', f));
    n++;
  }
  console.log(`setup:hand: copied ${n} wasm files to public/mediapipe/wasm`);
}

if (existsSync(modelPath) && statSync(modelPath).size > 1_000_000) {
  console.log('setup:hand: hand_landmarker.task already present');
} else {
  try {
    const res = await fetch(MODEL_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 1_000_000) throw new Error(`download too small (${buf.length} bytes)`);
    writeFileSync(modelPath, buf);
    console.log(`setup:hand: downloaded hand_landmarker.task (${(buf.length / 1048576).toFixed(1)} MB)`);
  } catch (e) {
    problem(`could not download the hand model (${e.message}). Download it in a browser from ${MODEL_URL} and save it as public/mediapipe/hand_landmarker.task`);
  }
}