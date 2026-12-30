import {
  W, H, TAU, clamp, lerp, invLerp, smoothstep, ease, mulberry32, hash, hexA,
  FONTS, setFont, spacedText, roundRect, circle, line,
  makeGlowSprite, makeStarSprite, drawSprite, drawStar, spriteImage,
} from './util.js';
import { loadAssets, IMG } from './assets.js';
import { createHand, drawHand, handPose, pinchPointInScreen } from './hand.js';
import { makeTree, makeBranchLines, drawTree, treeOrnamentPos } from './tree.js';
import {
  makeBackground, drawGrain, drawCutFlash, drawGiftBox, drawPrint, makeMeteors, drawMeteors,
  makeWishParticles, drawWishParticles,
} from './ui.js';

const DURATION = 60;
const BEAT = 0.5;
const CUTS = [6, 12, 19, 26, 30.5, 34, 38, 46, 54];
const FLASH = [0.55, 0.45, 0.42, 0.5, 0.32, 0.32, 0.65, 0.5, 0.62];

const BG = makeBackground();
const TREE = makeTree(2400);
const TREE_GHOST = makeTree(450);
const BRANCHES = makeBranchLines();
const HAND = createHand();
const MET = makeMeteors().map(m => ({ ...m, start: 49.0 + (m.start - 33.4) * 0.38 }));
let WISH = null;

const C = {
  ink: '#071c18',
  deep: '#041310',
  panel: '#0b2b24',
  panel2: '#0f382e',
  cream: '#f6ead0',
  cream2: '#fbf4e2',
  text: '#f5ecd6',
  muted: '#9fc7b5',
  gold: '#f2cf87',
  gold2: '#ffe4a4',
  goldDim: 'rgba(242,207,135,0.42)',
  line: 'rgba(242,207,135,0.24)',
  red: '#d76a4a',
};

const goldSpr = makeGlowSprite('rgba(255,243,210,1)', 'rgba(255,201,110,0.4)', 64);
const coolSpr = makeGlowSprite('rgba(226,255,247,1)', 'rgba(140,210,196,0.35)', 64);
const starSpr = makeStarSprite('rgba(255,250,235,1)', 160);

const album = ['heart', 'rain', 'cozy', 'cafe', 'festive', 'handsLights'];
const caps = ['我们的点点滴滴', '一起躲过雨的屋檐', '你的第一个圣诞', '窗外的雪', '人海里的我们', '灯下的手'];
const dates = ['12 / 24', '12 / 24', '12 / 25', '12 / 25', '12 / 24', '12 / 24'];

const STEPS = ['引导', '贺卡', '照片', '检查', '支付', '领取', '开盒', '许愿'];

function cam(ctx, t, tr, fn) {
  const s = tr.scale ?? 1;
  const dx = tr.dx ?? 0;
  const dy = tr.dy ?? 0;
  const rot = tr.rot ?? 0;
  const sh = tr.shake ?? 0;
  const sx = sh ? Math.sin(t * 71) * sh : 0;
  const sy = sh ? Math.cos(t * 57) * sh * 0.7 : 0;
  ctx.save();
  ctx.translate(W / 2 + dx + sx, H / 2 + dy + sy);
  ctx.scale(s, s);
  ctx.rotate(rot);
  ctx.translate(-W / 2, -H / 2);
  fn();
  ctx.restore();
}

function beatPulse(t) {
  const p = (t / BEAT) % 1;
  return Math.exp(-p * 7);
}

function sectionPunch(t) {
  let p = 0;
  for (const c of CUTS) if (t >= c && t < c + 0.28) p = Math.max(p, 1 - (t - c) / 0.28);
  return p;
}

function glow(ctx, x, y, r, color, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, hexA(color, a));
  g.addColorStop(0.4, hexA(color, a * 0.28));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function txt(ctx, s, x, y, size, color, family = FONTS.serif, weight = 500, align = 'left') {
  setFont(ctx, size, family, weight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function typed(str, t, start, dur) {
  const p = clamp((t - start) / dur);
  return str.slice(0, Math.floor(p * str.length));
}

function cursor(ctx, x, y, size, t, color = C.gold) {
  if (Math.sin(t * 10) > 0) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y - size * 0.8, 2, size);
  }
}

function drawH5BG(ctx, t, opts = {}) {
  const { warm = 1, grid = 1, star = 1, snow = 0.7, opacity = 1 } = opts;
  ctx.save();
  ctx.globalAlpha = opacity;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#041512');
  g.addColorStop(0.4, '#061e19');
  g.addColorStop(1, '#020b09');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const b1 = ctx.createRadialGradient(W * 0.68, H * 0.44, 0, W * 0.68, H * 0.44, W * 0.6);
  b1.addColorStop(0, hexA('#d8a552', 0.1 * warm));
  b1.addColorStop(0.45, hexA('#57542f', 0.04 * warm));
  b1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = b1;
  ctx.fillRect(0, 0, W, H);

  const b2 = ctx.createRadialGradient(W * 0.18, H * 0.16, 0, W * 0.18, H * 0.16, W * 0.48);
  b2.addColorStop(0, hexA('#2b8b76', 0.08));
  b2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = b2;
  ctx.fillRect(0, 0, W, H);

  if (grid > 0) {
    ctx.save();
    ctx.globalAlpha = 0.055 * grid;
    ctx.strokeStyle = '#8fd1bc';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 80) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y <= H; y += 80) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.restore();
  }

  for (const s of BG.stars) {
    const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
    drawSprite(ctx, s.warm ? goldSpr : coolSpr, s.x, s.y, s.r * 9, s.a * tw * star);
  }
  for (const d of BG.dust) {
    const x = (d.x + t * d.vx + W) % W;
    const y = (d.y - t * d.vy + H) % H;
    drawSprite(ctx, d.warm ? goldSpr : coolSpr, x, y, d.r * 7, d.a * 0.8);
  }
  if (snow > 0) {
    for (const s of BG.snow) {
      const y = (s.y + t * s.speed) % (H + 40) - 20;
      const x = s.x + Math.sin(t * 0.5 + s.phase) * s.drift;
      ctx.globalAlpha = s.a * snow * (0.5 + 0.5 * s.depth);
      ctx.fillStyle = '#eafff8';
      circle(ctx, x, y, s.r * s.depth);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const v = ctx.createRadialGradient(W * 0.5, H * 0.46, H * 0.3, W * 0.5, H * 0.5, H * 1.02);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.58)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function drawBrowser(ctx, rect, t, alpha, content, opts = {}) {
  const { url = 'best-wishes.chaoswon.club / create', badge = 'H5 · CREATE' } = opts;
  const { x, y, w, h } = rect;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  roundRect(ctx, x + 10, y + 18, w, h, 22);
  ctx.fill();
  roundRect(ctx, x, y, w, h, 22);
  ctx.fillStyle = '#071a16';
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,207,135,0.34)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Chrome / browser bar.
  ctx.save();
  roundRect(ctx, x, y, w, h, 22);
  ctx.clip();
  const top = ctx.createLinearGradient(0, y, 0, y + 54);
  top.addColorStop(0, '#0d2c25');
  top.addColorStop(1, '#09211c');
  ctx.fillStyle = top;
  ctx.fillRect(x, y, w, 54);
  ctx.strokeStyle = 'rgba(242,207,135,0.16)';
  ctx.beginPath();
  ctx.moveTo(x, y + 54);
  ctx.lineTo(x + w, y + 54);
  ctx.stroke();
  const dot = (cx, color) => { ctx.fillStyle = color; circle(ctx, cx, y + 27, 4.5); ctx.fill(); };
  dot(x + 26, 'rgba(215,106,74,0.7)');
  dot(x + 42, 'rgba(242,207,135,0.7)');
  dot(x + 58, 'rgba(159,199,181,0.6)');
  roundRect(ctx, x + 82, y + 13, Math.min(520, w - 300), 28, 8);
  ctx.fillStyle = 'rgba(2,12,9,0.55)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,207,135,0.14)';
  ctx.stroke();
  txt(ctx, '⌂', x + 96, y + 32, 13, 'rgba(242,207,135,0.55)', FONTS.sans, 400);
  txt(ctx, url, x + 114, y + 32, 11, 'rgba(218,232,220,0.62)', FONTS.mono, 400);
  roundRect(ctx, x + w - 192, y + 13, 166, 28, 8);
  ctx.fillStyle = 'rgba(242,207,135,0.1)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,207,135,0.24)';
  ctx.stroke();
  txt(ctx, badge, x + w - 176, y + 32, 9, 'rgba(242,207,135,0.8)', FONTS.mono, 500);
  ctx.fillStyle = 'rgba(159,199,181,0.7)';
  circle(ctx, x + w - 42, y + 27, 3);
  ctx.fill();
  ctx.restore();

  // Page content.
  ctx.save();
  roundRect(ctx, x + 1, y + 55, w - 2, h - 56, 21);
  ctx.clip();
  content(x + 1, y + 55, w - 2, h - 56);
  ctx.restore();

  // Inner rim.
  ctx.strokeStyle = 'rgba(242,207,135,0.18)';
  roundRect(ctx, x + 1, y + 1, w - 2, h - 2, 21);
  ctx.stroke();
  ctx.restore();
}

function h5Page(ctx, rect, t, dim = 0.5, ghost = true) {
  const { x, y, w, h } = rect;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#071d18');
  g.addColorStop(0.6, '#051612');
  g.addColorStop(1, '#020d0a');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  // Ghost tree on the right.
  drawTree(ctx, TREE_GHOST, BRANCHES, {
    t, cx: x + w * 0.76, baseY: y + h + 30, height: h * 0.82, yaw: 0.4 + Math.sin(t * 0.2) * 0.04,
    progress: 1, mode: 'idle', opacity: 0.2, glow: 0.6, ornaments: 0, star: 0.4, images: IMG, showGround: false,
  });
  // Ghost title.
  if (ghost) {
    ctx.save();
    ctx.globalAlpha = 0.12;
    txt(ctx, '把祝福', x + 64, y + 190, 64, C.text, FONTS.serif, 600);
    txt(ctx, '点亮成一棵树', x + 64, y + 264, 64, C.text, FONTS.serif, 600);
    ctx.restore();
  }
  // Page nav.
  ctx.save();
  ctx.globalAlpha = 0.9;
  txt(ctx, '✦', x + 40, y + 48, 18, C.gold, FONTS.serif, 400);
  spacedText(ctx, 'STARLIT GIFT', x + 66, y + 46, 10, 'rgba(247,236,208,0.8)', 2.4, FONTS.mono, 500);
  spacedText(ctx, 'DIGITAL CHRISTMAS · 2026', x + 66, y + 61, 7, 'rgba(220,194,133,0.45)', 1.6, FONTS.mono, 400);
  roundRect(ctx, x + w - 138, y + 26, 98, 28, 14);
  ctx.fillStyle = 'rgba(242,207,135,0.08)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,207,135,0.22)';
  ctx.stroke();
  txt(ctx, '♪  音乐', x + w - 122, y + 45, 10, 'rgba(242,207,135,0.72)', FONTS.sans, 400);
  ctx.restore();
  if (dim > 0) {
    ctx.fillStyle = `rgba(2,10,8,${dim})`;
    ctx.fillRect(x, y, w, h);
  }
}

function modal(ctx, t, x, y, w, h, opts = {}) {
  const { step = '01', title = '', tabs = [], activeTab = 0, alpha = 1, scale = 1, glowA = 1 } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(scale, scale);
  ctx.translate(-(x + w / 2), -(y + h / 2));
  roundRect(ctx, x, y, w, h, 20);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#0c2f27');
  g.addColorStop(0.55, '#0a2a23');
  g.addColorStop(1, '#08231d');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,207,135,0.44)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(242,207,135,0.12)';
  roundRect(ctx, x + 8, y + 8, w - 16, h - 16, 15);
  ctx.stroke();

  // Step + title.
  spacedText(ctx, `${step} / 08`, x + 34, y + 34, 8.5, 'rgba(231,204,142,0.55)', 2, FONTS.mono, 500);
  txt(ctx, title, x + 34, y + 82, 34, C.text, FONTS.serif, 600);
  // Close.
  ctx.strokeStyle = 'rgba(242,207,135,0.32)';
  ctx.lineWidth = 1;
  circle(ctx, x + w - 38, y + 44, 16);
  ctx.stroke();
  txt(ctx, '×', x + w - 44, y + 50, 18, 'rgba(247,236,208,0.72)', FONTS.sans, 300);

  // Tabs.
  if (tabs.length) {
    tabs.forEach((label, i) => {
      const tx = x + 34 + i * 132;
      const active = i === activeTab;
      txt(ctx, label, tx, y + 122, 13, active ? C.gold2 : 'rgba(206,222,211,0.52)', FONTS.sans, active ? 500 : 400);
      if (active) {
        ctx.fillStyle = C.gold;
        ctx.fillRect(tx, y + 132, 92, 2);
      }
    });
    ctx.strokeStyle = 'rgba(242,207,135,0.14)';
    ctx.beginPath();
    ctx.moveTo(x + 34, y + 134);
    ctx.lineTo(x + w - 34, y + 134);
    ctx.stroke();
  }
  ctx.restore();
  return { x: x + 34, y: y + (tabs.length ? 154 : 112), w: w - 68, h: h - (tabs.length ? 188 : 146) };
}

function button(ctx, t, x, y, w, h, label, opts = {}) {
  const { alpha = 1, pressed = false, small = false, muted = false, icon = '→' } = opts;
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const s = pressed ? 0.97 : 1;
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(s, s);
  ctx.translate(-(x + w / 2), -(y + h / 2));
  roundRect(ctx, x, y, w, h, small ? 8 : 11);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  if (muted) {
    g.addColorStop(0, 'rgba(159,199,181,0.16)');
    g.addColorStop(1, 'rgba(159,199,181,0.08)');
  } else {
    g.addColorStop(0, '#f9dda0');
    g.addColorStop(0.5, '#f2cf87');
    g.addColorStop(1, '#dfb466');
  }
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = muted ? 'rgba(159,199,181,0.25)' : 'rgba(255,244,210,0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  txt(ctx, label, x + w / 2 - 8, y + h / 2 + (small ? 5 : 6), small ? 12 : 15,
    muted ? 'rgba(233,241,233,0.72)' : '#1a2a22', FONTS.sans, 600, 'center');
  if (!muted) txt(ctx, icon, x + w - 22, y + h / 2 + (small ? 5 : 6), small ? 12 : 15, '#1a2a22', FONTS.sans, 600, 'center');
  ctx.restore();
}

function label(ctx, s, x, y, color = 'rgba(231,204,142,0.55)', size = 9) {
  spacedText(ctx, s, x, y, size, color, 1.8, FONTS.mono, 500);
}

function inputLine(ctx, x, y, w, value, t, lx = 0, color = C.text) {
  ctx.fillStyle = 'rgba(242,207,135,0.2)';
  ctx.fillRect(x, y, w, 1);
  txt(ctx, value, x + lx, y - 10, 18, color, FONTS.serif, 500);
}

function drawH5HUD(ctx, t, alpha = 1) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  // Brand.
  txt(ctx, '✦', 54, 54, 17, C.gold, FONTS.serif, 400);
  spacedText(ctx, 'STARLIT GIFT', 80, 52, 10, 'rgba(247,236,208,0.82)', 2.6, FONTS.mono, 500);
  spacedText(ctx, 'H5 FLOW FILM · 2026', 80, 68, 7.5, 'rgba(220,194,133,0.44)', 1.8, FONTS.mono, 400);
  // Right.
  spacedText(ctx, '16:9  /  30 FPS  /  120 BPM', W - 56, 52, 8.5, 'rgba(224,239,230,0.62)', 1.6, FONTS.mono, 400, 'right');
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
  ctx.fillStyle = hexA('#9fe0c8', 0.7);
  circle(ctx, W - 56, 68, 3);
  ctx.fill();
  ctx.fillStyle = hexA('#9fe0c8', 0.12 * pulse);
  circle(ctx, W - 56, 68, 9 + 4 * pulse);
  ctx.fill();
  // Frame corners.
  ctx.strokeStyle = 'rgba(239,207,142,0.2)';
  ctx.lineWidth = 1;
  const m = 28, l = 22;
  for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(x + sx * l, y); ctx.lineTo(x, y); ctx.lineTo(x, y + sy * l); ctx.stroke();
  }
  ctx.restore();
}

function currentStep(t) {
  if (t < 6) return -1;
  if (t < 12) return 0;
  if (t < 19) return 1;
  if (t < 26) return 2;
  if (t < 30.5) return 3;
  if (t < 34) return 4;
  if (t < 38) return 5;
  if (t < 46) return 6;
  return 7;
}

function drawFlowBar(ctx, t, alpha = 1) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const x0 = 330, x1 = 1590, y = 1026;
  ctx.strokeStyle = 'rgba(242,207,135,0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
  const step = currentStep(t);
  const prog = step < 0 ? 0 : (step + clamp((t - (CUTS[step] ?? 54)) / 6)) / 8;
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x0 + (x1 - x0) * clamp(prog), y);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const x = x0 + (x1 - x0) * (i / 7);
    const on = i <= step;
    ctx.fillStyle = on ? C.gold : 'rgba(242,207,135,0.22)';
    circle(ctx, x, y, on ? 3.2 : 2.2);
    ctx.fill();
    txt(ctx, `0${i + 1}`, x, y + 17, 7, on ? 'rgba(242,207,135,0.8)' : 'rgba(180,204,193,0.3)', FONTS.mono, 500, 'center');
    txt(ctx, STEPS[i], x, y + 29, 9, on ? 'rgba(245,236,214,0.75)' : 'rgba(180,204,193,0.28)', FONTS.sans, 400, 'center');
  }
  ctx.restore();
}

function burst(ctx, x, y, t, n = 22, alpha = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const a = hash(i * 3.1 + x) * TAU + t * 1.2;
    const r = 8 + (hash(i * 7.7) * 70 + 20) * (0.5 + 0.5 * Math.sin(t * 3 + i));
    drawSprite(ctx, i % 3 ? goldSpr : coolSpr, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7, 4 + hash(i) * 8, alpha * 0.5);
  }
  ctx.restore();
}

function slamText(ctx, s, x, y, size, start, t, color = C.text, weight = 600, align = 'left', alpha = 1) {
  const p = clamp((t - start) / 0.16);
  if (p <= 0) return;
  const e = ease.outExpo(p);
  ctx.save();
  ctx.globalAlpha = clamp(p * 4) * alpha;
  ctx.translate(x, y);
  ctx.scale(lerp(1.35, 1, e), lerp(1.35, 1, e));
  txt(ctx, s, 0, 0, size, color, FONTS.serif, weight, align);
  ctx.restore();
}

function drawSpeedLines(ctx, t, cut, alpha = 1) {
  const p = clamp((t - cut) / 0.34);
  if (p <= 0 || p >= 1) return;
  const a = (1 - p) * 0.35 * alpha;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(255,226,164,${a})`;
  ctx.lineWidth = 1;
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * TAU + 0.1;
    const r0 = 90 + p * 520;
    const r1 = r0 + 160 + p * 300;
    ctx.beginPath();
    ctx.moveTo(W / 2 + Math.cos(ang) * r0, H / 2 + Math.sin(ang) * r0);
    ctx.lineTo(W / 2 + Math.cos(ang) * r1, H / 2 + Math.sin(ang) * r1);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Scenes
// ---------------------------------------------------------------------------

function hero(ctx, t) {
  const grow = clamp((t - 1.2) / 3.2);
  const out = 1 - smoothstep(3.9, 4.22, t);
  const treeX = 1220, treeY = 1000;
  drawH5BG(ctx, t, { warm: 1.1, grid: 0.5, star: 1, snow: 0.5 });
  // Tree.
  drawTree(ctx, TREE, BRANCHES, {
    t, cx: treeX, baseY: treeY, height: lerp(480, 780, ease.outCubic(clamp((t - 1.2) / 2.2))),
    yaw: 0.36 + Math.sin(t * 0.3) * 0.05,
    progress: 1, mode: 'idle', opacity: smoothstep(0.8, 1.5, t), glow: 1.1,
    ornaments: 0, star: smoothstep(1.5, 2.3, t), images: IMG,
  });
  // Hand.
  drawHand(ctx, HAND, {
    x: 1420, y: 760, scale: 1.02, rot: -0.06,
    pose: 'open', t, alpha: smoothstep(1.0, 1.7, t) * (1 - smoothstep(5.0, 5.6, t)),
    label: 'OPEN_PALM', conf: 0.98, glow: 1.0, pinchGlow: 0,
    labelDX: 160, labelDY: 210,
  });
  // Title block.
  const lg = ctx.createLinearGradient(130, 300, 900, 700);
  lg.addColorStop(0, 'rgba(3,12,9,0.72)');
  lg.addColorStop(1, 'rgba(3,12,9,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(80, 170, 980, 680);
  slamText(ctx, '把祝福', 140, 390, 112, 0.55, t, C.text, 600, 'left', out);
  slamText(ctx, '点亮成一棵树', 140, 510, 112, 1.05, t, C.text, 600, 'left', out);
  const gp = clamp((t - 1.55) / 0.6);
  if (gp > 0) {
    ctx.save();
    ctx.globalAlpha = gp * out;
    ctx.fillStyle = C.gold;
    ctx.fillRect(140, 540, 56 * ease.outCubic(gp), 2);
    txt(ctx, '✦', 214, 545, 14, C.gold, FONTS.serif, 400);
    ctx.restore();
  }
  const small = clamp((t - 2.0) / 0.7);
  if (small > 0) {
    ctx.save();
    ctx.globalAlpha = 0.9 * small * out;
    txt(ctx, '用手势，打开一份礼物', 144, 620, 28, 'rgba(245,236,214,0.86)', FONTS.serif, 500);
    spacedText(ctx, 'GESTURE-CONTROLLED  ·  PHOTO KEEPSAKE  ·  H5', 146, 656, 9, 'rgba(227,198,131,0.62)', 2, FONTS.mono, 400);
    ctx.restore();
  }
  // Hero buttons / H5 hint.
  const bp = clamp((t - 2.8) / 0.6);
  if (bp > 0) {
    button(ctx, t, 144, 700, 210, 48, '开始制作', { alpha: bp * out, icon: '→' });
    ctx.save(); ctx.globalAlpha = out; txt(ctx, '或继续向下，查看完整流程', 372, 731, 12, 'rgba(206,222,211,0.6)', FONTS.sans, 400); ctx.restore();
  }
  // Browser enters at 4.0.
  if (t >= 4.0) {
    const p = ease.outCubic(clamp((t - 4.0) / 0.6));
    const rect = { x: 190, y: 86, w: 1540, h: 900 };
    drawBrowser(ctx, rect, t, p, (bx, by, bw, bh) => {
      h5Page(ctx, { x: bx, y: by, w: bw, h: bh }, t, 0.18, false);
      // Focus a mini hero inside the browser.
      txt(ctx, '把祝福', bx + 86, by + 220, 66, C.text, FONTS.serif, 600);
      txt(ctx, '点亮成一棵树', bx + 86, by + 300, 66, C.text, FONTS.serif, 600);
      button(ctx, t, bx + 86, by + 360, 220, 52, '开始制作', { icon: '→' });
      txt(ctx, 'H5 · 全流程演示', bx + 86, by + 448, 11, 'rgba(227,198,131,0.6)', FONTS.mono, 400);
      const hint = 0.4 + 0.3 * Math.sin(t * 2);
      txt(ctx, '↓', bx + bw - 180, by + bh - 56, 16, `rgba(242,207,135,${hint})`, FONTS.sans, 400);
      txt(ctx, '向下滑动 · 看完整流程', bx + bw - 158, by + bh - 58, 10, 'rgba(206,222,211,0.5)', FONTS.sans, 400);
      // Fake cursor click.
      const cp = clamp((t - 5.2) / 0.35);
      if (cp > 0 && cp < 1) {
        const cx = lerp(bx + 440, bx + 170, cp);
        const cy = lerp(by + 520, by + 390, cp);
        ctx.strokeStyle = 'rgba(255,245,220,0.8)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + 14, cy + 26);
        ctx.lineTo(cx + 20, cy + 18);
        ctx.stroke();
        if (cp > 0.8) burst(ctx, bx + 170, by + 390, t, 16, 0.8);
      }
    }, { url: 'best-wishes.chaoswon.club', badge: 'H5 · HOME' });
  }
  // Intro label.
  if (t < 4.0) {
    ctx.save(); ctx.globalAlpha = out; spacedText(ctx, 'A DIGITAL CHRISTMAS GIFT  /  STARLIT GIFT', 144, 190, 9, 'rgba(227,198,131,0.55)', 2.2, FONTS.mono, 400); ctx.restore();
  }
}

function cameraPanel(ctx, t, x, y, w, h, active = 1) {
  ctx.save();
  roundRect(ctx, x, y, w, h, 18);
  ctx.fillStyle = 'rgba(3,15,12,0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,207,135,0.26)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Scan grid.
  ctx.save();
  roundRect(ctx, x, y, w, h, 18);
  ctx.clip();
  ctx.strokeStyle = 'rgba(159,199,181,0.1)';
  ctx.lineWidth = 1;
  for (let gx = x + 20; gx < x + w; gx += 34) {
    ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke();
  }
  for (let gy = y + 20; gy < y + h; gy += 34) {
    ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); ctx.stroke();
  }
  // Hand in the frame.
  drawHand(ctx, HAND, {
    x: x + w * 0.54, y: y + h * 0.62, scale: 0.68, rot: -0.04,
    pose: 'open', t, alpha: 0.8 * active, label: '', showLabel: false,
    glow: 1.1, pinchGlow: 0,
  });
  // Scan line.
  const sy = y + 24 + ((t * 95) % (h - 48));
  const lg = ctx.createLinearGradient(x, sy - 20, x, sy + 20);
  lg.addColorStop(0, 'rgba(242,207,135,0)');
  lg.addColorStop(0.5, 'rgba(242,207,135,0.32)');
  lg.addColorStop(1, 'rgba(242,207,135,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(x, sy - 20, w, 40);
  ctx.restore();
  // Brackets.
  ctx.strokeStyle = 'rgba(242,207,135,0.6)';
  ctx.lineWidth = 1.4;
  const m = 16, l = 24;
  for (const [cx, cy, sx, sy2] of [[x + m, y + m, 1, 1], [x + w - m, y + m, -1, 1], [x + m, y + h - m, 1, -1], [x + w - m, y + h - m, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(cx + sx * l, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy2 * l); ctx.stroke();
  }
  // Camera label.
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  ctx.fillStyle = hexA('#9fe0c8', 0.8);
  circle(ctx, x + 26, y + h - 26, 3);
  ctx.fill();
  spacedText(ctx, 'CAMERA 01 · LIVE', x + 38, y + h - 22, 7.5, 'rgba(218,238,228,0.65)', 1.6, FONTS.mono, 400);
  ctx.strokeStyle = `rgba(242,207,135,${0.2 + 0.2 * pulse})`;
  roundRect(ctx, x + 10, y + 10, w - 20, h - 20, 14);
  ctx.stroke();
  ctx.restore();
}

function guide(ctx, t) {
  drawH5BG(ctx, t, { warm: 0.8, grid: 0.8, star: 0.8, snow: 0.4 });
  const rect = { x: 220, y: 92, w: 1480, h: 880 };
  drawBrowser(ctx, rect, t, 1, (bx, by, bw, bh) => {
    h5Page(ctx, { x: bx, y: by, w: bw, h: bh }, t, 0.45);
    const mw = 1080, mh = 700;
    const mx = bx + (bw - mw) / 2, my = by + 92;
    const p = clamp((t - 6.05) / 0.35);
    const sc = lerp(1.12, 1, ease.outCubic(p));
    const content = modal(ctx, t, mx, my, mw, mh, {
      step: '01', title: '用手势打开礼盒', alpha: clamp(p * 2), scale: sc,
    });
    cameraPanel(ctx, t, content.x, content.y + 10, 430, 430, clamp(p));
    const rx = content.x + 470;
    ctx.save();
    ctx.globalAlpha = clamp(p * 2);
    txt(ctx, '开启摄像头，面向镜头', rx, content.y + 48, 20, C.text, FONTS.serif, 500);
    txt(ctx, '画面只在本机用于识别手势', rx, content.y + 76, 12, 'rgba(206,222,211,0.6)', FONTS.sans, 400);
    const steps = [
      ['✦', '张掌', '解开缎带，点亮树'],
      ['◈', '捏合', '摘下一张照片'],
      ['●', '握拳', '收下这份祝福'],
    ];
    const active = t < 8.0 ? 0 : t < 9.0 ? 1 : 2;
    steps.forEach((s, i) => {
      const sy = content.y + 140 + i * 76;
      const on = i <= active;
      ctx.strokeStyle = on ? 'rgba(242,207,135,0.6)' : 'rgba(159,199,181,0.18)';
      roundRect(ctx, rx, sy, 520, 58, 10);
      ctx.stroke();
      if (on) {
        ctx.fillStyle = 'rgba(242,207,135,0.06)';
        ctx.fill();
      }
      txt(ctx, s[0], rx + 20, sy + 36, 18, on ? C.gold : 'rgba(159,199,181,0.35)', FONTS.serif, 500);
      txt(ctx, s[1], rx + 54, sy + 26, 16, on ? C.text : 'rgba(206,222,211,0.35)', FONTS.serif, 600);
      txt(ctx, s[2], rx + 54, sy + 46, 11, on ? 'rgba(206,222,211,0.72)' : 'rgba(206,222,211,0.28)', FONTS.sans, 400);
      if (i === active) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 5);
        ctx.fillStyle = hexA('#f2cf87', 0.08 + 0.08 * pulse);
        roundRect(ctx, rx, sy, 520, 58, 10);
        ctx.fill();
      }
    });
    const press = t > 9.75 && t < 10.15;
    button(ctx, t, rx, content.y + 398, 300, 54, press ? '摄像头已开启' : '开启摄像头', {
      pressed: press, icon: press ? '✓' : '→', muted: t > 10.2,
    });
    if (t > 10.1) {
      txt(ctx, 'CAMERA READY', rx + 322, content.y + 424, 9, 'rgba(159,224,200,0.75)', FONTS.mono, 500);
      txt(ctx, '张掌 · 拆封', rx + 322, content.y + 444, 11, 'rgba(245,236,214,0.7)', FONTS.sans, 400);
    }
    if (press) burst(ctx, rx + 150, content.y + 425, t, 28, 0.9);
    ctx.restore();
    if (t > 10.2) {
      const hp = clamp((t - 10.2) / 0.8);
      ctx.save();
      ctx.globalAlpha = hp;
      txt(ctx, '请面向镜头，张开手掌', bx + bw / 2, by + bh - 40, 15, 'rgba(245,236,214,0.76)', FONTS.serif, 500, 'center');
      ctx.restore();
    }
  }, { url: 'best-wishes.chaoswon.club / open', badge: 'H5 · CAMERA' });
}

function writeCard(ctx, t) {
  drawH5BG(ctx, t, { warm: 0.95, grid: 0.7, star: 0.8, snow: 0.4 });
  const rect = { x: 130, y: 70, w: 1660, h: 920 };
  drawBrowser(ctx, rect, t, 1, (bx, by, bw, bh) => {
    h5Page(ctx, { x: bx, y: by, w: bw, h: bh }, t, 0.5);
    const mw = 1180, mh = 760;
    const mx = bx + (bw - mw) / 2, my = by + 54;
    const p = clamp((t - 12.05) / 0.32);
    const content = modal(ctx, t, mx, my, mw, mh, {
      step: '02', title: '写一张圣诞贺卡',
      tabs: ['写贺卡', '排照片', '检查礼盒'], activeTab: 0,
      alpha: clamp(p * 2), scale: lerp(1.1, 1, ease.outCubic(p)),
    });
    // Paper card.
    const cx = content.x + 10, cy = content.y + 10, cw = 720, ch = 500;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    roundRect(ctx, cx + 6, cy + 8, cw, ch, 10);
    ctx.fill();
    roundRect(ctx, cx, cy, cw, ch, 10);
    ctx.fillStyle = C.cream;
    ctx.fill();
    // Stamp.
    ctx.strokeStyle = 'rgba(183,141,72,0.5)';
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(cx + cw - 122, cy + 34, 84, 100);
    ctx.setLineDash([]);
    txt(ctx, '✦', cx + cw - 92, cy + 82, 30, 'rgba(183,141,72,0.55)', FONTS.serif, 500, 'center');
    txt(ctx, '2026', cx + cw - 80, cy + 112, 9, 'rgba(90,78,56,0.6)', FONTS.mono, 400, 'center');
    // To.
    txt(ctx, '送给', cx + 48, cy + 52, 11, 'rgba(90,78,56,0.62)', FONTS.sans, 400);
    inputLine(ctx, cx + 48, cy + 92, cw - 150, typed('小丽', t, 13.0, 0.4), t, 0, '#333b32');
    cursor(ctx, cx + 48 + (t > 13.0 ? 38 : 0), cy + 82, 18, t, '#8a6b34');
    // Wish.
    txt(ctx, '祝福语', cx + 48, cy + 150, 11, 'rgba(90,78,56,0.62)', FONTS.sans, 400);
    const wish = typed('愿你被温柔拥抱', t, 13.7, 1.35);
    txt(ctx, wish, cx + 48, cy + 212, 34, '#333b32', FONTS.serif, 600);
    cursor(ctx, cx + 48 + (wish.length ? (wish.length * 34 + 6) : 0), cy + 202, 34, t, '#8a6b34');
    txt(ctx, `${wish.length || 0} / 24`, cx + cw - 62, cy + 150, 10, 'rgba(90,78,56,0.55)', FONTS.mono, 400, 'right');
    inputLine(ctx, cx + 48, cy + 246, cw - 96, '', t, 0, '#333b32');
    // From.
    txt(ctx, '署名', cx + 48, cy + 320, 11, 'rgba(90,78,56,0.62)', FONTS.sans, 400);
    const from = typed('啊峰', t, 15.3, 0.4);
    txt(ctx, from, cx + 48, cy + 366, 22, '#333b32', FONTS.serif, 500);
    cursor(ctx, cx + 48 + (from.length ? 52 : 0), cy + 356, 22, t, '#8a6b34');
    inputLine(ctx, cx + 48, cy + 382, cw - 96, '', t, 0, '#333b32');
    // Stamp pulse.
    if (t > 16.0 && t < 16.7) {
      const sp = clamp((t - 16.0) / 0.3);
      ctx.save();
      ctx.globalAlpha = 0.7 * (1 - sp);
      ctx.strokeStyle = C.gold;
      ctx.lineWidth = 2;
      ctx.strokeRect(cx + cw - 128 - 30 * sp, cy + 28 - 30 * sp, 96 + 60 * sp, 112 + 60 * sp);
      ctx.restore();
    }
    // Paper footer.
    ctx.fillStyle = 'rgba(183,141,72,0.35)';
    ctx.fillRect(cx + 48, cy + ch - 54, cw - 96, 1);
    txt(ctx, '✦', cx + 48, cy + ch - 24, 12, 'rgba(183,141,72,0.55)', FONTS.serif, 500);
    spacedText(ctx, 'STARLIT GIFT · 2026', cx + 68, cy + ch - 24, 7, 'rgba(90,78,56,0.5)', 1.8, FONTS.mono, 400);
    txt(ctx, '把祝福，点亮成一棵树', cx + cw - 48, cy + ch - 22, 10, 'rgba(90,78,56,0.5)', FONTS.serif, 400, 'right');
    ctx.restore();

    // Preview on the right.
    const px = content.x + 770, py = content.y + 30;
    ctx.save();
    ctx.strokeStyle = 'rgba(242,207,135,0.16)';
    roundRect(ctx, px, py, 330, 430, 12);
    ctx.stroke();
    txt(ctx, '礼物卡预览', px + 22, py + 32, 12, 'rgba(231,204,142,0.65)', FONTS.sans, 400);
    txt(ctx, 'GIFT CARD', px + 22, py + 50, 7, 'rgba(206,222,211,0.35)', FONTS.mono, 400);
    // Mini card.
    roundRect(ctx, px + 20, py + 72, 290, 260, 8);
    ctx.fillStyle = C.cream2;
    ctx.fill();
    txt(ctx, '送给 小丽', px + 40, py + 108, 11, 'rgba(90,78,56,0.6)', FONTS.sans, 400);
    txt(ctx, typed('愿你被温柔拥抱', t, 14.2, 1.2), px + 40, py + 158, 20, '#333b32', FONTS.serif, 600);
    txt(ctx, '—— 啊峰', px + 230, py + 300, 12, 'rgba(90,78,56,0.6)', FONTS.serif, 400, 'right');
    txt(ctx, '✦', px + 270, py + 100, 18, 'rgba(183,141,72,0.5)', FONTS.serif, 500, 'center');
    // Progress.
    txt(ctx, '01 / 03', px + 22, py + 372, 9, 'rgba(231,204,142,0.5)', FONTS.mono, 400);
    txt(ctx, '贺卡 · 照片 · 检查', px + 80, py + 372, 10, 'rgba(206,222,211,0.5)', FONTS.sans, 400);
    ctx.restore();

    const press = t > 17.0 && t < 17.35;
    button(ctx, t, content.x + 770, content.y + 490, 250, 52, '下一步：添加照片', {
      pressed: press, icon: '→', alpha: clamp((t - 16.4) / 0.3),
    });
    if (press) burst(ctx, content.x + 895, content.y + 516, t, 22, 0.9);
  }, { url: 'best-wishes.chaoswon.club / create / card', badge: 'H5 · CARD' });
}

function photoThumb(ctx, t, key, x, y, w, h, index, popAt, active, alpha = 1) {
  const p = clamp((t - popAt) / 0.32);
  if (p <= 0) return;
  const e = ease.outBack(p);
  ctx.save();
  ctx.globalAlpha = alpha * clamp(p * 2);
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(0.6 + 0.4 * e, 0.6 + 0.4 * e);
  ctx.translate(-(x + w / 2), -(y + h / 2));
  roundRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = '#f7edd7';
  ctx.fill();
  spriteImage(ctx, IMG[key], x + 5, y + 5, w - 10, h - 10, 5);
  ctx.strokeStyle = active ? C.gold : 'rgba(183,141,72,0.35)';
  ctx.lineWidth = active ? 2 : 1;
  roundRect(ctx, x + 1, y + 1, w - 2, h - 2, 7);
  ctx.stroke();
  // Number.
  ctx.fillStyle = active ? C.gold : 'rgba(7,28,24,0.72)';
  roundRect(ctx, x + 6, y + h - 24, 26, 18, 4);
  ctx.fill();
  txt(ctx, String(index + 1), x + 19, y + h - 10, 10, active ? '#1a2a22' : '#f5ecd6', FONTS.mono, 600, 'center');
  ctx.restore();
}

function photos(ctx, t) {
  drawH5BG(ctx, t, { warm: 0.9, grid: 0.7, star: 0.8, snow: 0.4 });
  const rect = { x: 130, y: 70, w: 1660, h: 920 };
  drawBrowser(ctx, rect, t, 1, (bx, by, bw, bh) => {
    h5Page(ctx, { x: bx, y: by, w: bw, h: bh }, t, 0.5);
    const mw = 1180, mh = 760;
    const mx = bx + (bw - mw) / 2, my = by + 54;
    const p = clamp((t - 19.05) / 0.3);
    const content = modal(ctx, t, mx, my, mw, mh, {
      step: '03', title: '编排你的照片',
      tabs: ['写贺卡', '排照片', '检查礼盒'], activeTab: 1,
      alpha: clamp(p * 2), scale: lerp(1.1, 1, ease.outCubic(p)),
    });
    txt(ctx, '回忆相册', content.x + 8, content.y + 38, 18, C.text, FONTS.serif, 600);
    txt(ctx, '6 / 12', content.x + 560, content.y + 38, 11, 'rgba(231,204,142,0.6)', FONTS.mono, 400, 'right');
    // Add button.
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = 'rgba(242,207,135,0.3)';
    ctx.lineWidth = 1;
    roundRect(ctx, content.x + 8, content.y + 62, 552, 44, 8);
    ctx.stroke();
    ctx.setLineDash([]);
    txt(ctx, '＋  继续添加照片', content.x + 246, content.y + 90, 12, 'rgba(242,207,135,0.8)', FONTS.sans, 500, 'center');
    ctx.restore();
    // Thumbnails.
    const tw = 82, th = 92, gap = 8;
    const startX = content.x + 8, startY = content.y + 126;
    const selected = t < 21.8 ? 0 : t < 24.35 ? 3 : 5;
    const swap = ease.outCubic(clamp((t - 23.4) / 0.4));
    album.forEach((key, i) => {
      let slot = i;
      if (swap > 0) {
        if (i === 3) slot = 3 - 2 * swap;
        else if (i === 1) slot = 1 + swap;
        else if (i === 2) slot = 2 + swap;
      }
      const x = startX + slot * (tw + gap);
      photoThumb(ctx, t, key, x, startY, tw, th, i, 20.0 + i * 0.22, i === selected, 1);
    });
    // Caption.
    txt(ctx, `第 ${selected + 1} 张照片的配文`, content.x + 8, content.y + 270, 11, 'rgba(206,222,211,0.6)', FONTS.sans, 400);
    const cap = selected === 0 ? typed(caps[0], t, 21.8, 0.6) : selected === 3 ? typed(caps[3], t, 23.2, 0.5) : typed(caps[5], t, 24.5, 0.5);
    ctx.strokeStyle = 'rgba(242,207,135,0.24)';
    roundRect(ctx, content.x + 8, content.y + 284, 770, 48, 8);
    ctx.stroke();
    txt(ctx, cap, content.x + 24, content.y + 316, 16, C.text, FONTS.serif, 500);
    cursor(ctx, content.x + 24 + cap.length * 16, content.y + 306, 16, t);
    // Controls.
    button(ctx, t, content.x + 8, content.y + 360, 92, 34, '前移', { small: true, muted: true, icon: '↑' });
    button(ctx, t, content.x + 108, content.y + 360, 92, 34, '后移', { small: true, muted: true, icon: '↓' });
    button(ctx, t, content.x + 660, content.y + 360, 118, 34, '移除照片', { small: true, muted: true, icon: '×' });
    // Big selected preview.
    const px = content.x + 800, py = content.y + 24;
    ctx.save();
    roundRect(ctx, px, py, 310, 350, 10);
    ctx.fillStyle = '#f7edd7';
    ctx.fill();
    spriteImage(ctx, IMG[album[selected]], px + 10, py + 10, 290, 300, 6);
    txt(ctx, caps[selected], px + 155, py + 334, 13, '#333b32', FONTS.serif, 500, 'center');
    ctx.strokeStyle = 'rgba(183,141,72,0.4)';
    ctx.stroke();
    ctx.restore();
    // Reorder note.
    if (t > 23.4 && t < 24.4) {
      txt(ctx, '已前移 · 第 2 张', px + 155, py + 372, 11, 'rgba(242,207,135,0.7)', FONTS.sans, 500, 'center');
    }
    txt(ctx, '点击照片选择 · 前移 / 后移调整顺序', content.x + 8, content.y + 438, 10, 'rgba(206,222,211,0.4)', FONTS.sans, 400);
    const press = t > 25.0 && t < 25.35;
    button(ctx, t, content.x + 790, content.y + 500, 320, 52, '下一步：检查礼盒', { pressed: press, icon: '→', alpha: clamp((t - 24.8) / 0.3) });
    if (press) burst(ctx, content.x + 950, content.y + 526, t, 24, 0.9);
  }, { url: 'best-wishes.chaoswon.club / create / photos', badge: 'H5 · PHOTOS' });
}

function check(ctx, t) {
  drawH5BG(ctx, t, { warm: 0.95, grid: 0.7, star: 0.8, snow: 0.4 });
  const rect = { x: 130, y: 70, w: 1660, h: 920 };
  drawBrowser(ctx, rect, t, 1, (bx, by, bw, bh) => {
    h5Page(ctx, { x: bx, y: by, w: bw, h: bh }, t, 0.5);
    const mw = 1180, mh = 760;
    const mx = bx + (bw - mw) / 2, my = by + 54;
    const p = clamp((t - 26.05) / 0.3);
    const content = modal(ctx, t, mx, my, mw, mh, {
      step: '04', title: '检查这份礼盒',
      tabs: ['写贺卡', '排照片', '检查礼盒'], activeTab: 2,
      alpha: clamp(p * 2), scale: lerp(1.1, 1, ease.outCubic(p)),
    });
    // Preview card.
    const cx = content.x + 8, cy = content.y + 4, cw = 650, ch = 480;
    roundRect(ctx, cx, cy, cw, ch, 10);
    ctx.fillStyle = C.cream;
    ctx.fill();
    ctx.strokeStyle = 'rgba(183,141,72,0.35)';
    ctx.stroke();
    txt(ctx, '送给 小丽', cx + 34, cy + 42, 12, 'rgba(90,78,56,0.65)', FONTS.sans, 400);
    txt(ctx, '愿你被温柔拥抱', cx + 34, cy + 96, 36, '#333b32', FONTS.serif, 600);
    txt(ctx, '—— 啊峰', cx + cw - 50, cy + 150, 14, 'rgba(90,78,56,0.65)', FONTS.serif, 400, 'right');
    // 6 thumbnails.
    const tw = 66, th = 78;
    album.forEach((key, i) => {
      const x = cx + 34 + i * (tw + 10);
      const y = cy + 190;
      roundRect(ctx, x, y, tw, th, 3);
      ctx.fillStyle = '#fbf4e2';
      ctx.fill();
      spriteImage(ctx, IMG[key], x + 2, y + 2, tw - 4, th - 4, 2);
      ctx.strokeStyle = 'rgba(183,141,72,0.4)';
      ctx.stroke();
    });
    txt(ctx, '共 6 张照片，按以上顺序拆阅', cx + 34, cy + 300, 13, 'rgba(90,78,56,0.68)', FONTS.sans, 400);
    button(ctx, t, cx + 34, cy + 330, 430, 48, '体验收礼人的开盒过程', { small: false, icon: '□', muted: false });
    // Mini box in the preview.
    if (t > 27.4 && t < 28.6) {
      const bp = clamp((t - 27.4) / 0.6);
      drawGiftBox(ctx, cx + cw - 110, cy + 370, 100 * (0.7 + 0.3 * bp), -0.04, {
        t, alpha: bp, ribbon: bp, open: bp * 0.5, glow: 0.8,
      });
    }
    // Right summary.
    const rx = content.x + 700;
    ctx.save();
    roundRect(ctx, rx, content.y + 4, 420, 380, 10);
    ctx.fillStyle = 'rgba(3,15,12,0.35)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(242,207,135,0.18)';
    ctx.stroke();
    txt(ctx, '礼盒已就绪', rx + 26, content.y + 46, 20, C.text, FONTS.serif, 600);
    const rows = [['贺卡', '写好了'], ['照片', '6 张'], ['专属链接', '待生成']];
    rows.forEach((r, i) => {
      const yy = content.y + 94 + i * 54;
      txt(ctx, '✓', rx + 26, yy + 16, 14, C.gold, FONTS.sans, 600);
      txt(ctx, r[0], rx + 52, yy + 14, 13, 'rgba(245,236,214,0.78)', FONTS.sans, 400);
      txt(ctx, r[1], rx + 390, yy + 14, 11, 'rgba(159,199,181,0.6)', FONTS.mono, 400, 'right');
      ctx.strokeStyle = 'rgba(159,199,181,0.1)';
      ctx.beginPath(); ctx.moveTo(rx + 26, yy + 34); ctx.lineTo(rx + 394, yy + 34); ctx.stroke();
    });
    txt(ctx, '支付后生成专属礼物链接', rx + 26, content.y + 282, 11, 'rgba(206,222,211,0.55)', FONTS.sans, 400);
    ctx.restore();
    const payPress = t > 28.6 && t < 29.0;
    button(ctx, t, rx, content.y + 420, 240, 52, '前往付款', { pressed: payPress, icon: '→' });
    if (payPress) burst(ctx, rx + 120, content.y + 446, t, 28, 0.9);
    // Slide to payment at 29.0.
    if (t > 29.0) {
      const pp = clamp((t - 29.0) / 0.4);
      ctx.save();
      ctx.globalAlpha = ease.outCubic(pp);
      roundRect(ctx, content.x + 20, content.y + 20, content.w - 40, content.h - 40, 12);
      ctx.fillStyle = C.panel;
      ctx.fill();
      ctx.strokeStyle = 'rgba(242,207,135,0.4)';
      ctx.stroke();
      txt(ctx, '支付礼盒', content.x + 52, content.y + 70, 24, C.text, FONTS.serif, 600);
      txt(ctx, '扫码付款 · 提交单号 · 领取礼盒', content.x + 52, content.y + 102, 13, 'rgba(206,222,211,0.6)', FONTS.sans, 400);
      const tabs = ['扫码付款', '提交单号', '领取礼盒'];
      tabs.forEach((s, i) => {
        const tx = content.x + 52 + i * 150;
        const on = i === 2;
        txt(ctx, s, tx, content.y + 154, 12, on ? C.gold : 'rgba(206,222,211,0.45)', FONTS.sans, on ? 500 : 400);
        if (on) { ctx.fillStyle = C.gold; ctx.fillRect(tx, content.y + 164, 78, 2); }
      });
      ctx.restore();
    }
  }, { url: 'best-wishes.chaoswon.club / create / review', badge: 'H5 · REVIEW' });
}

function pay(ctx, t) {
  drawH5BG(ctx, t, { warm: 1.0, grid: 0.7, star: 0.8, snow: 0.4 });
  const rect = { x: 180, y: 80, w: 1560, h: 900 };
  drawBrowser(ctx, rect, t, 1, (bx, by, bw, bh) => {
    h5Page(ctx, { x: bx, y: by, w: bw, h: bh }, t, 0.55);
    const mw = 1020, mh = 700;
    const mx = bx + (bw - mw) / 2, my = by + 80;
    const p = clamp((t - 30.55) / 0.3);
    const content = modal(ctx, t, mx, my, mw, mh, {
      step: '05', title: '你的礼盒已准备好', alpha: clamp(p * 2), scale: lerp(1.1, 1, ease.outCubic(p)),
    });
    // Success mark.
    const sp = clamp((t - 30.6) / 0.5);
    if (sp > 0) {
      ctx.save();
      ctx.globalAlpha = sp;
      const cx = content.x + content.w / 2, cy = content.y + 78;
      const pulse = 0.5 + 0.5 * Math.sin(t * 3);
      ctx.strokeStyle = hexA('#f2cf87', 0.35 + 0.25 * pulse);
      ctx.lineWidth = 2;
      circle(ctx, cx, cy, 44 + 5 * pulse);
      ctx.stroke();
      ctx.fillStyle = 'rgba(242,207,135,0.12)';
      circle(ctx, cx, cy, 44);
      ctx.fill();
      ctx.strokeStyle = C.gold;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - 18, cy);
      ctx.lineTo(cx - 2, cy + 16);
      ctx.lineTo(cx + 22, cy - 14);
      ctx.stroke();
      ctx.restore();
    }
    txt(ctx, '打开礼盒即可查看和分享', content.x + content.w / 2, content.y + 150, 14, 'rgba(206,222,211,0.65)', FONTS.sans, 400, 'center');
    // Order chips.
    const chips = ['扫码付款', '提交单号', '领取礼盒'];
    chips.forEach((s, i) => {
      const x = content.x + 150 + i * 170;
      roundRect(ctx, x, content.y + 176, 150, 34, 7);
      ctx.fillStyle = i === 2 ? 'rgba(159,224,200,0.16)' : 'rgba(159,199,181,0.07)';
      ctx.fill();
      ctx.strokeStyle = i === 2 ? 'rgba(159,224,200,0.4)' : 'rgba(159,199,181,0.16)';
      ctx.stroke();
      txt(ctx, s, x + 75, content.y + 198, 11, i === 2 ? 'rgba(206,245,228,0.9)' : 'rgba(206,222,211,0.45)', FONTS.sans, 400, 'center');
    });
    const press = t > 32.1 && t < 32.45;
    button(ctx, t, content.x + 200, content.y + 240, 620, 54, '打开已购礼盒', { pressed: press, icon: '✦' });
    if (press) burst(ctx, content.x + 510, content.y + 267, t, 30, 1);
    // Order summary.
    ctx.save();
    ctx.globalAlpha = clamp((t - 31.0) / 0.4);
    ctx.fillStyle = 'rgba(242,207,135,0.1)';
    ctx.fillRect(content.x + 80, content.y + 312, content.w - 160, 1);
    txt(ctx, '圣诞回忆礼盒 · 6 张照片', content.x + 80, content.y + 338, 12, 'rgba(206,222,211,0.6)', FONTS.sans, 400);
    txt(ctx, '¥ 6.90', content.x + content.w - 80, content.y + 340, 20, C.gold2, FONTS.serif, 600, 'right');
    ctx.restore();
    // Link note.
    txt(ctx, '专属链接已生成，也可以保存私密找回链接', content.x + content.w / 2, content.y + 370, 11, 'rgba(206,222,211,0.5)', FONTS.sans, 400, 'center');
    if (t > 32.8) {
      const lp = clamp((t - 32.8) / 0.4);
      ctx.save();
      ctx.globalAlpha = lp;
      txt(ctx, '保存私密找回链接', content.x + content.w / 2, content.y + 406, 12, 'rgba(242,207,135,0.7)', FONTS.sans, 400, 'center');
      ctx.restore();
    }
  }, { url: 'best-wishes.chaoswon.club / pay / success', badge: 'H5 · PAY' });
}

function linkPanel(ctx, t) {
  drawH5BG(ctx, t, { warm: 1.0, grid: 0.7, star: 0.8, snow: 0.4 });
  const rect = { x: 220, y: 92, w: 1480, h: 880 };
  drawBrowser(ctx, rect, t, 1, (bx, by, bw, bh) => {
    h5Page(ctx, { x: bx, y: by, w: bw, h: bh }, t, 0.55);
    const mw = 1040, mh = 680;
    const mx = bx + (bw - mw) / 2, my = by + 90;
    const p = clamp((t - 34.05) / 0.3);
    const content = modal(ctx, t, mx, my, mw, mh, {
      step: '06', title: '礼物链接已生成', alpha: clamp(p * 2), scale: lerp(1.1, 1, ease.outCubic(p)),
    });
    txt(ctx, '把这份礼物，发给想祝福的人', content.x + content.w / 2, content.y + 44, 15, 'rgba(206,222,211,0.68)', FONTS.sans, 400, 'center');
    // Link capsule.
    roundRect(ctx, content.x + 120, content.y + 86, 740, 54, 10);
    ctx.fillStyle = 'rgba(3,15,12,0.5)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(242,207,135,0.3)';
    ctx.stroke();
    txt(ctx, '🔒', content.x + 146, content.y + 120, 15, 'rgba(242,207,135,0.6)', FONTS.sans, 400);
    txt(ctx, 'best-wishes.chaoswon.club/g/8F3K2', content.x + 174, content.y + 121, 14, 'rgba(245,236,214,0.8)', FONTS.mono, 400);
    const copy = t > 34.7 && t < 35.2;
    button(ctx, t, content.x + 758, content.y + 96, 86, 34, copy ? '已复制' : '复制链接', { small: true, muted: !copy });
    if (copy) {
      burst(ctx, content.x + 930, content.y + 113, t, 18, 0.8);
      txt(ctx, '✓  已复制到剪贴板', content.x + content.w / 2, content.y + 176, 12, 'rgba(159,224,200,0.85)', FONTS.sans, 500, 'center');
    }
    // Action cards.
    const actions = [
      ['发送给小丽', '微信 / 复制链接发送', '↗'],
      ['打开已购礼盒', '用收礼人视角预览', '✦'],
    ];
    actions.forEach((a, i) => {
      const x = content.x + 120 + i * 390, y = content.y + 214;
      roundRect(ctx, x, y, 350, 86, 10);
      ctx.fillStyle = 'rgba(242,207,135,0.05)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(242,207,135,0.2)';
      ctx.stroke();
      txt(ctx, a[2], x + 28, y + 48, 20, C.gold, FONTS.serif, 500);
      txt(ctx, a[0], x + 64, y + 38, 18, C.text, FONTS.serif, 600);
      txt(ctx, a[1], x + 64, y + 62, 11, 'rgba(206,222,211,0.55)', FONTS.sans, 400);
    });
    const press = t > 35.55 && t < 35.9;
    button(ctx, t, content.x + 120, content.y + 340, 740, 54, '打开已购礼盒 · 切到收礼人视角', { pressed: press, icon: '✦' });
    if (press) burst(ctx, content.x + 490, content.y + 367, t, 30, 1);
    // Privacy.
    txt(ctx, '私密链接 · 仅收礼人可打开', content.x + content.w / 2, content.y + 430, 10, 'rgba(206,222,211,0.42)', FONTS.mono, 400, 'center');
    if (t > 36.0) {
      const op = clamp((t - 36.0) / 0.5);
      ctx.save();
      ctx.globalAlpha = op;
      txt(ctx, '收礼人视角', content.x + content.w / 2, content.y + 478, 22, C.gold2, FONTS.serif, 600, 'center');
      ctx.restore();
    }
  }, { url: 'best-wishes.chaoswon.club / gift / link', badge: 'H5 · LINK' });
}

function unbox(ctx, t) {
  drawH5BG(ctx, t, { warm: 1.2, grid: 0.35, star: 1.1, snow: 0.8 });
  const open = ease.outCubic(clamp((t - 39.6) / 0.9));
  const grow = clamp((t - 40.2) / 2.4);
  // Box first; the tree grows over it and swallows the lid.
  drawGiftBox(ctx, 980, 800, 300, -0.03, {
    t, alpha: smoothstep(38.05, 38.5, t), ribbon: clamp((t - 38.3) / 0.7), open, glow: 1.1, tag: t > 40.2, label: '给小丽',
  });
  // Light burst.
  if (t > 39.7) {
    const lp = clamp((t - 39.7) / 0.8);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 980, 720, 500, '#ffdca0', 0.16 * (1 - lp) + 0.05);
    ctx.restore();
  }
  // Tree over the box.
  drawTree(ctx, TREE, BRANCHES, {
    t, cx: 1000, baseY: 1050, height: 720, yaw: 0.32 + Math.sin(t * 0.2) * 0.04,
    progress: grow, mode: 'grow', origin: { x: 1000, y: 760 }, opacity: 0.95, glow: 1.0,
    ornaments: grow > 0.8 ? 1 : 0, ornamentStart: 42.8, ornamentStep: 0.25,
    star: smoothstep(42.2, 43.0, t), images: IMG,
  });
  // Hand.
  drawHand(ctx, HAND, {
    x: 360, y: 700, scale: 1.0, rot: -0.04, pose: 'open', t,
    alpha: smoothstep(38.5, 39.1, t) * (1 - smoothstep(45.2, 45.8, t)),
    label: 'OPEN_PALM', conf: 0.99, glow: 1.0, pinchGlow: 0,
    labelDX: 170, labelDY: 220,
  });
  // Copy.
  const tp = clamp((t - 38.2) / 0.6);
  ctx.save();
  ctx.globalAlpha = tp;
  txt(ctx, '你收到一份来自星星的礼物', 140, 190, 30, C.text, FONTS.serif, 600);
  txt(ctx, '来自 啊峰 · 给小丽', 142, 228, 13, 'rgba(231,204,142,0.75)', FONTS.sans, 400);
  ctx.restore();
  if (t > 40.2) {
    const hp = clamp((t - 40.2) / 0.6);
    ctx.save();
    ctx.globalAlpha = hp;
    spacedText(ctx, 'OPEN PALM  /  张掌绽放', 140, 292, 9, 'rgba(242,207,135,0.65)', 2.2, FONTS.mono, 500);
    ctx.restore();
  }
  if (t > 44.0) {
    const kp = clamp((t - 44.0) / 0.5);
    ctx.save();
    ctx.globalAlpha = kp;
    txt(ctx, '来自 啊峰', 140, 920, 16, 'rgba(245,236,214,0.72)', FONTS.serif, 400);
    txt(ctx, '给小丽', 140, 950, 24, C.gold2, FONTS.serif, 600);
    ctx.restore();
  }
  // Cut flash on the box opening.
  if (t > 39.8 && t < 40.4) {
    const p = clamp((t - 39.8) / 0.6);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 980, 700, 620, '#ffdf9e', 0.3 * (1 - p));
    drawStar(ctx, starSpr, 980, 700, 420 * (1 - p), t * 0.4, 0.7 * (1 - p));
    ctx.restore();
  }
}

function drawWish(ctx, t, alpha) {
  if (!WISH || alpha <= 0.001) return;
  const x = 1120, y = 330;
  drawWishParticles(ctx, WISH, t, 49.3, 2.2, x, y, { alpha: 0.95, scale: 0.95 });
  const dp = smoothstep(51.2, 51.9, t);
  if (dp > 0) {
    ctx.save();
    ctx.globalAlpha = alpha * dp;
    spacedText(ctx, '给小丽', x, 238, 14, 'rgba(240,212,151,0.85)', 5, FONTS.serif, 500, 'center');
    ctx.fillStyle = 'rgba(240,212,151,0.5)';
    ctx.fillRect(x - 28, 252, 56, 1);
    txt(ctx, '—— 啊峰', x + 380, 470, 15, 'rgba(241,229,204,0.7)', FONTS.serif, 400, 'right');
    ctx.restore();
  }
}

function gesture(ctx, t) {
  drawH5BG(ctx, t, { warm: 1.15, grid: 0.3, star: 1.15, snow: 0.9 });
  // Tree.
  drawTree(ctx, TREE, BRANCHES, {
    t, cx: 1000, baseY: 1080, height: 600, yaw: 0.3 + Math.sin(t * 0.2) * 0.03,
    progress: 1, mode: 'idle', opacity: 0.4, glow: 0.8, ornaments: 0, star: 0.65, images: IMG, showGround: false,
  });
  // Photo pluck sequence.
  const shots = [
    { t0: 46.3, key: 'handsLights', cap: '圣诞灯下，第一次牵你的手', rot: -0.015 },
    { t0: 48.3, key: 'rain', cap: '一起躲过雨的那条街', rot: 0.02 },
  ];
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i];
    const u = t - s.t0;
    if (u < -0.2 || u > 2.4) continue;
    const p = clamp(u / 0.45);
    const out = clamp((u - 1.55) / 0.45);
    const e = ease.outCubic(p);
    const x = lerp(1280, 900, e);
    const y = lerp(430, 500, e);
    const sc = lerp(0.2, 1, e) * lerp(1, 0.18, ease.inCubic(out));
    drawPrint(ctx, IMG[s.key], x, y, 500, 560, s.rot, {
      alpha: clamp(p * 2) * (1 - out), caption: s.cap, date: '12 / 24',
      scale: sc, glow: 0.9,
    });
    if (p > 0.2 && out < 0.2) burst(ctx, x, y + 40, t, 10, 0.3);
  }
  // Meteors.
  drawMeteors(ctx, MET, t, 1, IMG);
  // Wish.
  drawWish(ctx, t, 1);
  // Hand.
  const pinch1 = smoothstep(46.0, 46.25, t) * (1 - smoothstep(47.0, 47.25, t));
  const pinch2 = smoothstep(48.0, 48.25, t) * (1 - smoothstep(49.0, 49.25, t));
  const pinch = Math.max(pinch1, pinch2);
  const waveP = smoothstep(49.0, 49.4, t);
  drawHand(ctx, HAND, {
    x: 560, y: 620, scale: 1.0, rot: waveP > 0.5 ? -0.18 + Math.sin(t * 2.4) * 0.1 : -0.04,
    pose: waveP > 0.5 ? 'wave' : 'open', mix: waveP > 0.5 ? null : 'pinch', mixP: pinch,
    t, alpha: smoothstep(46.0, 46.4, t) * (1 - smoothstep(53.2, 53.8, t)),
    label: waveP > 0.5 ? 'WAVE' : pinch > 0.5 ? 'PINCH' : 'RELEASE',
    conf: 0.98, glow: 1.1, pinchGlow: pinch,
    labelDX: -180, labelDY: 220,
  });
  // A thread from the pinch to the photo.
  if (pinch > 0.1) {
    const hp = pinchPointInScreen({ x: 560, y: 620, scale: 1.0, rot: -0.04, pose: 'open', mix: 'pinch', mixP: pinch });
    ctx.save();
    ctx.globalAlpha = pinch * 0.55;
    ctx.strokeStyle = 'rgba(242,207,135,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(hp.x, hp.y);
    ctx.quadraticCurveTo(620, 560, 690, 520);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const u = (i / 12 + t * 0.4) % 1;
      const x = (1 - u) * (1 - u) * hp.x + 2 * (1 - u) * u * 620 + u * u * 690;
      const y = (1 - u) * (1 - u) * hp.y + 2 * (1 - u) * u * 560 + u * u * 520;
      drawSprite(ctx, goldSpr, x, y, 6, 0.35 * pinch);
    }
    ctx.restore();
  }
  // Big meteor at 53.
  if (t > 52.9 && t < 53.7) {
    const pp = clamp((t - 52.9) / 0.8);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 1300, 640, 520, '#ffdf9e', 0.2 * (1 - pp));
    drawStar(ctx, starSpr, 1300, 640, 360 * (1 - pp), t * 0.4, 0.6 * (1 - pp));
    ctx.restore();
  }
  // HUD copy.
  spacedText(ctx, waveP > 0.5 ? 'WAVE  /  挥手许愿' : 'PINCH  /  捏合翻照片', 130, 200, 9, 'rgba(242,207,135,0.7)', 2.2, FONTS.mono, 500);
  txt(ctx, waveP > 0.5 ? '向星空挥一挥手' : '轻轻一捏，摘下一段回忆', 130, 240, 24, C.text, FONTS.serif, 600);
}

function endCard(ctx, t) {
  drawH5BG(ctx, t, { warm: 0.9, grid: 0.25, star: 0.7, snow: 0.4 });
  const p = clamp((t - 54.05) / 0.5);
  ctx.save();
  ctx.globalAlpha = p;
  // Brand.
  spacedText(ctx, 'STARLIT GIFT  /  H5', 120, 170, 10, 'rgba(231,204,142,0.7)', 3, FONTS.mono, 500);
  slamText(ctx, '把祝福', 120, 300, 92, 54.1, t, C.text, 600);
  slamText(ctx, '点亮成一棵树', 120, 400, 92, 54.3, t, C.text, 600);
  const line = clamp((t - 54.6) / 0.5);
  ctx.fillStyle = C.gold;
  ctx.fillRect(122, 430, 70 * ease.outCubic(line), 2);
  txt(ctx, '做一份会发光的圣诞礼物', 122, 500, 28, 'rgba(245,236,214,0.9)', FONTS.serif, 500);
  txt(ctx, '圣诞回忆礼盒 · 最多 12 张照片 · 一段想说的话', 122, 536, 13, 'rgba(206,222,211,0.6)', FONTS.sans, 400);
  button(ctx, t, 120, 580, 230, 54, '立即制作', { icon: '→' });
  txt(ctx, 'best-wishes.chaoswon.club', 372, 614, 12, 'rgba(231,204,142,0.65)', FONTS.mono, 400);
  // Gift box and star.
  drawGiftBox(ctx, 1250, 520, 330, -0.03, { t, alpha: p, ribbon: 1, open: 0, glow: 1.0, tag: true, label: '给小丽' });
  const sp = clamp((t - 54.7) / 0.6);
  if (sp > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawSprite(ctx, goldSpr, 1254, 200, 220, 0.3 * sp);
    const r = 64 + 5 * Math.sin(t * 2);
    ctx.translate(1254, 200);
    ctx.rotate(Math.PI / 4 + Math.sin(t * 0.35) * 0.1);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      const rr = i % 2 ? r * 0.14 : r;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,245,220,0.9)';
    ctx.fill();
    ctx.restore();
  }
  // Photo strip.
  const ph = clamp((t - 55.0) / 0.6);
  if (ph > 0) {
    const keys = ['handsLights', 'rain', 'cozy'];
    keys.forEach((key, i) => {
      const x = 120 + i * 126, y = 760;
      const a = clamp(ph * 1.5 - i * 0.15);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(0, (1 - a) * 30);
      roundRect(ctx, x - 4, y - 4, 104, 112, 4);
      ctx.fillStyle = '#f7edd7';
      ctx.fill();
      spriteImage(ctx, IMG[key], x, y, 96, 104, 3);
      ctx.strokeStyle = 'rgba(183,141,72,0.4)';
      ctx.stroke();
      ctx.restore();
    });
    spacedText(ctx, 'DEMO PHOTOS  ·  PEXELS / UNSPLASH', W - 60, H - 34, 7, 'rgba(188,204,193,0.3)', 1.6, FONTS.mono, 400, 'right');
  }
  ctx.restore();
}

function drawScene(ctx, t) {
  if (t < 6) hero(ctx, t);
  else if (t < 12) guide(ctx, t);
  else if (t < 19) writeCard(ctx, t);
  else if (t < 26) photos(ctx, t);
  else if (t < 30.5) check(ctx, t);
  else if (t < 34) pay(ctx, t);
  else if (t < 38) linkPanel(ctx, t);
  else if (t < 46) unbox(ctx, t);
  else if (t < 54) gesture(ctx, t);
  else endCard(ctx, t);
}

window.DURATION = DURATION;
window.__ready = false;
window.__bootError = null;

function drawHudFrame(ctx, t) {
  drawH5HUD(ctx, t, smoothstep(0.6, 1.6, t) * (1 - smoothstep(58.8, 59.6, t)));
  drawFlowBar(ctx, t, smoothstep(0.8, 1.6, t) * (1 - smoothstep(58.6, 59.4, t)));
  const total = Math.floor(t * 30);
  const ff = String(total % 30).padStart(2, '0');
  const ss = String(Math.floor(t) % 60).padStart(2, '0');
  spacedText(ctx, `00:00:${ss}:${ff}`, W - 56, H - 48, 8.5, 'rgba(210,224,215,0.35)', 1.4, FONTS.mono, 400, 'right');
}

async function boot() {
  try {
    await loadAssets();
    await document.fonts.ready;
    WISH = makeWishParticles('愿你被温柔拥抱', { size: 100, step: 4, max: 3800, letterSpacing: 5 });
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

  const pulse = beatPulse(tt);
  const punch = sectionPunch(tt);
  const shake = punch * 7 + pulse * 1.2;
  cam(ctx, tt, { scale: 1 + 0.006 * pulse + 0.018 * punch, shake }, () => drawScene(ctx, tt));

  // Cut flashes + speed lines.
  for (let i = 0; i < CUTS.length; i++) {
    drawCutFlash(ctx, tt, CUTS[i], { strength: FLASH[i], dur: 0.34, color: '255,226,164' });
    drawSpeedLines(ctx, tt, CUTS[i], 1);
  }

  drawGrain(ctx, tt, 0.03);
  const vg = ctx.createRadialGradient(W * 0.5, H * 0.47, H * 0.34, W * 0.5, H * 0.5, H * 1.0);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.46)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  drawHudFrame(ctx, tt);

  const fadeIn = 1 - smoothstep(0, 0.5, tt);
  const fadeOut = smoothstep(59.2, 59.8, tt);
  if (fadeIn > 0) { ctx.fillStyle = `rgba(2,7,6,${fadeIn})`; ctx.fillRect(0, 0, W, H); }
  if (fadeOut > 0) { ctx.fillStyle = `rgba(2,7,6,${fadeOut})`; ctx.fillRect(0, 0, W, H); }
};

const canvas = document.getElementById('film');
if (canvas) {
  canvas.width = W;
  canvas.height = H;
  window.__ctx = canvas.getContext('2d', { alpha: false });
  boot();
}
