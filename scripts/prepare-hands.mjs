// Package the stock MediaPipe full graph with only the palm detector it uses.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
const source = new URL('../public/vendor/hands/', import.meta.url);
const output = new URL('../public/vendor/gesture-v1/', import.meta.url);
await mkdir(output, { recursive:true });
const loader = 'hands_solution_packed_assets_loader.js';
const data = 'hands_solution_packed_assets.data';
const js = await readFile(new URL(loader, source), 'utf8');
const manifest = js.match(/loadPackage\((\{"files":.*?\})\);/s);
if (!manifest) throw new Error('Missing MediaPipe asset table');
const metadata = JSON.parse(manifest[1]);
const original = await readFile(new URL(data, source));
const entries = metadata.files.filter(f => /\/(handedness\.txt|palm_detection_full\.tflite)$/.test(f.filename));
if (entries.length !== 2 || original.length !== metadata.remote_package_size) throw new Error('Unexpected model package');
let offset = 0;
const parts = entries.map(entry => {
  const part = original.subarray(entry.start,entry.end);
  entry.start = offset;
  entry.end = offset += part.length;
  return part;
});
const files = ['hands.js','hands.binarypb','hand_landmark_full.tflite',loader,data];
for (const variant of ['wasm_bin','simd_wasm_bin']) {
  for (const extension of ['js','wasm']) files.push('hands_solution_'+variant+'.'+extension);
}
files.push('hands_solution_simd_wasm_bin.data');
for (const file of files) {
  let bytes;
  if (file === loader) bytes = Buffer.from(js.replace(manifest[1],JSON.stringify({files:entries,remote_package_size:offset})));
  else if (file === data) bytes = Buffer.concat(parts);
  else bytes = await readFile(new URL(file,source));
  await writeFile(new URL(file,output),bytes);
  if (bytes.length > 500) await writeFile(new URL(file+'.gz',output),gzipSync(bytes,{level:9}));
}
