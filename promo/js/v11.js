import { loadAssets, IMG } from './assets.js';
import { renderFrame, boot, DURATION } from './v11/film.js';

const canvas = document.getElementById('film');
const ctx = canvas.getContext('2d', { alpha: false });
window.__ctx = ctx;
window.__ready = false;
window.__bootError = null;

async function main() {
  await document.fonts.ready;
  await loadAssets();
  boot(IMG);
  window.DURATION = DURATION;
  window.renderFrame = (t) => renderFrame(Math.max(0, Math.min(DURATION, t)));
  window.renderFrame(0);
  window.__ready = true;
}

main().catch((e) => {
  window.__bootError = String((e && e.stack) || e);
  const el = document.getElementById('boot-error');
  if (el) { el.style.display = 'block'; el.textContent = window.__bootError; }
});
