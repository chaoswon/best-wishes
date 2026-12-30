import {
  W, H, TAU, clamp, lerp, invLerp, smoothstep, ease, mulberry32, hash, hexA,
  FONTS, setFont, spacedText, text, roundRect, line, circle,
  makeGlowSprite, makeStarSprite, drawSprite, drawStar, spriteImage,
} from './util.js';
import { loadAssets, IMG } from './assets.js';
import { createHand, drawHand, handPose, pinchPointInScreen, POSES } from './hand.js';
import { makeTree, makeBranchLines, drawTree, treeOrnamentPos } from './tree.js';
import {
  makeBackground, drawBackground, drawGrain, drawFrame, drawTopHud, drawChapter,
  drawPoetic, drawPrint, drawStack, drawGiftBox, makeMeteors, drawMeteors,
  makeWishParticles, drawWishParticles, drawCutFlash, drawBottomBrand, drawEndCard,
  ensureGrain,
} from './ui.js';

const DURATION = 53.6;
const PX = 860, PY = 522;
const PW = 520, PH = 600;

const BG = makeBackground();
const TREE = makeTree(3600);
const BRANCHES = makeBranchLines();
const HAND = createHand();
const METEORS = makeMeteors();
let WISH = null;

const CUTS = [7.0, 16.0, 23.0, 33.0, 43.0, 49.5];
const FLASH_STRENGTH = [0.6, 0.55, 0.5, 0.55, 0.62, 0.7];

const COLS = {
  gold: '#f5d28e',
  cream: '#f8eed6',
  dim: 'rgba(230,216,184,0.55)',
  green: '#9fd8c4',
};

const album = ['handsLights', 'rain', 'cozy'];
const ALBUM_CAPTIONS = [
  '圣诞灯下，第一次牵你的手',
  '一起躲过雨的那条街',
  '我们的第一个圣诞',
];
const ALBUM_DATES = ['12 / 24', '12 / 24', '12 / 25'];

function camera(ctx, tr, fn) {
  ctx.save();
  const scale = tr.scale ?? 1;
  const dx = tr.dx ?? 0;
  const dy = tr.dy ?? 0;
  const rot = tr.rot ?? 0;
  const sh = tr.shake ?? 0;
  const sx = sh ? Math.sin((tr.t || 0) * 78) * sh : 0;
  const sy = sh ? Math.cos((tr.t || 0) * 63) * sh * 0.7 : 0;
  ctx.translate(W / 2 + dx + sx, H / 2 + dy + sy);
  ctx.scale(scale, scale);
  ctx.rotate(rot);
  ctx.translate(-W / 2, -H / 2);
  fn();
  ctx.restore();
}

function glow(ctx, x, y, r, color, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, hexA(color, a));
  g.addColorStop(0.35, hexA(color, a * 0.3));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

const goldSpr = makeGlowSprite('rgba(255,243,210,1)', 'rgba(255,201,110,0.4)', 64);
const coolSpr = makeGlowSprite('rgba(226,255,247,1)', 'rgba(140,210,196,0.35)', 64);
const starSpr = makeStarSprite('rgba(255,250,235,1)', 160);

function drawTitle(ctx, t) {
  const p1 = clamp((t - 3.55) / 0.8);
  const p2 = clamp((t - 4.0) / 0.85);
  const p3 = clamp((t - 4.55) / 0.85);
  const out = 1 - smoothstep(6.2, 6.95, t);
  if (p1 <= 0 || out <= 0) return;
  ctx.save();
  ctx.globalAlpha = out;
  // A thin rule with a star.
  ctx.fillStyle = hexA('#f0ca7f', 0.55 * ease.outCubic(p1));
  ctx.fillRect(150, 360, 56 * ease.outCubic(p1), 1);
  drawSprite(ctx, goldSpr, 150 + 56 * ease.outCubic(p1), 360, 30, 0.7 * ease.outCubic(p1));
  spacedText(ctx, 'A DIGITAL CHRISTMAS GIFT  /  STARLIT GIFT', 150, 392, 9, 'rgba(231,204,142,0.62)', 2.5, FONTS.mono, 500);

  const e2 = ease.outCubic(p2);
  ctx.save();
  ctx.beginPath();
  ctx.rect(140, 420, 900 * e2, 120);
  ctx.clip();
  setFont(ctx, 102, FONTS.latin, 500);
  ctx.fillStyle = '#f8eed6';
  ctx.textAlign = 'left';
  ctx.letterSpacing = '10px';
  ctx.fillText('STARLIT GIFT', 146, 520);
  ctx.letterSpacing = '0px';
  ctx.restore();
  if (e2 > 0.02 && e2 < 0.98) drawSprite(ctx, starSpr, 146 + 900 * e2, 480, 50, 0.6);

  const e3 = ease.outCubic(p3);
  ctx.save();
  ctx.beginPath();
  ctx.rect(140, 548, 900 * e3, 100);
  ctx.clip();
  setFont(ctx, 54, FONTS.serif, 500);
  ctx.fillStyle = '#f3e7cc';
  ctx.letterSpacing = '3px';
  ctx.fillText('把祝福，点亮成一棵树', 150, 615);
  ctx.letterSpacing = '0px';
  ctx.restore();

  const p4 = clamp((t - 5.15) / 0.9);
  ctx.save();
  ctx.globalAlpha = out * p4;
  spacedText(ctx, 'OPEN PALM  ·  FIST  ·  PINCH  ·  WAVE', 152, 668, 9.5, 'rgba(206,222,210,0.55)', 2.1, FONTS.mono, 400);
  ctx.restore();
  ctx.restore();
}

function drawIntroHand(ctx, t) {
  const p = smoothstep(0.55, 2.4, t);
  const e = ease.outCubic(p);
  const push = smoothstep(5.4, 6.9, t);
  const x = lerp(1420, 1400, e) - push * 80;
  const y = lerp(1000, 680, e) + push * 24;
  const scale = lerp(0.86, 1.02, e) + push * 0.2;
  const rot = lerp(-0.18, -0.06, e) + Math.sin(t * 0.5) * 0.012;
  drawHand(ctx, HAND, {
    x, y, scale, rot, pose: 'open', t, alpha: e * (1 - smoothstep(6.5, 7.0, t)),
    label: push > 0.05 ? 'PUSH / BLOOM' : 'OPEN_PALM', conf: 0.97,
    glow: 0.80 + push * 0.5, pinchGlow: 0, labelDX: -190, labelDY: 120,
  });
}

function drawIgnition(ctx, t) {
  const p = clamp((t - 0.15) / 1.5);
  if (p <= 0) return;
  const x = 1290, y = 500;
  const pulse = 0.85 + 0.15 * Math.sin(t * 4.2);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  drawStar(ctx, starSpr, x, y, (60 + 90 * ease.outCubic(p)) * pulse, t * 0.2, 0.9 * p);
  drawSprite(ctx, goldSpr, x, y, 50 + 40 * pulse, 0.9 * p);
  ctx.strokeStyle = hexA('#ffd98d', 0.4 * p * (1 - p));
  ctx.lineWidth = 1;
  circle(ctx, x, y, 30 + 170 * ease.outCubic(p));
  ctx.stroke();
  ctx.restore();
  // A spray of motes.
  if (t > 1.0) {
    for (let i = 0; i < 44; i++) {
      const a = hash(i * 8.1) * TAU + t * 0.18;
      const r = 20 + 220 * ease.outCubic(clamp((t - 1.0) / 2.0)) * (0.3 + hash(i * 2.2) * 0.7);
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r * 0.72;
      drawSprite(ctx, i % 3 ? goldSpr : coolSpr, px, py, 5 + hash(i) * 10, 0.28 * (1 - clamp((t - 1) / 2.8)));
    }
  }
}

function drawScene0(ctx, t) {
  camera(ctx, { scale: 1 + 0.018 * smoothstep(0, 7, t), t }, () => {
    drawIgnition(ctx, t);
    drawIntroHand(ctx, t);
    drawTitle(ctx, t);
  });
}

function drawStream(ctx, t, from, to, count, alpha, seed) {
  for (let i = 0; i < count; i++) {
    const u = (i / count + t * 0.07 + hash(i + seed) * 0.15) % 1;
    const arc = Math.sin(u * Math.PI) * 70;
    const x = lerp(from.x, to.x, u) + Math.sin(u * 6 + t * 0.8 + i) * 30 * (1 - u);
    const y = lerp(from.y, to.y, u) + Math.cos(u * 5 + t * 0.7 + i * 1.3) * 20 * (1 - u) - arc;
    const a = Math.sin(u * Math.PI) * alpha;
    drawSprite(ctx, i % 4 ? goldSpr : coolSpr, x, y, 6 + hash(i * 3.1 + seed) * 11, a);
  }
}

function drawBeam(ctx, t, from, to, alpha) {
  if (alpha <= 0.001) return;
  const cx = (from.x + to.x) * 0.5 - 30;
  const cy = Math.min(from.y, to.y) - 120;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(246,205,130,${0.1 * alpha})`;
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.quadraticCurveTo(cx, cy, to.x, to.y);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,240,205,${0.22 * alpha})`;
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let i = 0; i < 26; i++) {
    const u = (i / 26 + t * 0.12) % 1;
    const a = 1 - u;
    const x = (1 - u) * (1 - u) * from.x + 2 * (1 - u) * u * cx + u * u * to.x;
    const y = (1 - u) * (1 - u) * from.y + 2 * (1 - u) * u * cy + u * u * to.y;
    drawSprite(ctx, goldSpr, x, y, 8 + 14 * a, 0.3 * alpha * a);
  }
  ctx.restore();
}

function drawScene1(ctx, t) {
  const lt = t - 7.0;
  const push = 1 + 0.035 * ease.inOutSine(clamp(lt / 9));
  camera(ctx, { scale: push, dx: -8 * smoothstep(7, 16, t), t }, () => {
    const yaw = 0.34 + Math.sin(t * 0.24) * 0.06;
    drawTree(ctx, TREE, BRANCHES, {
      t, cx: 1120, baseY: 950, height: 780, yaw,
      progress: clamp(lt / 2.9), mode: 'grow',
      origin: { x: 390, y: 710 }, opacity: 1, glow: 1.1,
      ornaments: 1, ornamentStart: 9.15, ornamentStep: 0.48,
      star: smoothstep(7.4, 9.8, t), images: IMG,
    });
    // A stream of light from the palm into the tree base.
    const flowA = (1 - smoothstep(10.4, 13.6, t)) * smoothstep(7.1, 7.8, t);
    const palm = { x: 650, y: 672 };
    const root = { x: 1080, y: 908 };
    drawBeam(ctx, t, palm, root, flowA);
    drawStream(ctx, t, palm, root, 92, 0.55 * flowA, 4.1);
    drawHand(ctx, HAND, {
      x: 650, y: 700, scale: 0.95, rot: -0.04, pose: 'open', t,
      alpha: smoothstep(7.05, 7.7, t) * (1 - smoothstep(15.2, 15.9, t)),
      label: 'OPEN_PALM', conf: 0.98, glow: 1.15, pinchGlow: 0,
      labelDX: 170, labelDY: -255,
    });
    // Warm star flare as the tree completes.
    const flare = smoothstep(14.55, 15.1, t) * (1 - smoothstep(15.45, 16.0, t));
    if (flare > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, 1120, 138, 430, '#ffe1a3', 0.16 * flare);
      drawStar(ctx, starSpr, 1120, 138, 330 * flare, t * 0.3, 0.7 * flare);
      ctx.restore();
    }
  });

  drawChapter(ctx, t, lt, {
    num: '01', cn: '张掌', en: 'OPEN PALM', subtitle: 'BLOOM',
    x: 108, y: 296, alpha: smoothstep(7.15, 7.8, t) * (1 - smoothstep(15.25, 15.85, t)),
  });
  drawPoetic(ctx, t, lt, [
    { text: '张开手掌', size: 46 },
    { text: '让星光，长成树的模样', size: 30, color: 'rgba(241,229,203,0.82)', gap: 54 },
  ], {
    x: 112, y: 808, eyebrow: '01 / BLOOM THE LIGHT', width: 760,
    alpha: smoothstep(7.55, 8.2, t) * (1 - smoothstep(15.1, 15.7, t)),
  });
}

function drawOrb(ctx, x, y, t, r, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
  g.addColorStop(0, hexA('#fff2cd', 0.95 * alpha));
  g.addColorStop(0.18, hexA('#ffd88c', 0.55 * alpha));
  g.addColorStop(0.5, hexA('#d99b45', 0.13 * alpha));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
  drawSprite(ctx, goldSpr, x, y, r * 3.4, alpha);
  for (let k = 0; k < 3; k++) {
    const rr = r * (1.35 + k * 0.42) + 5 * Math.sin(t * 3 + k * 1.4);
    ctx.strokeStyle = hexA('#f6d28b', (0.22 - k * 0.05) * alpha);
    ctx.lineWidth = 1;
    circle(ctx, x, y, rr);
    ctx.stroke();
  }
  for (let i = 0; i < 42; i++) {
    const a = hash(i * 4.1) * TAU + t * (0.35 + hash(i) * 0.4);
    const rr = r * (0.7 + hash(i * 2.3) * 1.7);
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr * 0.72;
    drawSprite(ctx, i % 4 ? goldSpr : coolSpr, px, py, 7 + hash(i * 6.1) * 12, 0.55 * alpha);
  }
  ctx.restore();
}

function drawScene2(ctx, t) {
  const lt = t - 16.0;
  const shake = 5 * Math.exp(-Math.pow((t - 19.0) / 0.18, 2));
  camera(ctx, { scale: 1.03 + 0.04 * smoothstep(16, 22.5, t), t, shake }, () => {
    const yaw = 0.34 + Math.sin(t * 0.3) * 0.03;
    const collapse = clamp((lt - 0.5) / 2.6);
    const orbA = smoothstep(18.0, 18.8, t);
    const fistAmt = smoothstep(16.2, 17.9, t);
    drawTree(ctx, TREE, BRANCHES, {
      t, cx: 1120, baseY: 950, height: 780, yaw,
      progress: collapse, mode: 'collapse',
      target: { x: 650, y: 590 }, opacity: 1 - smoothstep(18.8, 19.45, t),
      glow: 0.9, star: 1 - smoothstep(17.2, 18.4, t), images: IMG,
    });
    drawOrb(ctx, 650, 590, t, 68 + 8 * Math.sin(t * 2.8), orbA * (1 - smoothstep(20.9, 21.7, t)));
    // The orb becomes a single held star.
    const starA = smoothstep(20.8, 21.6, t) * (1 - smoothstep(22.6, 22.95, t));
    if (starA > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawStar(ctx, starSpr, 650, 590, 180 * starA, t * 0.5, 0.9 * starA);
      glow(ctx, 650, 590, 250, '#ffdfa0', 0.1 * starA);
      ctx.strokeStyle = hexA('#ffe4a8', 0.38 * starA);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(650, 604);
      ctx.lineTo(650, 640);
      ctx.stroke();
      for (let i = 0; i < 34; i++) {
        const a = hash(i * 5.3) * TAU + t * 0.5;
        const rr = 40 + 160 * hash(i * 2.2);
        drawSprite(ctx, goldSpr, 650 + Math.cos(a) * rr, 590 + Math.sin(a) * rr * 0.7, 6 + hash(i) * 9, 0.4 * starA);
      }
      ctx.restore();
    }
    drawHand(ctx, HAND, {
      x: 650, y: 700, scale: 0.94, rot: -0.05, pose: 'open', mix: 'fist',
      mixP: fistAmt, fistAmt, t,
      alpha: smoothstep(16.0, 16.4, t) * (1 - smoothstep(22.4, 22.9, t)),
      label: t < 17.4 ? 'CLOSING' : 'FIST', conf: 0.99, glow: 1.1,
      fistGlow: smoothstep(17.2, 18.2, t) * (1 - smoothstep(20.8, 21.6, t)),
      labelDX: 170, labelDY: -255,
    });
  });

  drawChapter(ctx, t, lt, {
    num: '02', cn: '握拳', en: 'FIST', subtitle: 'GATHER',
    x: 108, y: 296, alpha: smoothstep(16.1, 16.7, t) * (1 - smoothstep(22.4, 22.9, t)),
  });
  drawPoetic(ctx, t, lt, [
    { text: '握紧拳头', size: 46 },
    { text: '把散落的温柔，收进掌心', size: 30, color: 'rgba(241,229,203,0.82)', gap: 54 },
  ], {
    x: 112, y: 818, eyebrow: '02 / GATHER THE LIGHT', width: 760,
    alpha: smoothstep(16.5, 17.2, t) * (1 - smoothstep(22.3, 22.9, t)),
  });
}

function drawAlbumStrip(ctx, t, count, alpha, active = -1) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  spacedText(ctx, '回忆相册', 700, 905, 10, 'rgba(224,208,173,0.55)', 2.4, FONTS.mono, 400);
  spacedText(ctx, `${count} / 3`, 1000, 905, 9, 'rgba(224,208,173,0.45)', 1.6, FONTS.mono, 400, 'right');
  for (let i = 0; i < 3; i++) {
    const x = 700 + i * 100, y = 925;
    const filled = i < count;
    ctx.strokeStyle = hexA('#e5c583', filled ? 0.55 : 0.2);
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, 72, 88);
    if (filled) {
      spriteImage(ctx, IMG[album[i]], x + 4, y + 4, 64, 80, 1);
      ctx.strokeStyle = hexA(i === active ? '#ffe4a0' : '#e5c583', 0.5);
      ctx.strokeRect(x + 2, y + 2, 68, 84);
    } else {
      ctx.fillStyle = 'rgba(255,235,190,0.06)';
      ctx.fillRect(x + 4, y + 4, 64, 80);
      setFont(ctx, 12, FONTS.mono, 300);
      ctx.fillStyle = 'rgba(230,206,162,0.3)';
      ctx.textAlign = 'center';
      ctx.fillText('✦', x + 36, y + 49);
    }
  }
  ctx.restore();
}

function drawPhotoShot(ctx, t, t0, index, alpha = 1) {
  const u = t - t0;
  if (u < -0.35 || u > 2.55) return;
  const startX = 1260, startY = 430;
  const aim = index === 0 ? { x: PX, y: PY } : index === 1 ? { x: PX + 30, y: PY - 6 } : { x: PX - 10, y: PY + 2 };
  const expand = clamp(u / 0.7);
  const e = ease.outCubic(expand);
  const out = clamp((u - 1.82) / 0.5);
  const outE = ease.inCubic(out);
  const slotX = 736 + index * 100, slotY = 969;
  const x = lerp(lerp(startX, aim.x, e), slotX, outE);
  const y = lerp(lerp(startY, aim.y, e), slotY, outE);
  const sc = lerp(0.18, 1, e) * lerp(1, 0.13, outE);
  const a = clamp((u + 0.35) / 0.3) * (1 - out) * alpha;
  // Slow drift while held.
  const drift = Math.sin(t * 0.7 + index) * 2.2 * (1 - out);
  drawPrint(ctx, IMG[album[index]], x, y + drift, PW, PH, (index - 1) * 0.02 - 0.012, {
    alpha: a, caption: ALBUM_CAPTIONS[index], date: ALBUM_DATES[index],
    scale: sc, glow: 0.9 * (1 - out),
  });
  // Pinch spark and expansion motes.
  if (u > -0.3 && u < 1.1) {
    const sp = clamp((u + 0.3) / 0.5) * (1 - smoothstep(0.7, 1.2, u));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawStar(ctx, starSpr, 1260, 430, 100 * sp, t * 0.5, 0.8 * sp);
    for (let i = 0; i < 24; i++) {
      const ang = hash(i * 7.3 + index) * TAU + t * 0.5;
      const rad = 40 + 240 * ease.outCubic(clamp(u / 0.8)) * hash(i * 3.1);
      drawSprite(ctx, goldSpr, aim.x + Math.cos(ang) * rad, aim.y + Math.sin(ang) * rad * 0.7, 5 + hash(i) * 9, 0.3 * sp);
    }
    ctx.restore();
  }
}

function drawSkyMemories(ctx, t, alpha) {
  if (alpha <= 0.01) return;
  const items = [
    { key: 'heart', x: 1440, y: 300, rot: 0.1, s: 0.34, t0: 35.4 },
    { key: 'rain', x: 1600, y: 470, rot: -0.08, s: 0.3, t0: 36.1 },
    { key: 'cozy', x: 1370, y: 620, rot: 0.06, s: 0.33, t0: 36.8 },
  ];
  for (const it of items) {
    const p = clamp((t - it.t0) / 1.0);
    if (p <= 0) continue;
    const e = ease.outCubic(p);
    const y = it.y + Math.sin(t * 0.6 + it.x) * 8;
    ctx.save();
    ctx.globalAlpha = alpha * e * 0.7;
    drawPrint(ctx, IMG[it.key], it.x, y, 150, 180, it.rot, {
      alpha: 1, caption: '', tape: false, scale: it.s, glow: 0.5,
      paper: '#f3e6c8',
    });
    ctx.restore();
    // A tiny thread up into the stars.
    ctx.save();
    ctx.globalAlpha = alpha * e * 0.4;
    ctx.strokeStyle = hexA('#f4d18a', 0.3);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(it.x, y - 90);
    ctx.quadraticCurveTo(it.x + 20, y - 140, it.x + 60, y - 190);
    ctx.stroke();
    ctx.restore();
  }
}

function drawWishText(ctx, t, alpha) {
  if (!WISH || alpha <= 0.01) return;
  const x = 1100, y = 430;
  const p = clamp((t - 39.3) / 3.4);
  ctx.save();
  ctx.globalAlpha = alpha;
  drawWishParticles(ctx, WISH, t, 39.3, 3.4, x, y, { alpha: 0.95, scale: 1.02 });
  // Flare behind the completed wish.
  const done = smoothstep(42.4, 43.4, t);
  if (done > 0.01) {
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y, 440, '#ffdda0', 0.07 * done);
  }
  ctx.restore();

  const pm = clamp((t - 41.6) / 0.9);
  if (pm > 0) {
    ctx.save();
    ctx.globalAlpha = alpha * ease.outCubic(pm);
    spacedText(ctx, '给小丽', x, 318, 16, 'rgba(240,212,151,0.85)', 6, FONTS.serif, 500, 'center');
    ctx.fillStyle = 'rgba(240,212,151,0.5)';
    ctx.fillRect(x - 30, 334, 60, 1);
    setFont(ctx, 17, FONTS.serif, 400);
    ctx.fillStyle = 'rgba(241,229,204,0.7)';
    ctx.textAlign = 'right';
    ctx.fillText('—— 啊峰', x + 420, 560);
    ctx.restore();
  }
}

function drawScene3(ctx, t) {
  const lt = t - 23.0;
  const camScale = 1 + 0.02 * smoothstep(23, 33, t);
  camera(ctx, { scale: camScale, t }, () => {
    drawTree(ctx, TREE, BRANCHES, {
      t, cx: 1320, baseY: 970, height: 600, yaw: 0.55 + Math.sin(t * 0.2) * 0.03,
      progress: 1, mode: 'idle', opacity: 0.22, glow: 0.55,
      ornaments: 0, star: 0.55, images: IMG, showGround: false,
    });
    // The mini card waiting to be plucked.
    const miniP = 1 - smoothstep(23.08, 23.35, t);
    if (miniP > 0.01) {
      ctx.save();
      ctx.globalAlpha = 0.9 * miniP;
      drawPrint(ctx, IMG[album[0]], 1260, 430, 130, 160, -0.05, {
        alpha: 1, caption: '', tape: false, scale: 0.55, glow: 0.8,
      });
      ctx.restore();
    }
    // Timeline of shots.
    drawPhotoShot(ctx, t, 23.4, 0);
    drawPhotoShot(ctx, t, 26.2, 1);
    drawPhotoShot(ctx, t, 29.0, 2);
    // Completed thumbnails.
    const completed = t >= 23.9 ? (t >= 26.7 ? (t >= 29.5 ? 3 : 2) : 1) : 0;
    drawAlbumStrip(ctx, t, completed, smoothstep(23.6, 24.4, t) * (1 - smoothstep(32.4, 33.0, t)), completed - 1);
    const pinch = Math.max(
      smoothstep(23.2, 23.42, t) * (1 - smoothstep(24.75, 25.0, t)),
      smoothstep(26.0, 26.22, t) * (1 - smoothstep(27.55, 27.8, t)),
      smoothstep(28.8, 29.02, t) * (1 - smoothstep(30.35, 30.6, t)),
    );
    drawHand(ctx, HAND, {
      x: 1480, y: 560, scale: 1.0, rot: -0.02,
      pose: 'open', mix: 'pinch', mixP: pinch,
      t,
      alpha: smoothstep(23.05, 23.5, t) * (1 - smoothstep(32.2, 32.8, t)),
      label: pinch > 0.5 ? 'PINCH' : 'RELEASE',
      conf: 0.98, glow: 1.0, pinchGlow: pinch,
      labelDX: 160, labelDY: 220,
    });
    // Particles rising after the last shot.
    const rise = smoothstep(31.9, 33.0, t);
    if (rise > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 50; i++) {
        const x = 700 + hash(i * 3.1) * 700 + Math.sin(t + i) * 20;
        const y = 980 - rise * (260 + hash(i * 2.7) * 460);
        drawSprite(ctx, i % 3 ? goldSpr : coolSpr, x, y, 6 + hash(i) * 12, 0.4 * rise);
      }
      ctx.restore();
    }
  });

  drawChapter(ctx, t, lt, {
    num: '03', cn: '捏合', en: 'PINCH', subtitle: 'PLUCK',
    x: 108, y: 296, alpha: smoothstep(23.1, 23.7, t) * (1 - smoothstep(32.3, 32.9, t)),
  });
  drawPoetic(ctx, t, lt, [
    { text: '轻轻一捏', size: 46 },
    { text: '摘下一段回忆，收进礼盒', size: 30, color: 'rgba(241,229,203,0.82)', gap: 54 },
  ], {
    x: 112, y: 848, eyebrow: '03 / PLUCK A MEMORY', width: 700,
    alpha: smoothstep(23.5, 24.2, t) * (1 - smoothstep(32.2, 32.8, t)),
  });
}

function drawScene4(ctx, t) {
  const lt = t - 33.0;
  const tilt = smoothstep(33.0, 35.2, t);
  camera(ctx, { scale: 1 + 0.03 * smoothstep(33, 43, t), dy: -12 * tilt, t }, () => {
    // Tree far below, mostly a glow.
    drawTree(ctx, TREE, BRANCHES, {
      t, cx: 980, baseY: 1110, height: 560, yaw: 0.3 + Math.sin(t * 0.18) * 0.04,
      progress: 1, mode: 'idle', opacity: 0.32, glow: 0.68,
      ornaments: 0, star: 0.62, images: IMG, showGround: false,
    });
    drawMeteors(ctx, METEORS, t, 1, IMG);
    drawSkyMemories(ctx, t, smoothstep(35.0, 36.0, t) * (1 - smoothstep(42.4, 43.0, t)));
    drawWishText(ctx, t, 1);
    // The hand sweeps, then leaves the sky to the wish.
    const wave = Math.sin((t - 33.2) * 2.4) * 0.1;
    drawHand(ctx, HAND, {
      x: 300, y: 670, scale: 0.95, rot: -0.12 + wave,
      pose: 'wave', t,
      alpha: smoothstep(33.05, 33.55, t) * (1 - smoothstep(38.8, 39.6, t)),
      label: 'WAVE', conf: 0.97, glow: 1.1, labelDX: 300, labelDY: 110,
    });
    // A few trailing sparks from the waving hand.
    if (t < 39.4) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 28; i++) {
        const a = hash(i * 5.7) * TAU + t * 0.9;
        const rad = 80 + hash(i * 2.1) * 260;
        drawSprite(ctx, goldSpr, 390 + Math.cos(a) * rad, 500 + Math.sin(a) * rad * 0.7, 5 + hash(i) * 9, 0.28);
      }
      ctx.restore();
    }
  });

  drawChapter(ctx, t, lt, {
    num: '04', cn: '挥手', en: 'WAVE', subtitle: 'MAKE A WISH',
    x: 108, y: 296, alpha: smoothstep(33.1, 33.7, t) * (1 - smoothstep(42.3, 42.9, t)),
  });
  drawPoetic(ctx, t, lt, [
    { text: '向星空挥一挥手', size: 44 },
    { text: '愿望，就会落下', size: 30, color: 'rgba(241,229,203,0.82)', gap: 52 },
  ], {
    x: 112, y: 872, eyebrow: '04 / MAKE A WISH', width: 700,
    alpha: smoothstep(33.6, 34.3, t) * (1 - smoothstep(42.0, 42.7, t)),
  });
}

function drawScene5(ctx, t) {
  const lt = t - 43.0;
  const shake = 7 * Math.exp(-Math.pow((t - 44.0) / 0.25, 2));
  const zoom = 1 + 0.035 * smoothstep(43.0, 46.2, t);
  camera(ctx, { scale: zoom, t, shake }, () => {
    // The wish and the tree remain until the fist closes.
    const keepFade = 1 - smoothstep(46.1, 47.0, t);
    drawTree(ctx, TREE, BRANCHES, {
      t, cx: 980, baseY: 1110, height: 560, yaw: 0.3,
      progress: clamp((t - 46.2) / 1.3), mode: t < 46.2 ? 'idle' : 'collapse',
      target: { x: 1040, y: 600 }, opacity: 0.35 * keepFade + 0.0,
      glow: 0.68, ornaments: 0, star: 0.62 * keepFade, images: IMG, showGround: false,
    });
    if (keepFade > 0.01) {
      drawWishText(ctx, t, keepFade);
      drawMeteors(ctx, METEORS, t, keepFade, IMG);
    }
    // The gift box forms out of the gathered light.
    const form = smoothstep(46.5, 47.35, t);
    if (form > 0.01) {
      const ribbon = smoothstep(47.25, 48.25, t);
      const open = 0;
      ctx.save();
      ctx.globalAlpha = form;
      // Inward particles.
      if (t < 48.2) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const gA = 1 - smoothstep(47.7, 48.3, t);
        for (let i = 0; i < 60; i++) {
          const u = (hash(i * 3.9) + (t - 46.3) * 0.55) % 1;
          const ang = hash(i * 7.1) * TAU;
          const rad = (1 - u) * (360 + hash(i) * 380);
          drawSprite(ctx, i % 4 ? goldSpr : coolSpr, 1040 + Math.cos(ang) * rad, 600 + Math.sin(ang) * rad * 0.7, 6 + hash(i) * 10, 0.35 * gA);
        }
        ctx.restore();
      }
      drawGiftBox(ctx, 1040, 600, 330 * (0.55 + 0.45 * ease.outBack(form)), -0.03, {
        t, alpha: 1, ribbon: ribbon, open,
        glow: 1.05, tag: t > 48.2, label: '给小丽',
      });
      ctx.restore();
    }
    // The hand: fist closes, then releases the box.
    const fistAmt = t < 46.0 ? smoothstep(43.6, 45.2, t) : 1 - smoothstep(48.0, 48.8, t);
    drawHand(ctx, HAND, {
      x: 820, y: 660, scale: 0.95, rot: -0.04,
      pose: t < 46.0 ? 'open' : 'fist', mix: t < 46.0 ? 'fist' : 'open',
      mixP: t < 46.0 ? smoothstep(43.6, 45.2, t) : smoothstep(48.0, 48.8, t), fistAmt, t,
      alpha: smoothstep(43.0, 43.5, t) * (1 - smoothstep(48.8, 49.4, t)),
      label: t < 46.0 ? 'CLOSING' : (t < 48.0 ? 'FIST' : 'RELEASE'),
      conf: 0.99, glow: 0.95,
      fistGlow: smoothstep(44.4, 45.4, t) * (1 - smoothstep(46.2, 47.2, t)),
      labelDX: -190, labelDY: 230,
    });
  });

  drawChapter(ctx, t, lt, {
    num: '05', cn: '收下', en: 'KEEP', subtitle: 'A GIFT OF LIGHT',
    x: 108, y: 296, alpha: smoothstep(46.0, 46.6, t) * (1 - smoothstep(48.9, 49.4, t)),
  });
  drawPoetic(ctx, t, lt, [
    { text: '把一整棵树的心意', size: 44 },
    { text: '装进一个礼盒', size: 30, color: 'rgba(241,229,203,0.82)', gap: 52 },
  ], {
    x: 112, y: 872, eyebrow: '05 / KEEP THE WISH', width: 700,
    alpha: smoothstep(46.5, 47.2, t) * (1 - smoothstep(48.8, 49.3, t)),
  });
}

function drawScene6(ctx, t) {
  const lt = t - 49.5;
  drawEndCard(ctx, t, lt, { images: IMG, alpha: smoothstep(49.5, 49.85, t) });
  // A final small star field over the card.
  for (let i = 0; i < 26; i++) {
    const x = hash(i * 2.7) * W;
    const y = hash(i * 9.1) * H;
    const a = 0.15 + 0.25 * Math.sin(t * 1.4 + i);
    drawSprite(ctx, i % 3 ? goldSpr : coolSpr, x, y, 5 + hash(i) * 8, a * smoothstep(49.6, 50.4, t));
  }
  drawFrame(ctx, t, 0.6);
}

function drawSceneAt(ctx, t) {
  if (t < 7.0) {
    drawBackground(ctx, BG, t, { warm: 0.85, cool: 0.85, snow: 0.55, stars: 0.85, dust: 1.0 });
    drawScene0(ctx, t);
  } else if (t < 16.0) {
    drawBackground(ctx, BG, t, { warm: 1.1, cool: 0.75, snow: 0.95, stars: 0.8, dust: 0.8, tint: 0.3 });
    drawScene1(ctx, t);
  } else if (t < 23.0) {
    drawBackground(ctx, BG, t, { warm: 0.8, cool: 0.95, snow: 0.6, stars: 0.7, dust: 0.9 });
    drawScene2(ctx, t);
  } else if (t < 33.0) {
    drawBackground(ctx, BG, t, { warm: 0.85, cool: 0.8, snow: 0.45, stars: 0.75, dust: 0.9, tint: 0.35 });
    drawScene3(ctx, t);
  } else if (t < 43.0) {
    drawBackground(ctx, BG, t, { warm: 0.95, cool: 1.05, snow: 1.2, stars: 1.2, dust: 1.1 });
    drawScene4(ctx, t);
  } else if (t < 49.5) {
    drawBackground(ctx, BG, t, { warm: 1.1, cool: 0.75, snow: 0.6, stars: 0.9, dust: 0.9, tint: 0.4 });
    drawScene5(ctx, t);
  } else {
    drawBackground(ctx, BG, t, { warm: 0.6, cool: 0.5, snow: 0.2, stars: 0.4, dust: 0.3 });
    drawScene6(ctx, t);
  }
}

window.DURATION = DURATION;
window.__ready = false;
window.__bootError = null;

async function boot() {
  try {
    await loadAssets();
    await document.fonts.ready;
    WISH = makeWishParticles('愿你被温柔拥抱', { size: 108, step: 4, max: 4200, letterSpacing: 6 });
    ensureGrain();
    // Warm up the font cache for the display faces.
    const c = document.createElement('canvas');
    c.width = c.height = 8;
    const g = c.getContext('2d');
    for (const f of ['600 64px "Songti SC"', '500 64px "Cormorant Garamond"', '500 12px "Inter"']) {
      g.font = f;
      g.fillText('星', 1, 7);
    }
    window.__ready = true;
  } catch (e) {
    console.error(e);
    window.__bootError = String(e && e.message || e);
  }
}

window.renderFrame = (t) => {
  const ctx = window.__ctx;
  const tt = clamp(t, 0, DURATION);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  drawSceneAt(ctx, tt);

  // Flash at hard cuts.
  for (let i = 0; i < CUTS.length; i++) {
    drawCutFlash(ctx, tt, CUTS[i], { strength: FLASH_STRENGTH[i], dur: i === CUTS.length - 1 ? 0.8 : 0.5 });
  }
  // A small ignition flash.
  drawCutFlash(ctx, tt, 0.25, { strength: 0.18, dur: 0.7, color: '255,215,150' });

  // Film finish.
  drawGrain(ctx, tt, 0.032);
  const vg = ctx.createRadialGradient(W * 0.5, H * 0.47, H * 0.34, W * 0.5, H * 0.5, H * 1.0);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // HUD.
  const hudA = smoothstep(0.9, 2.0, tt) * (1 - smoothstep(49.25, 49.9, tt));
  drawTopHud(ctx, tt, hudA, 'film');
  drawFrame(ctx, tt, hudA);

  // Fade in / out.
  const fadeIn = 1 - smoothstep(0, 0.45, tt);
  const fadeOut = smoothstep(53.2, 53.58, tt);
  if (fadeIn > 0.001) {
    ctx.fillStyle = `rgba(2,7,6,${fadeIn})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (fadeOut > 0.001) {
    ctx.fillStyle = `rgba(2,7,6,${fadeOut})`;
    ctx.fillRect(0, 0, W, H);
  }
};

window.__init = () => {
  const canvas = document.getElementById('film');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { alpha: false });
  window.__ctx = ctx;
  boot();
};

// Let the page start as soon as the module is parsed.
const canvas = document.getElementById('film');
if (canvas) {
  canvas.width = W;
  canvas.height = H;
  window.__ctx = canvas.getContext('2d', { alpha: false });
  boot();
}
