import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendRoot = path.resolve(__dirname, '..');
const targetDir = path.join(frontendRoot, 'public', 'wasm');

fs.mkdirSync(targetDir, { recursive: true });

// 1. Copy MediaPipe WASM files
const mpWasm = path.join(frontendRoot, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
if (fs.existsSync(mpWasm)) {
  for (const entry of fs.readdirSync(mpWasm)) {
    const src = path.join(mpWasm, entry);
    if (fs.statSync(src).isFile()) {
      fs.copyFileSync(src, path.join(targetDir, entry));
    }
  }
  console.log('Copied MediaPipe WASM assets.');
}

// 2. Copy ONNX Runtime Web WASM & MJS workers
const ortDist = path.join(frontendRoot, 'node_modules', 'onnxruntime-web', 'dist');
if (fs.existsSync(ortDist)) {
  for (const entry of fs.readdirSync(ortDist)) {
    if (entry.endsWith('.wasm') || entry.endsWith('.mjs')) {
      const src = path.join(ortDist, entry);
      if (fs.statSync(src).isFile()) {
        fs.copyFileSync(src, path.join(targetDir, entry));
      }
    }
  }
  console.log('Copied ONNX Runtime Web WASM assets.');
}
