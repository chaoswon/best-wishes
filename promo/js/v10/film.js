// The vertical product film, shot inside the product: one continuous 3D stage,
// four hard cuts, and almost no interface chrome.
import {
  TAU, clamp, lerp, smoothstep, ease, roundRect, hexA, mulberry32,
  makeGlowSprite, makeStarSprite, drawSprite, drawStar,
} from '../util.js';
import { F, C } from '../v9/atoms.js';
import { makeTree, makeCards, makeCam, camBasis, project, renderTree, renderCards, renderStar, STAR_Y } from './space.js';
import {
  makeCardTexture, drawParcel, drawDial, makeMeteors, drawMeteors,
  drawPrint, drawPhoneMini, drawHandOverlay,
} from './props.js';
import { makeWishParticles, drawWishParticles } from '../ui.js';
import { IMG } from '../assets.js';

const W = 1080;
const H = 1920;
export const DURATION = 61;

const GOLD = '#f4c56b';
const MINT = '#9de1c5';
const ROSE = '#ed9387';
const CREAM = '#f7ead1';

const tree = makeTree();
const cam = makeCam();
const goldSpr = makeGlowSprite('rgba(255,243,210,1)', 'rgba(255,201,110,0.4)', 64);
const mintSpr = makeGlowSprite('rgba(214,255,240,1)', 'rgba(120,205,178,0.4)', 64);

let CARDS = [];
let WISH = null;

export function boot(images) {
  CARDS = makeCards([
    makeCardTexture(images.handsLights),
    makeCardTexture(images.rain),
    makeCardTexture(images.festive),
  ]);
  WISH = makeWishParticles('愿你被温柔拥抱', { size: 120, weight: 500, family: '"Songti SC",serif', step: 4, letterSpacing: 6 });
}

/* ── helpers ─────────────────────────────────────────────────────────────── */

function typed(str, t, start, dur) {
  const p = clamp((t - start) / dur);
  return str.slice(0, Math.round(p * str.length));
}

function text(ctx, s, x, y, size, color, family = F.serif, weight = 500, align = 'left') {
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function spaced(ctx, s, x, y, size, color, sp, family = F.mono, weight = 500, align = 'left') {
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  if ('letterSpacing' in ctx) {
    ctx.letterSpacing = `${sp}px`;
    ctx.fillText(s, x, y);
    ctx.letterSpacing = '0px';
  } else ctx.fillText(s, x, y);
}

// camera keyframes: [time, px,py,pz, tx,ty,tz]
const CAM = [
  [0, 0, 5.2, 23.5, 0, 5.1, 0],
  [4.2, 0, 5.0, 19.6, 0, 5.1, 0],
  [8, 3.2, 4.6, 17.4, 0, 4.7, 0],
  [12.5, -2.8, 5.6, 18.4, 0, 4.9, 0],
  [15.2, 0, 4.9, 21.2, 0, 4.8, 0],
  [18.2, 0, 4.1, 16.3, 0, 4.4, 0],
  [20, 1.2, 3.9, 15.3, 0.2, 4.2, 0],
  [24.6, 0.4, 4.4, 17.4, 0, 4.6, 0],
  [25, 0, 4.4, 18, 0, 4.6, 0],
  [32, 0, 4.4, 18, 0, 4.6, 0],
  [34.4, 0, 1.9, 9.6, 0, 1.8, 0],
  [37.6, 0, 4.0, 16.6, 0, 4.3, 0],
  [38.4, 0, 4.5, 20.2, 0, 4.7, 0],
  [39.8, 0, 4.0, 16.1, 0, 4.3, 0],
  [44, 0, 4.8, 19.2, 0, 5.0, 0],
  [48, 1.0, 4.5, 18.0, 0, 4.8, 0],
  [52, 0, 4.2, 16.5, 0, 4.5, 0],
  [55.2, 0, 4.8, 19.4, 0, 5.0, 0],
];

function camAt(t) {
  let a = CAM[0], b = CAM[CAM.length - 1];
  for (let i = 0; i < CAM.length - 1; i++) {
    if (t >= CAM[i][0] && t <= CAM[i + 1][0]) { a = CAM[i]; b = CAM[i + 1]; break; }
  }
  if (t >= b[0]) a = b;
  const p = a === b ? 0 : smoothstep(0, 1, (t - a[0]) / (b[0] - a[0]));
  const e = ease.inOutSine(p);
  return {
    px: lerp(a[1], b[1], e), py: lerp(a[2], b[2], e), pz: lerp(a[3], b[3], e),
    tx: lerp(a[4], b[4], e), ty: lerp(a[5], b[5], e), tz: lerp(a[6], b[6], e), fov: 34,
  };
}

function yawAt(t) {
  let y = 0.13 * t;
  y += 0.05 * Math.max(0, t - 6);
  y += 0.16 * Math.max(0, t - 38) * smoothstep(38, 44, t);
  return y;
}

/* ── stage state ─────────────────────────────────────────────────────────── */

function treeState(t) {
  let mix = 0;
  let jitter = 0.55;
  let swirl = 0;
  let alpha = 1;
  let collapse = 0;
  let pixel = 0.019;

  if (t < 4.4) {
    // dust collapses into the tree
    mix = 1 - smoothstep(0.7, 4.1, t);
    jitter = 0.8;
  } else if (t >= 15 && t < 18.4) {
    mix = smoothstep(15, 16.1, t) * (1 - smoothstep(17.4, 18.4, t));
    swirl = 0.9 * smoothstep(15, 16.5, t);
    jitter = 0.32;
    pixel = 0.017 + 0.004 * mix;
  } else if (t >= 34.4 && t < 37.4) {
    mix = 1 - smoothstep(34.5, 37.2, t);
    jitter = 0.5;
    alpha = smoothstep(34.4, 34.9, t);
  } else if (t >= 38 && t < 40.4) {
    mix = smoothstep(38, 38.9, t) * (1 - smoothstep(39.3, 40.4, t));
    jitter = 0.3;
    swirl = 0.8 * smoothstep(38, 39.4, t);
  } else if (t >= 52 && t < 54.4) {
    collapse = smoothstep(52, 53.15, t);
  }

  if (t >= 41 && t < 52) alpha *= 1 - 0.55 * smoothstep(44, 47, t);
  if (t >= 53.4) alpha *= 1 - smoothstep(53.4, 54.1, t);
  if (t < 0.9) alpha = smoothstep(0.1, 0.55, t);
  if (t >= 55.4) alpha *= 0.3;

  return { mix, jitter, swirl, alpha, collapse, pixel };
}

function cardAlpha(t) {
  let a = 0;
  if (t >= 7.5) a = smoothstep(7.5, 8.6, t);
  if (t >= 25 && t < 25.4) a = 1;
  if (t >= 26.8 && t < 31) a = 0.55;
  if (t >= 32 && t < 34.4) a = 0;
  if (t >= 34.4) a = smoothstep(37.2, 38.3, t);
  if (t >= 52) a *= 1 - smoothstep(52, 52.9, t);
  if (t >= 55.4) a *= 1 - smoothstep(55.4, 56.2, t);
  return a;
}

/* ── background ──────────────────────────────────────────────────────────── */

const STARS = (() => {
  const rnd = mulberry32(77123);
  return Array.from({ length: 520 }, () => ({
    x: (rnd() - 0.5) * 22,
    y: rnd() * 12 - 1.5,
    z: (rnd() - 0.5) * 16 - 2,
    r: 0.5 + rnd() * 1.3,
    ph: rnd() * TAU,
  }));
})();

function drawSky(ctx, t, cam, b) {
  const night = smoothstep(41, 45, t) * (1 - smoothstep(50.8, 53, t));
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, night > 0.01 ? mixHex('#07151b', '#0b1a33', night) : '#07151b');
  g.addColorStop(0.45, night > 0.01 ? mixHex('#0a1a1c', '#122544', night) : '#0a1a1c');
  g.addColorStop(1, '#04100f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // warm stage glow, centred on the tree
  const cx = W * 0.5, cy = H * 0.52;
  const warm = ctx.createRadialGradient(cx, cy, 40, cx, cy, W * 0.92);
  warm.addColorStop(0, hexA('#2b4844', 0.55));
  warm.addColorStop(0.4, hexA('#173234', 0.32));
  warm.addColorStop(1, 'rgba(8,14,26,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, W, H);

  // 3D star field so the camera move reads as parallax
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of STARS) {
    const p = project(b, s.x, s.y, s.z);
    if (!p) continue;
    const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.4 + s.ph));
    const size = clamp(s.r * p.scale * 0.012, 1, 7);
    drawSprite(ctx, s.ph > 3 ? goldSpr : mintSpr, p.x, p.y, size * 5, 0.34 * tw);
  }
  ctx.restore();
}

function mixHex(a, b2, p) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b2.slice(1), 16);
  const r = Math.round(lerp((pa >> 16) & 255, (pb >> 16) & 255, p));
  const g = Math.round(lerp((pa >> 8) & 255, (pb >> 8) & 255, p));
  const bl = Math.round(lerp(pa & 255, pb & 255, p));
  return `rgb(${r},${g},${bl})`;
}

/* ── overlays ────────────────────────────────────────────────────────────── */

function caption(ctx, s, t, t0, t1, opts = {}) {
  const a = smoothstep(t0, t0 + 0.28, t) * (1 - smoothstep(t1 - 0.28, t1, t));
  if (a <= 0.01) return;
  const x = opts.x ?? 64, y = opts.y ?? 1796;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = `500 22px ${F.sans}`;
  const w = ctx.measureText(s).width;
  ctx.fillStyle = 'rgba(8,20,18,0.66)';
  roundRect(ctx, x - 22, y - 34, w + 44, 52, 26);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244,197,107,0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = hexA(GOLD, 0.9);
  ctx.beginPath(); ctx.arc(x - 4, y - 8, 3, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(247,234,209,0.86)';
  text(ctx, s, x + 10, y, 22, 'rgba(247,234,209,0.86)', F.sans, 500);
  ctx.restore();
}

/* ── acts ────────────────────────────────────────────────────────────────── */

function actOpening(ctx, t) {
  // the title types itself over the starfield
  const a = smoothstep(2.5, 3.0, t) * (1 - smoothstep(6.4, 7.0, t));
  if (a > 0.01) {
    const l1 = '把祝福';
    const l2 = '点亮成一棵树';
    const c1 = Math.round(clamp((t - 2.6) / 0.5) * l1.length);
    const c2 = Math.round(clamp((t - 3.1) / 0.9) * l2.length);
    ctx.save();
    ctx.globalAlpha = a;
    text(ctx, l1.slice(0, c1), 92, 470, 96, CREAM, F.serif, 600);
    text(ctx, l2.slice(0, c2), 92, 584, 96, c2 >= l2.length ? GOLD : CREAM, F.serif, 600);
    if (c2 >= l2.length) {
      const p = smoothstep(4.1, 4.5, t);
      ctx.font = `600 96px ${F.serif}`;
      ctx.fillStyle = hexA(GOLD, 0.85);
      ctx.fillRect(92, 614, ctx.measureText(l2).width * p, 3);
    }
    ctx.restore();
  }
  const s = smoothstep(4.4, 4.9, t) * (1 - smoothstep(6.4, 7.0, t));
  if (s > 0.01) {
    ctx.save();
    ctx.globalAlpha = s;
    spaced(ctx, '用手势，打开一份会发光的礼物', 94, 690, 27, 'rgba(247,234,209,0.72)', 2.2, F.sans, 400);
    ctx.restore();
  }
  const b = smoothstep(0.2, 0.8, t);
  ctx.save();
  ctx.globalAlpha = b * (1 - smoothstep(6.6, 7.2, t));
  spaced(ctx, 'STARLIT GIFT · 星光圣诞礼物', 94, 212, 15, hexA(GOLD, 0.6), 4.2, F.mono, 500);
  ctx.restore();
}

function actPhone(ctx, t) {
  const u = t - 25;
  const cine = smoothstep(0, 0.7, u) * (1 - smoothstep(5.6, 6.5, u));
  // the phone slides up into frame
  const inP = ease.outCubic(clamp((u - 0.02) / 0.85));
  const outP = ease.inCubic(clamp((u - 5.5) / 0.8));
  const y = lerp(H + 640, H - 560, inP) + outP * 1000;
  if (y > H + 520) return;
  const w = lerp(548, 604, ease.outCubic(clamp(u / 5.4)));
  drawPhoneMini(ctx, W * 0.5, y, w, -0.035, t, {
    alpha: smoothstep(0.02, 0.3, u) * (1 - outP),
    screenT: u,
    thumbs: [IMG.rain, IMG.cozy, IMG.festive],
  });
  // photos leaving the screen for the tree
  for (let i = 0; i < 3; i++) {
    const t0 = 2.5 + i * 0.8;
    const p = clamp((u - t0) / 0.95);
    if (p <= 0 || p >= 1) continue;
    const e = ease.inOutSine(p);
    const x0 = W * 0.5 + (i - 1) * 130;
    const y0 = y - 120;
    const x1 = W * 0.5 + (i - 1) * 300;
    const y1 = -160;
    const x = lerp(x0, x1, e) + Math.sin(p * Math.PI) * (i - 1) * 60;
    const yy = lerp(y0, y1, e);
    ctx.save();
    ctx.globalAlpha = Math.sin(p * Math.PI) * 0.95;
    ctx.translate(x, yy);
    ctx.rotate((i - 1) * 0.35 + p * (i - 1) * 0.9);
    const s = lerp(0.42, 1.15, p);
    ctx.scale(s, s);
    const tex = CARDS[i].tex;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 30;
    ctx.drawImage(tex, -90, -110, 180, 220);
    ctx.restore();
  }
  const capA = smoothstep(1.2, 1.6, u) * (1 - smoothstep(5.2, 5.7, u));
  if (capA > 0.01) {
    ctx.save();
    ctx.globalAlpha = capA;
    text(ctx, '写一句话，排几张照片。', 94, 300, 40, CREAM, F.serif, 600);
    text(ctx, '剩下的交给星光。', 94, 356, 40, hexA(GOLD, 0.9), F.serif, 600);
    ctx.restore();
  }
}

function actBox(ctx, t) {
  const u = t - 32;
  const open = smoothstep(1.35, 2.3, u);
  const fade = 1 - smoothstep(2.6, 3.5, u);
  if (fade <= 0.01) return;
  const cx = W * 0.5;
  const cy = lerp(H * 0.52, H * 0.66, smoothstep(0, 3, u));
  const size = lerp(520, 700, smoothstep(0, 3, u));
  ctx.save();
  ctx.globalAlpha = fade * smoothstep(0, 0.45, u);
  drawDial(ctx, cx, cy - size * 0.04, size * 0.44, 1, -0.3 + u * 0.05);
  drawParcel(ctx, cx, cy, size, Math.sin(u * 0.6) * 0.01, {
    open, tagAlpha: 1, alpha: 1, glow: 0.6 + open * 0.8, wobble: u * 1.4,
  });
  ctx.restore();
  // rays
  if (open > 0.05) {
    const rp = clamp((u - 1.3) / 1.2);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.sin(rp * Math.PI) * 0.9;
    const g = ctx.createRadialGradient(cx, cy - size * 0.06, 4, cx, cy - size * 0.06, size * 0.9);
    g.addColorStop(0, hexA('#fff0c4', 0.85));
    g.addColorStop(0.25, hexA('#f4c56b', 0.32));
    g.addColorStop(1, 'rgba(244,197,107,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU + u * 0.2;
      const r = size * (0.18 + rp * 0.75);
      drawSprite(ctx, goldSpr, cx + Math.cos(a) * r, cy - size * 0.06 + Math.sin(a) * r * 0.8, 40 * (1 - rp * 0.5), 0.5 * (1 - rp));
    }
    ctx.restore();
  }
}

function actEnding(ctx, t) {
  const u = t - 55.4;
  const out = 1 - smoothstep(4.9, 5.6, u);
  const scrim = ctx.createLinearGradient(0, 1000, 0, H);
  scrim.addColorStop(0, 'rgba(5,12,11,0)');
  scrim.addColorStop(0.45, 'rgba(5,12,11,0.62)');
  scrim.addColorStop(1, 'rgba(5,12,11,0.86)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 1000, W, H - 1000);
  ctx.save();
  const g = ctx.createRadialGradient(W * 0.5, H * 0.55, 30, W * 0.5, H * 0.55, W * 1.05);
  g.addColorStop(0, hexA('#2b4844', 0.55 * out));
  g.addColorStop(0.45, hexA('#173234', 0.3 * out));
  g.addColorStop(1, 'rgba(8,14,26,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const tp = clamp(u / 0.6);
  const e = ease.outExpo(tp);
  ctx.globalAlpha = clamp(tp * 2.2) * out;
  ctx.translate(92, 1330);
  ctx.scale(1.25 - 0.25 * e, 1.25 - 0.25 * e);
  text(ctx, '把祝福，', 0, 0, 86, CREAM, F.serif, 600);
  ctx.restore();

  ctx.save();
  const tp2 = clamp((u - 0.18) / 0.6);
  const e2 = ease.outExpo(tp2);
  ctx.globalAlpha = clamp(tp2 * 2.2) * out;
  ctx.translate(92, 1444);
  ctx.scale(1.2 - 0.2 * e2, 1.2 - 0.2 * e2);
  text(ctx, '点亮成一棵树', 0, 0, 86, GOLD, F.serif, 600);
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = smoothstep(0.5, 0.9, u) * out;
  spaced(ctx, 'STARLIT GIFT · 星光圣诞礼物', 94, 1216, 15, hexA(GOLD, 0.7), 4.4, F.mono, 500);
  ctx.fillStyle = hexA(GOLD, 0.24);
  ctx.fillRect(94, 1242, 150, 1);
  ctx.restore();

  const cp = smoothstep(1.1, 1.5, u);
  if (cp > 0) {
    ctx.save();
    ctx.globalAlpha = cp * out;
    roundRect(ctx, 92, 1584, 896, 92, 46);
    const cg = ctx.createLinearGradient(92, 1584, 92, 1676);
    cg.addColorStop(0, '#ffe9b6');
    cg.addColorStop(1, '#f4c56b');
    ctx.fillStyle = cg;
    ctx.fill();
    text(ctx, '做一份会发光的圣诞礼物', W / 2, 1642, 31, '#0b1a17', F.sans, 600, 'center');
    spaced(ctx, 'best-wishes.chaoswon.club', W / 2, 1736, 17, 'rgba(247,234,209,0.46)', 3, F.mono, 500, 'center');
    ctx.restore();
  }
  if (out < 1) {
    ctx.save();
    ctx.globalAlpha = 1 - out;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

/* ── frame ───────────────────────────────────────────────────────────────── */

export function renderFrame(t) {
  const ctx = window.__ctx;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);

  const ending = t >= 55.4;
  const phoneAct = t >= 25 && t < 32;
  const boxAct = t >= 32 && t < 36.2;

  const c = camAt(t);
  Object.assign(cam, c);
  const b = camBasis(cam, W, H);

  drawSky(ctx, t, cam, b);

  const st = treeState(t);
  const yaw = yawAt(t);
  const cAlpha = cardAlpha(t);

  if (!ending) {
    // soft bloom behind the tree
    const glow = ctx.createRadialGradient(W * 0.5, H * 0.48, 20, W * 0.5, H * 0.48, W * 0.78);
    glow.addColorStop(0, hexA('#f4c56b', 0.22 * (t > 34.4 && t < 37 ? smoothstep(34.4, 36, t) : 1)));
    glow.addColorStop(0.55, hexA('#c98a3c', 0.08));
    glow.addColorStop(1, 'rgba(244,197,107,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }

  if (!boxAct || t >= 34.4) {
    renderTree(ctx, tree, cam, W, H, {
      t,
      yaw,
      mix: st.mix,
      mixJitter: st.jitter,
      swirl: st.swirl,
      alpha: st.alpha * (phoneAct ? 0.5 : 1) * (ending ? 0.5 : 1),
      glow: 1,
      pixel: st.pixel,
      collapse: st.collapse,
      cloudScale: t < 4.6
        ? lerp(1.9, 0.5, ease.outCubic(clamp((t - 0.3) / 2.6)))
        : (st.mix > 0.02 ? 0.6 : 1),
    });
  }

  if (cAlpha > 0.002 && !ending) {
    const pluck = t >= 20 && t < 24.6;
    const offset = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    if (pluck) {
      const p = ease.inCubic(clamp((t - 20) / 0.7));
      offset[0] = [0.1 * p, 0.35 * p, 5.4 * p];
    }
    renderCards(ctx, CARDS, cam, W, H, {
      t, yaw, alpha: cAlpha, bloom: st.mix * 0.55, offset,
      highlight: pluck ? 0 : -1,
    });
  }
  renderStar(ctx, cam, W, H, {
    t, yaw,
    alpha: ending ? 0.92 : Math.min(1.15, Math.max(st.alpha * 0.92, cAlpha * 0.9) * (1 + st.collapse * 0.9)),
    scale: 1 + st.collapse * 1.5,
  });

  // meteors
  const metA = smoothstep(41, 42.4, t) * (1 - smoothstep(49.8, 51.4, t));
  if (metA > 0.01) drawMeteors(ctx, METEORS, t - 40.6, W, H, metA);

  // acts
  if (boxAct) actBox(ctx, t);
  if (phoneAct) actPhone(ctx, t);
  if (!ending) actOpening(ctx, t);

  // plucked keepsake print
  if (t >= 20.75 && t < 24.7) {
    const pin = clamp((t - 20.75) / 0.55);
    const pout = clamp((t - 24.05) / 0.6);
    const e = ease.outCubic(pin);
    const hold = Math.sin((t - 20.75) * 0.75) * 9 + Math.sin((t - 20.75) * 0.31) * 5;
    drawPrint(ctx, W / 2, lerp(980, 880, e) + hold - pout * 260, lerp(300, 760, e),
      lerp(-0.16, -0.02, e) + Math.sin((t - 20.75) * 0.6) * 0.004,
      IMG.handsLights, '一起躲过雨的屋檐', '—— 啊峰', clamp(pin * 1.4) * (1 - pout));
  }

  // wish stardust
  if (t >= 44.2 && t < 52.2) {
    const a = smoothstep(44.2, 44.9, t) * (1 - smoothstep(50.6, 51.9, t));
    drawWishParticles(ctx, WISH, t, 44.2, 2.4, W / 2, 720, { alpha: a * 0.9, scale: 0.92, glow: 1 });
    const dp = smoothstep(47.6, 48.3, t) * (1 - smoothstep(50.6, 51.6, t));
    if (dp > 0.01) {
      ctx.save();
      ctx.globalAlpha = dp;
      spaced(ctx, '给小丽', W / 2, 1000, 18, 'rgba(240,212,151,0.9)', 6, F.serif, 500, 'center');
      ctx.fillStyle = 'rgba(240,212,151,0.4)';
      ctx.fillRect(W / 2 - 30, 1020, 60, 1);
      text(ctx, '—— 啊峰', W / 2 + 130, 1068, 19, 'rgba(241,229,204,0.72)', F.serif, 400, 'center');
      ctx.restore();
    }
  }

  // hand skeleton
  drawHands(ctx, t);

  // stash: the gathered star drops into the box, the lid closes over it
  if (t >= 53.15 && t < 55.4) {
    const u = t - 53.15;
    const b2 = camBasis(cam, W, H);
    const sp = project(b2, 0, STAR_Y + 0, 0) || { x: W / 2, y: 620 };
    const boxY = 1080;
    const drop = ease.inCubic(clamp(u / 0.5));
    const cx = lerp(sp.x, W / 2, drop);
    const cy = lerp(sp.y, boxY - 120, drop);
    // falling spark
    if (u < 0.62) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 10; i++) {
        const q = clamp(drop - i * 0.03);
        drawSprite(ctx, goldSpr, lerp(sp.x, cx, q), lerp(sp.y, cy, q) + i * 8, 60 - i * 4, 0.5 * (1 - drop));
      }
      drawSprite(ctx, goldSpr, cx, cy, 180, 0.85);
      ctx.restore();
    }
    const boxA = smoothstep(0.28, 0.6, u);
    const close = smoothstep(0.4, 1.1, u);
    if (boxA > 0.01) {
      ctx.save();
      ctx.globalAlpha = boxA;
      drawDial(ctx, W / 2, boxY - 40, 300, 0.9, -0.3);
      drawParcel(ctx, W / 2, boxY, 500, -0.01, {
        open: 1 - close, tagAlpha: smoothstep(1.1, 1.5, u), alpha: 1,
        glow: 0.5 + 0.8 * (1 - close), wobble: u * 1.2,
      });
      ctx.restore();
    }
  }

  // the spark that starts everything
  if (t < 1.9) {
    const b2 = camBasis(cam, W, H);
    const sp = project(b2, 0, STAR_Y, 0) || { x: W / 2, y: 700 };
    const p = clamp((t - 0.15) / 1.5);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const a = Math.sin(Math.min(1, p * 1.6) * Math.PI) * 0.9;
    if (a > 0.01) {
      const g = ctx.createRadialGradient(sp.x, sp.y, 2, sp.x, sp.y, 120 + p * 420);
      g.addColorStop(0, hexA('#fff4d2', 0.55 * a));
      g.addColorStop(0.4, hexA('#f4c56b', 0.18 * a));
      g.addColorStop(1, 'rgba(244,197,107,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      if (p > 0.1 && p < 0.85) {
        const rp = (p - 0.1) / 0.75;
        ctx.strokeStyle = hexA('#ffe3a8', 0.35 * (1 - rp));
        ctx.lineWidth = 2 * (1 - rp) + 0.5;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 40 + rp * 520, 0, TAU);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // small captions, only where the picture needs words
  caption(ctx, '张掌 · 星光绽放', t, 15.0, 17.2, { y: 1796 });
  caption(ctx, '握拳 · 星光归位', t, 17.6, 19.8, { y: 1796 });
  caption(ctx, '捏合 · 摘下一段回忆', t, 20.1, 23.9, { y: 1796 });
  caption(ctx, '她只需要点开链接', t, 32.2, 34.2, { y: 1796 });
  caption(ctx, '挥手 · 唤来流星雨', t, 41.0, 43.6, { y: 1796 });
  caption(ctx, '握拳 · 收下祝福', t, 52.2, 54.6, { y: 1796 });

  if (ending) actEnding(ctx, t);

  // grade
  drawVignette(ctx, 0.42);
  drawGrain(ctx, t);
  drawFlashes(ctx, t);
}

const METEORS = makeMeteors(4242, 46);

function drawHands(ctx, t) {
  // act 2: the maker's hand drives the tree
  if (t >= 12.6 && t < 20.4) {
    const inA = smoothstep(12.6, 13.4, t);
    const outA = 1 - smoothstep(19.6, 20.4, t);
    const pinchP = smoothstep(15.6, 16.0, t) * (1 - smoothstep(16.9, 17.3, t));
    drawHandOverlay(ctx, 780 + 30 * inA, 1280, 0.78, 'open', t, inA * outA * 0.55, {
      mix: pinchP > 0.4 ? 'pinch' : null,
      mixP: pinchP, rot: -0.06, accent: MINT,
    });
  }
  // act 4/5: the receiver's hand
  if (t >= 37.4 && t < 44.2) {
    const a = smoothstep(37.4, 38.2, t) * (1 - smoothstep(43.4, 44.2, t));
    const wave = t >= 40.6;
    drawHandOverlay(ctx, wave ? 250 : 230, 1330, 0.72,
      wave ? 'wave' : 'open', t, a * 0.5,
      { rot: wave ? -0.22 + Math.sin(t * 2.4) * 0.1 : -0.05, accent: GOLD });
  }
}

function drawVignette(ctx, alpha) {
  const g = ctx.createRadialGradient(W / 2, H * 0.46, Math.min(W, H) * 0.45, W / 2, H * 0.46, Math.max(W, H) * 0.92);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${alpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

const GRAIN = (() => {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const rnd = mulberry32(90210);
  for (let i = 0; i < size * size; i++) {
    const v = rnd();
    img.data[i * 4] = 255;
    img.data[i * 4 + 1] = 250;
    img.data[i * 4 + 2] = 240;
    img.data[i * 4 + 3] = v > 0.5 ? 20 : 6;
  }
  g.putImageData(img, 0, 0);
  return c;
})();

function drawGrain(ctx, t) {
  const pat = ctx.createPattern(GRAIN, 'repeat');
  if (!pat) return;
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.translate(-Math.round((t * 23) % 256), -Math.round((t * 31) % 256));
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, W + 256, H + 256);
  ctx.restore();
}

function drawFlashes(ctx, t) {
  const cuts = [25.0, 32.0, 55.4];
  let a = 0;
  for (const c of cuts) {
    const d = t - c;
    if (d >= 0 && d < 0.2) a = Math.max(a, (1 - d / 0.2) * 0.5);
  }
  if (a > 0.002) {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = '#fff3dd';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}