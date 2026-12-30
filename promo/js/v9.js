import { loadAssets } from './assets.js';
import { renderFrame, setTimeline } from './v9/film.js';

const canvas = document.getElementById('film');
const ctx = canvas.getContext('2d', { alpha: false });
window.__ctx = ctx;
window.__ready = false;
window.__bootError = null;

async function boot() {
  const res = await fetch('cutlist.json', { cache: 'no-store' });
  if (!res.ok) throw new Error('cutlist.json ' + res.status);
  const json = await res.json();
  const duration = setTimeline(json);
  window.DURATION = duration;

  await document.fonts.ready;
  await loadAssets();

  window.renderFrame = (t) => renderFrame(Math.max(0, Math.min(duration, t)));
  window.renderFrame(0);
  window.__ready = true;
}

boot().catch((e) => {
  window.__bootError = String((e && e.stack) || e);
  const el = document.getElementById('boot-error');
  if (el) {
    el.style.display = 'block';
    el.textContent = window.__bootError;
  }
});
