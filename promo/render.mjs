#!/usr/bin/env node
// Render the Starlit Gift promo frame by frame with Playwright + FFmpeg.
//
//   node render.mjs --still 1.5,8.0,12.0 --outdir out/stills
//   node render.mjs --out out/draft.mp4
//   node render.mjs --out out/part.mp4 --start 7 --end 16
//
// The page exposes window.DURATION, window.renderFrame(t), window.__ready.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const key = a.slice(2);
  const next = process.argv[i + 1];
  if (!next || next.startsWith('--')) args[key] = true;
  else { args[key] = next; i++; }
}
const num = (k, d) => (args[k] === undefined ? d : Number(args[k]));
const str = (k, d) => (args[k] === undefined ? d : String(args[k]));

const ROOT = path.resolve(str('root', import.meta.dirname));
const PAGE = str('page', 'starlit.html');
const OUT = args.out ? path.resolve(str('out')) : null;
const FPS = num('fps', 30);
const CRF = num('crf', 15);
const PRESET = str('preset', 'medium');
const QUALITY = num('quality', 95);
const START = num('start', 0);
const END = num('end', null);
const STILLS = args.still ? String(args.still).split(',').map(Number).filter(Number.isFinite) : null;
const OUTDIR = path.resolve(str('outdir', path.join(ROOT, 'out', 'stills')));
const TIMEOUT = num('timeout', 180000);
const VW = num('w', 1920);
const VH = num('h', 1080);
const HEADED = !!args.headed;
const FFMPEG = process.env.FFMPEG_EXE || 'ffmpeg';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.mp4': 'video/mp4',
};

function startServer(root) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        let urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        if (urlPath === '/favicon.ico') { res.writeHead(204).end(); return; }
        if (urlPath.endsWith('/')) urlPath += 'index.html';
        const file = path.resolve(root, '.' + urlPath);
        if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403).end('forbidden'); return; }
        fs.stat(file, (err, st) => {
          if (err || !st.isFile()) { res.writeHead(404).end('404'); return; }
          res.writeHead(200, {
            'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
            'Content-Length': st.size, 'Cache-Control': 'no-store',
          });
          fs.createReadStream(file).pipe(res);
        });
      } catch (e) { res.writeHead(400).end('bad request'); }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function loadChromium() {
  const m = await import('playwright');
  return m.chromium;
}

function launchFfmpeg(outFile) {
  const p = spawn(FFMPEG, [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'image2pipe', '-framerate', String(FPS), '-i', 'pipe:0',
    '-c:v', 'libx264', '-preset', PRESET, '-crf', String(CRF),
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outFile,
  ], { windowsHide: true });
  let err = '';
  p.stderr.on('data', (d) => (err += d));
  const done = new Promise((res, rej) => {
    p.on('error', rej);
    p.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exit ' + c + ': ' + err.slice(0, 1200)))));
  });
  return { stdin: p.stdin, done };
}

function writeAsync(stream, buf) {
  return new Promise((resolve) => {
    if (stream.write(buf)) resolve();
    else stream.once('drain', resolve);
  });
}

async function main() {
  if (!STILLS && !OUT) {
    console.log('usage: node render.mjs --still <t1,t2> [--outdir dir] | --out <file.mp4> [--start s] [--end s]');
    process.exit(1);
  }
  const server = await startServer(ROOT);
  const port = server.address().port;
  const pageUrl = `http://127.0.0.1:${port}/${PAGE.replace(/^\/+/, '')}`;
  const chromium = await loadChromium();
  const browserArgs = HEADED
    ? ['--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio', '--no-first-run', '--disable-extensions']
    : [
      '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader',
      '--disable-gpu-sandbox', '--hide-scrollbars', '--mute-audio', '--no-first-run', '--disable-extensions',
      '--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
    ];
  console.log(`[browser] launching Chromium (${HEADED ? 'headed / GPU' : 'headless / swiftshader'})`);
  const browser = await chromium.launch({ headless: !HEADED, args: browserArgs });
  try {
    const page = await browser.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    console.log('[page]', pageUrl);
    await page.goto(pageUrl, { waitUntil: 'domcontentloaded', timeout: TIMEOUT });
    await page.waitForFunction('window.__ready === true || window.__bootError', null, { timeout: TIMEOUT });
    const bootError = await page.evaluate(() => window.__bootError || null);
    if (bootError) throw new Error('page boot error: ' + bootError);
    await page.evaluate(() => document.fonts.ready);
    const duration = await page.evaluate(() => window.DURATION ?? null);
    if (!duration) throw new Error('window.DURATION missing');
    if (errors.length) console.log('[console errors]', errors.slice(0, 8));
    console.log('[ready] duration', duration);

    if (STILLS) {
      fs.mkdirSync(OUTDIR, { recursive: true });
      for (const t of STILLS) {
        const tt = Math.max(0, Math.min(duration, t));
        await page.evaluate((x) => window.renderFrame(x), tt);
        const file = path.join(OUTDIR, `still-${tt.toFixed(2).replace('.', '_')}.jpg`);
        await page.screenshot({ path: file, type: 'jpeg', quality: 94 });
        console.log('[still]', file);
      }
      return;
    }

    const from = Math.max(0, START);
    const to = Math.min(duration, END ?? duration);
    const frames = Math.round((to - from) * FPS);
    if (frames <= 0) throw new Error('empty frame range');
    console.log(`[render] ${from}s → ${to}s, ${frames} frames @ ${FPS}fps`);
    const ff = launchFfmpeg(OUT);
    const cdp = await page.context().newCDPSession(page);
    for (let i = 0; i < frames; i++) {
      const t = from + i / FPS;
      await page.evaluate((x) => window.renderFrame(x), t);
      const shot = await cdp.send('Page.captureScreenshot', {
        format: 'jpeg', quality: QUALITY, fromSurface: true, captureBeyondViewport: false,
      });
      await writeAsync(ff.stdin, Buffer.from(shot.data, 'base64'));
      if (i % 90 === 0 || i === frames - 1) {
        console.log(`[frame] ${i + 1}/${frames}  t=${t.toFixed(2)}s`);
      }
    }
    ff.stdin.end();
    await ff.done;
    console.log('[done]', OUT);
    if (errors.length) console.log('[console errors]', errors.slice(0, 8));
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => {
  console.error('[FAILED]', e && e.stack || e);
  process.exit(1);
});
