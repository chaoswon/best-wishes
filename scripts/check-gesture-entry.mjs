// Prevent the retired screen-gesture paths from reappearing in shipped entry points.
import assert from 'node:assert/strict';
import {readdir, readFile} from 'node:fs/promises';

const at = file => new URL('../'+file,import.meta.url);
const read = file => readFile(at(file),'utf8');
const files=['index.html', ...(await readdir(at('src/'))).filter(name=>name.endsWith('.js')).map(name=>'src/'+name)];
for (const file of files) {
  assert.doesNotMatch(await read(file), /先用手指体验|触屏体验|guide-later|tree-sweep/,
                      file+' contains a retired gesture fallback');
}
for (const file of ['src/unboxing.js','src/tree-keepsakes.js']) {
  assert.doesNotMatch(await read(file),/pointer(?:down|move|up)|touch(?:start|move|end)|setPointerCapture/,
                      file+' binds a screen gesture to a gift effect');
}
assert.match(await read('src/unboxing.js'), /await showCameraGuide\(/);
assert.match(await read('src/gift.js'), /showCameraGuide\('box'\)/);

assert.match(await read('index.html'), /id="gesture-help"[^>]*>[^<]*挥手[^<]*流星雨/,
             'The first-screen gesture guide must include the wave interaction.');
