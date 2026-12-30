// Timeline + composition for the 61 s vertical product film.
import {
  TAU, clamp, lerp, smoothstep, ease, roundRect, hexA, FONTS, mulberry32,
  makeGlowSprite, makeStarSprite, drawSprite, drawStar,
} from '../util.js';
import { C, F, SW, SH, PHONE, SCREEN, font, text, spaced, ring, dot, fourStar } from './atoms.js';
import { drawPhone } from './phone.js';
import { drawCard, drawMoreCard, drawFlashCard } from './cards.js';
import { SCREENS } from './screens.js';
import {
  THEMES, getTheme, chrome, cardColors, drawThemeBackground, drawVignette, hexToRgba,
} from './theme.js';
import { makeTree, makeBranchLines, drawTree } from '../tree.js';
import { drawGiftBox } from '../ui.js';
import { IMG } from '../assets.js';

const W = 1080;
const H = 1920;

const THEME = getTheme('amber-noir');
const HUD = chrome(THEME);
const GOLD = '#f2cf87';
const CREAM = '#f6ead0';

const TREE = makeTree(2600);
const BRANCHES = makeBranchLines();
const starSpr = makeStarSprite('rgba(255,250,235,1)', 180);
const goldSpr = makeGlowSprite('rgba(255,243,210,1)', 'rgba(255,201,110,0.4)', 64);

// deterministic drifting dust in the outer field
const DUST = (() => {
  const rnd = mulberry32(20261224);
  const out = [];
  for (let i = 0; i < 90; i++) {
    out.push({
      x: rnd() * W, y: rnd() * H, r: 0.8 + rnd() * 2.4,
      vy: 6 + rnd() * 22, ph: rnd() * TAU, a: 0.1 + rnd() * 0.4, warm: rnd() > 0.3,
    });
  }
  return out;
})();

let TL = null;
let DURATION = 61;

export function setTimeline(json) {
  TL = json;
  DURATION = json.duration;
  return DURATION;
}

/* ── phase resolution ────────────────────────────────────────────────────── */

function roundAt(t) {
  if (!TL || t < TL.opening.end) return null;
  if (t >= TL.ending.start) return null;
  const { rounds } = TL;
  for (const r of rounds) {
    if (t >= r.card[0] && t < r.seg[1]) return r;
  }
  return null;
}

/* ── outer field ─────────────────────────────────────────────────────────── */

function drawField(ctx, t) {
  const bg = THEME.colors;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a0806');
  g.addColorStop(0.44, bg.bg);
  g.addColorStop(1, '#050403');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // theme glow: antique gold, upper right
  const r1 = ctx.createRadialGradient(W * 0.72, H * 0.2, 20, W * 0.72, H * 0.2, W * 0.95);
  r1.addColorStop(0, 'rgba(201,164,90,0.09)');
  r1.addColorStop(0.44, 'rgba(201,164,90,0.028)');
  r1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = r1;
  ctx.fillRect(0, 0, W, H);

  // a cool green hint so the frame belongs to the product, lower left
  const r2 = ctx.createRadialGradient(W * 0.12, H * 0.88, 20, W * 0.12, H * 0.88, W * 0.66);
  r2.addColorStop(0, 'rgba(45,122,101,0.1)');
  r2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = r2;
  ctx.fillRect(0, 0, W, H);

  // metal foil sweep (theme material: foil)
  const ang = (-24 * Math.PI) / 180;
  const dx = Math.cos(ang) * W;
  const dy = Math.sin(ang) * H;
  const fg = ctx.createLinearGradient(W / 2 - dx, H / 2 - dy, W / 2 + dx, H / 2 + dy);
  fg.addColorStop(0, 'rgba(255,226,170,0)');
  fg.addColorStop(0.42, 'rgba(255,226,170,0.022)');
  fg.addColorStop(0.5, 'rgba(255,244,214,0.045)');
  fg.addColorStop(0.58, 'rgba(255,226,170,0.022)');
  fg.addColorStop(1, 'rgba(255,226,170,0)');
  ctx.fillStyle = fg;
  ctx.fillRect(0, 0, W, H);

  // vertical light shaft behind the phone
  const sx = W * 0.5;
  const shaft = ctx.createLinearGradient(sx, 0, sx, H);
  shaft.addColorStop(0, 'rgba(242,207,135,0.02)');
  shaft.addColorStop(0.5, 'rgba(242,207,135,0.007)');
  shaft.addColorStop(1, 'rgba(242,207,135,0)');
  ctx.fillStyle = shaft;
  ctx.fillRect(sx - 320, 0, 640, H);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const d of DUST) {
    const y = (d.y - t * d.vy + H * 2) % (H + 80) - 40;
    const x = d.x + Math.sin(t * 0.5 + d.ph) * 16;
    const a = d.a * (0.55 + 0.45 * Math.sin(t * 1.6 + d.ph));
    drawSprite(ctx, d.warm ? goldSpr : starSpr, x, y, d.r * 7, a * 0.42);
  }
  ctx.restore();
}

// A static, deterministic grain tile: cheaper and cleaner than the theme's grain at 1080x1920.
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
    img.data[i * 4 + 3] = v > 0.5 ? 26 : 8;
  }
  g.putImageData(img, 0, 0);
  return c;
})();

function grainOverlay(ctx, t) {
  const pat = ctx.createPattern(GRAIN, 'repeat');
  if (!pat) return;
  ctx.save();
  ctx.globalAlpha = 0.32;
  ctx.translate(-Math.round((t * 23) % 256), -Math.round((t * 31) % 256));
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, W + 256, H + 256);
  ctx.restore();
}

/* ── HUD ─────────────────────────────────────────────────────────────────── */

function capsule(ctx, x, y, num, label, alpha = 1) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  font(ctx, 19, F.mono, 600);
  const nw = ctx.measureText(num).width;
  font(ctx, 20, F.sans, 500);
  const lw = ctx.measureText(label).width;
  const w = 22 + nw + 12 + lw + 22;
  const h = 48;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = HUD.capsule.bg;
  ctx.fill();
  ctx.strokeStyle = HUD.capsule.border;
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, num, x + 22, y + 31, 19, HUD.capsule.numberColor, F.mono, 600);
  ctx.fillStyle = hexA('#ffffff', 0.16);
  ctx.fillRect(x + 22 + nw + 6, y + 15, 1, 18);
  text(ctx, label, x + 22 + nw + 18, y + 31, 20, HUD.capsule.textColor, F.sans, 500);
  ctx.restore();
}

function drawHud(ctx, t, opts = {}) {
  const { alpha = 1, stepLabel = '', idx = '', remaining = 0, showCount = true, dark = false } = opts;
  const inkMark = dark ? 'rgba(26,24,19,0.5)' : 'rgba(255,255,255,0.34)';
  const inkCount = dark ? 'rgba(26,24,19,0.62)' : HUD.countdown.color;
  ctx.save();
  ctx.globalAlpha = alpha;
  capsule(ctx, 48, 44, idx, stepLabel);
  spaced(ctx, 'STARLIT GIFT', W - 48, 74, 16, inkMark, 4, F.mono, 500, 'right');
  if (showCount) {
    const secs = Math.max(0, remaining);
    const shown = `00:${String(Math.floor(secs)).padStart(2, '0')}.${String(Math.floor((secs % 1) * 100)).padStart(2, '0')}`;
    text(ctx, shown, W - 48, H - 46, 21, inkCount, F.mono, 500, 'right');
    ctx.fillStyle = dark ? 'rgba(26,24,19,0.16)' : 'rgba(255,255,255,0.16)';
    ctx.fillRect(W - 148, H - 68, 44, 1);
    text(ctx, '', W - 48, H - 88, 14, 'rgba(255,255,255,0.3)', F.mono, 500, 'right');
  }
  ctx.restore();
}

/* ── phone stage ─────────────────────────────────────────────────────────── */

function screenFnFor(name) {
  return SCREENS[name] || ((ctx) => {
    ctx.fillStyle = '#04120f';
    ctx.fillRect(0, 0, SW, SH);
  });
}

function drawStage(ctx, t, round, u) {
  // A slow push on the device itself keeps the status bar and app bar intact
  // while still giving the cut a little camera motion.
  const push = 1 + 0.022 * ease.outCubic(clamp(u / 2.6));
  const fn = screenFnFor(round.screen);
  drawPhone(ctx, t, {
    scale: push,
    yOffset: -6 * ease.outCubic(clamp(u / 2.6)),
    screen: (c, tt) => fn(c, Math.max(0, u), tt),
  });
}

/* ── opening ─────────────────────────────────────────────────────────────── */

function drawOpening(ctx, t) {
  const treeP = clamp((t - 0.55) / 1.9);
  const treeOut = 1 - 0.86 * smoothstep(6.15, 6.75, t);

  // star ignition
  if (t < 1.2) {
    const p = clamp(t / 0.9);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawStar(ctx, starSpr, W / 2, 980, 60 + 420 * ease.outCubic(p), 0.2, 0.8 * (1 - p * 0.5));
    ctx.restore();
  }

  // top scrim so the type always reads
  const sc = ctx.createLinearGradient(0, 0, 0, 860);
  sc.addColorStop(0, 'rgba(5,4,3,0.86)');
  sc.addColorStop(0.45, 'rgba(5,4,3,0.5)');
  sc.addColorStop(1, 'rgba(5,4,3,0)');
  ctx.fillStyle = sc;
  ctx.fillRect(0, 0, W, 860);

  drawTree(ctx, TREE, BRANCHES, {
    t, cx: W / 2, baseY: 1620, height: 880, yaw: 0.3 + Math.sin(t * 0.2) * 0.03,
    progress: treeP, mode: 'grow', origin: { x: W / 2, y: 1120 },
    opacity: treeOut, glow: 1.05, star: smoothstep(2.2, 2.9, t) * treeOut + 0.012,
    ornaments: 0, showGround: true,
  });

  const titleIn = smoothstep(1.0, 1.4, t);
  const l1 = '把祝福';
  const l2 = '点亮成一棵树';
  const c1 = Math.round(clamp((t - 1.05) / 0.55) * l1.length);
  const c2 = Math.round(clamp((t - 1.7) / 0.85) * l2.length);
  ctx.save();
  ctx.globalAlpha = titleIn * (1 - smoothstep(6.1, 6.6, t));
  font(ctx, 104, F.serif, 600);
  ctx.fillStyle = '#f8f2e4';
  ctx.textAlign = 'left';
  ctx.fillText(l1.slice(0, c1), 92, 408);
  ctx.fillText(l2.slice(0, c2), 92, 530);
  // accent on the last glyph
  if (c2 >= l2.length) {
    const p = smoothstep(2.6, 2.9, t);
    const w = ctx.measureText(l2).width;
    ctx.fillStyle = hexA(GOLD, 0.9 * p);
    ctx.fillRect(92, 558, w * p, 3);
  }
  // caret
  if ((c1 < l1.length || c2 < l2.length) && Math.sin(t * 12) > 0) {
    const cur = c1 < l1.length ? l1.slice(0, c1) : l2.slice(0, c2);
    const yy = c1 < l1.length ? 408 : 530;
    const cx = 92 + ctx.measureText(cur).width + 4;
    ctx.fillStyle = hexA(GOLD, 0.8);
    ctx.fillRect(cx, yy - 82, 3, 96);
  }
  ctx.restore();

  // subtitle
  const sp = smoothstep(2.75, 3.15, t) * (1 - smoothstep(6.1, 6.6, t));
  if (sp > 0) {
    ctx.save();
    ctx.globalAlpha = sp;
    spaced(ctx, '用手势，打开一份会发光的礼物', 94, 636, 29, 'rgba(246,234,208,0.74)', 2.4, F.sans, 400);
    ctx.restore();
  }

  // brand line
  const bp = smoothstep(3.3, 3.7, t) * (1 - smoothstep(6.1, 6.6, t));
  if (bp > 0) {
    ctx.save();
    ctx.globalAlpha = bp;
    spaced(ctx, 'STARLIT GIFT · 星光圣诞礼物', 94, 214, 16, hexA(GOLD, 0.68), 4.4, F.mono, 500);
    ctx.fillStyle = hexA(GOLD, 0.28);
    ctx.fillRect(94, 238, 150, 1);
    ctx.restore();
  }

  // gesture legend, inline under the subtitle
  const gp = smoothstep(3.9, 4.3, t) * (1 - smoothstep(6.1, 6.6, t));
  if (gp > 0) {
    ctx.save();
    ctx.globalAlpha = gp;
    const items = [['01', '张掌', '拆开礼盒'], ['02', '捏合', '翻阅照片'], ['03', '握拳', '收下祝福']];
    let x = 94;
    items.forEach((it, i) => {
      const y = 700;
      text(ctx, it[0], x, y, 14, hexA(GOLD, 0.6), F.mono, 600);
      text(ctx, it[1], x + 28, y, 25, CREAM, F.sans, 500);
      font(ctx, 25, F.sans, 500);
      x += 28 + ctx.measureText(it[1]).width + 12;
      text(ctx, it[2], x, y, 22, 'rgba(246,234,208,0.52)', F.sans, 400);
      font(ctx, 22, F.sans, 400);
      x += ctx.measureText(it[2]).width + 34;
      if (i < 2) {
        ctx.fillStyle = hexA(GOLD, 0.24);
        ctx.fillRect(x - 18, y - 8, 1, 20);
      }
    });
    ctx.restore();
  }
}

/* ── ending ──────────────────────────────────────────────────────────────── */

function drawEnding(ctx, t) {
  const u = t - TL.ending.start;
  const out = 1 - smoothstep(5.4, 6.0, u);

  // field
  ctx.save();
  ctx.fillStyle = '#0c0a08';
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W / 2, H * 0.58, 30, W / 2, H * 0.58, W * 1.1);
  g.addColorStop(0, 'rgba(242,207,135,0.16)');
  g.addColorStop(0.5, 'rgba(242,207,135,0.04)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // tree
  const treeP = smoothstep(0.25, 1.35, u);
  drawTree(ctx, TREE, BRANCHES, {
    t, cx: W / 2, baseY: 1560, height: 800, yaw: 0.3 + Math.sin(t * 0.2) * 0.03,
    progress: 1, mode: 'grow', origin: { x: W / 2, y: 1180 },
    opacity: 0.9 * treeP, glow: 1.0, star: smoothstep(1.1, 1.7, u),
    ornaments: u > 1.9 ? 1 : 0, ornamentStart: 1.9, ornamentStep: 0.14, images: IMG, showGround: true,
  });

  // title
  const tp = clamp((u - 0.05) / 0.55);
  const e = ease.outExpo(tp);
  ctx.save();
  ctx.globalAlpha = clamp(tp * 2.4);
  ctx.translate(92, 470);
  ctx.scale(1.3 - 0.3 * e, 1.3 - 0.3 * e);
  font(ctx, 92, F.serif, 600);
  ctx.fillStyle = '#f8f2e4';
  ctx.fillText('把祝福，', 0, 0);
  ctx.restore();

  const tp2 = clamp((u - 0.22) / 0.55);
  const e2 = ease.outExpo(tp2);
  ctx.save();
  ctx.globalAlpha = clamp(tp2 * 2.4);
  ctx.translate(92, 590);
  ctx.scale(1.25 - 0.25 * e2, 1.25 - 0.25 * e2);
  font(ctx, 92, F.serif, 600);
  ctx.fillStyle = GOLD;
  ctx.fillText('点亮成一棵树', 0, 0);
  ctx.restore();

  // brand + cta
  const bp = smoothstep(0.55, 0.95, u);
  ctx.save();
  ctx.globalAlpha = bp;
  spaced(ctx, 'STARLIT GIFT · 星光圣诞礼物', 94, 300, 16, hexA(GOLD, 0.7), 4.4, F.mono, 500);
  ctx.fillStyle = hexA(GOLD, 0.26);
  ctx.fillRect(94, 326, 160, 1);
  ctx.restore();

  const cp = smoothstep(1.35, 1.75, u);
  if (cp > 0) {
    ctx.save();
    ctx.globalAlpha = cp;
    roundRect(ctx, 92, 1744, 896, 96, 48);
    const cg = ctx.createLinearGradient(92, 1744, 92, 1840);
    cg.addColorStop(0, '#ffe4a4');
    cg.addColorStop(1, '#f2cf87');
    ctx.fillStyle = cg;
    ctx.fill();
    text(ctx, TL.ending.cta, W / 2, 1804, 32, '#0c0a08', F.sans, 600, 'center');
    spaced(ctx, TL.ending.url, W / 2, 1892, 18, 'rgba(246,234,208,0.5)', 3, F.mono, 500, 'center');
    ctx.restore();
    // sheen sweep
    const shp = clamp((u - 1.7) / 0.9);
    if (shp > 0 && shp < 1) {
      ctx.save();
      roundRect(ctx, 92, 1744, 896, 96, 48);
      ctx.clip();
      const x = lerp(92, 988, shp);
      const sg = ctx.createLinearGradient(x - 120, 0, x + 120, 0);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.5, 'rgba(255,255,255,0.7)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(x - 140, 1744, 280, 96);
      ctx.restore();
    }
  }

  // fade out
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

  const ending = t >= TL.ending.start;
  const inOpening = t < TL.opening.end;

  if (ending) {
    drawEnding(ctx, t);
  } else {
    drawField(ctx, t);
    drawOpening(ctx, t);
  }

  // ── curtain (big card) ───────────────────────────────────────────────────
  let curtain = null; // 0 = covering, -H = hidden
  const round = roundAt(t);
  if (round) {
    const [cs, ce] = round.card;
    if (t >= cs && t < ce) {
      const din = t - cs;
      const dout = ce - t;
      if (din < 0.14) curtain = lerp(-H, 0, ease.outCubic(din / 0.14));
      else if (dout < 0.13) curtain = lerp(0, -H, ease.inCubic(1 - dout / 0.13));
      else curtain = 0;
    }
  }

  // ── phone ────────────────────────────────────────────────────────────────
  let phoneAlpha = 0;
  if (!ending) {
    if (inOpening) {
      phoneAlpha = smoothstep(6.0, 6.3, t);
    } else if (t >= 52 && t < 53) {
      phoneAlpha = 0;
    } else if (curtain !== null) {
      phoneAlpha = curtain === 0 ? 0 : 1;
    } else {
      phoneAlpha = 1;
    }
  }

  if (phoneAlpha > 0.01) {
    if (inOpening) {
      const rise = ease.outCubic(clamp((t - 6.0) / 0.95));
      const y = (1 - rise) * 1500;
      drawPhone(ctx, t, {
        yOffset: y,
        alpha: phoneAlpha,
        screen: (c, tt) => SCREENS.home(c, Math.max(0, t - 5.86), tt),
      });
    } else if (round) {
      const u = t - round.seg[0];
      const visible = t >= round.seg[0];
      if (visible) drawStage(ctx, t, round, u);
      else drawStage(ctx, t, round, 0);
    }
  }

  // ── cards ────────────────────────────────────────────────────────────────
  if (round && curtain !== null && Math.abs(curtain) < H) {
    const idx = TL.rounds.indexOf(round) + 1;
    const u = t - round.card[0];
    ctx.save();
    ctx.translate(0, curtain);
    drawCard(ctx, u, round, idx, TL.rounds.length);
    // curtain bottom edge
    if (curtain < 0) {
      const eg = ctx.createLinearGradient(0, H, 0, H + 120);
      eg.addColorStop(0, 'rgba(0,0,0,0.55)');
      eg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = eg;
      ctx.fillRect(0, H, W, 120);
    }
    ctx.restore();
  }

  if (t >= TL.moreCard.start && t < TL.flashes.start) {
    drawMoreCard(ctx, t - TL.moreCard.start);
  }

  if (t >= TL.flashes.start && t < TL.flashes.end) {
    const span = TL.flashes.end - TL.flashes.start;
    const items = TL.flashes.items;
    const per = span / items.length;
    const i = Math.min(items.length - 1, Math.floor((t - TL.flashes.start) / per));
    drawFlashCard(ctx, (t - TL.flashes.start) - i * per, items[i], i);
    // 8-count ticks
    ctx.save();
    ctx.globalAlpha = 0.5;
    for (let k = 0; k < items.length; k++) {
      ctx.fillStyle = k <= i ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.2)';
      ctx.fillRect(W / 2 - 88 + k * 24, H - 96, 16, 3);
    }
    ctx.restore();
  }

  // ── HUD ──────────────────────────────────────────────────────────────────
  if (!ending) {
    if (inOpening) {
      const a = smoothstep(7.2, 7.7, t);
      if (a > 0) drawHud(ctx, t, { alpha: a, idx: '01', stepLabel: '引导 · 手势', remaining: 0, showCount: false });
    } else if (t >= 52 && t < 53) {
      // nothing
    } else if (t >= TL.flashes.start && t < TL.flashes.end) {
      // nothing
    } else if (round) {
      const idx = String(TL.rounds.indexOf(round) + 1).padStart(2, '0');
      const inCard = t < round.seg[0];
      const remaining = inCard ? 0 : Math.max(0, round.seg[1] - t);
      drawHud(ctx, t, {
        alpha: 1,
        idx,
        stepLabel: round.label || SCREEN_LABEL[round.screen] || '',
        remaining,
        showCount: !inCard,
        dark: inCard && round.layout % 4 === 1,
      });
    }
  }

  // ── global post ──────────────────────────────────────────────────────────
  drawCutFlashes(ctx, t);
  drawVignette(ctx, W, H, 0.4, 0.52, 0.96);
  grainOverlay(ctx, t);
}

const SCREEN_LABEL = {
  guide: '引导 · 手势',
  letter: '贺卡',
  photos: '照片',
  caption: '配文',
  review: '检查',
  pay: '支付',
  link: '领取',
  unbox: '开盒',
  pinch: '摘回忆',
  wish: '许愿',
  keep: '珍藏',
};

function drawCutFlashes(ctx, t) {
  // hard flash on every cut for the "啪" feeling
  const cuts = [];
  if (TL) {
    cuts.push(TL.opening.end);
    for (const r of TL.rounds) {
      cuts.push(r.card[0]);
      cuts.push(r.seg[0]);
    }
    cuts.push(TL.moreCard.start);
    cuts.push(TL.flashes.start);
    cuts.push(TL.ending.start);
  }
  let a = 0;
  for (const c of cuts) {
    const d = t - c;
    if (d >= 0 && d < 0.16) a = Math.max(a, (1 - d / 0.16) * 0.42);
  }
  if (a > 0.002) {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = '#fff3dd';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}
