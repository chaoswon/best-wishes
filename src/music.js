import soundtrack from './audio/silent-night-piano.mp3?url';

const player = new Audio();
player.preload = 'none';
player.loop = true;
player.volume = .53;
const controls = document.querySelectorAll('[data-music]');
const key = 'starlit.music-muted';
let enabled = true;
let failed = false;
let revision = 0;
try { enabled = localStorage.getItem(key) !== 'yes'; } catch {}

function render() {
  for (const button of controls) {
    button.textContent = failed ? '重试音乐' : enabled ? '关闭音乐' : '开启音乐';
    button.setAttribute('aria-label', button.textContent + '《平安夜 · 炉边钢琴》');
    button.dataset.playing = String(enabled && !player.paused);
  }
}

function play() {
  if (!enabled || document.hidden || (!player.paused && !failed)) return;
  const ticket = ++revision;
  if (!player.src || failed) player.src = soundtrack;
  failed = false;
  player.play().catch(error => {
    if (ticket !== revision) return;
    // A browser that requires user activation can retry on the next interaction.
    failed = error.name !== 'NotAllowedError' && error.name !== 'AbortError';
    render();
  });
}

function pause() {
  revision++;
  player.pause();
  render();
}

for (const button of controls) {
  button.onclick = () => {
    enabled = failed || !enabled;
    try { localStorage.setItem(key, enabled ? 'no' : 'yes'); } catch {}
    failed = false;
    if (enabled) play();
    else pause();
    render();
  };
}

function unlock(event) {
  if (!event.isTrusted || event.target.closest?.('[data-music]') || failed) return;
  play();
}
document.addEventListener('click', unlock, true);
document.addEventListener('keydown', unlock, true);
for (const event of ['playing','pause']) player.addEventListener(event, render);
player.addEventListener('error', () => { failed = enabled; render(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
  else if (!failed) play();
});
window.addEventListener('pagehide', pause);
window.addEventListener('pageshow', event => { if (event.persisted && !failed) play(); });
render();
play();
