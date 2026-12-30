import {
  TAU, clamp, lerp, smoothstep, ease, mulberry32, hexA,
  makeGlowSprite, makeStarSprite, drawSprite, drawStar, circle, roundRect, spriteImage,
} from './util.js';

const TREE_SEED = 20261224;
const MAX_R = 0.94;

const COLORS = {
  gold: makeGlowSprite('rgba(255,226,157,1)', 'rgba(223,159,70,0.42)', 64),
  cream: makeGlowSprite('rgba(255,249,231,1)', 'rgba(255,218,150,0.36)', 64),
  green: makeGlowSprite('rgba(192,235,211,1)', 'rgba(91,160,132,0.4)', 64),
  amber: makeGlowSprite('rgba(255,190,120,1)', 'rgba(212,98,52,0.34)', 64),
};
const STAR = makeStarSprite('rgba(255,250,236,1)', 180);
const WHITE = makeGlowSprite('rgba(240,255,250,1)', 'rgba(160,220,205,0.4)', 64);

export function makeTree(count = 3600) {
  const rnd = mulberry32(TREE_SEED);
  const points = [];
  const palette = [
    ['gold', 0.58], ['cream', 0.2], ['green', 0.13], ['amber', 0.09],
  ];
  function pickColor() {
    const r = rnd();
    let acc = 0;
    for (const [c, w] of palette) { acc += w; if (r <= acc) return c; }
    return 'gold';
  }
  for (let i = 0; i < count; i++) {
    const h = Math.pow(rnd(), 1.28);
    const tierF = (h * 4.6) % 1;
    const bulge = 0.78 + 0.22 * Math.sin(tierF * Math.PI);
    const branch = Math.floor(rnd() * 15) / 15;
    const angle = branch * TAU + h * 3.6 + (rnd() - 0.5) * 0.32;
    const rad = Math.pow(1 - h, 0.92) * MAX_R * bulge * (0.3 + 0.7 * Math.pow(rnd(), 0.42));
    points.push({
      x: Math.cos(angle) * rad,
      z: Math.sin(angle) * rad,
      y: -h,
      h,
      size: 2.2 + rnd() * 3.4 + (rnd() > 0.94 ? 3 : 0),
      color: pickColor(),
      phase: rnd() * TAU,
      twinkle: 0.6 + rnd() * 1.8,
      depth: 0.5 + rnd() * 0.5,
    });
  }
  // Garland helixes: a little brighter, so the tree reads as strings of light.
  for (let s = 0; s < 3; s++) {
    for (let i = 0; i < 86; i++) {
      const h = 0.04 + i / 86 * 0.82;
      const angle = s * 2.1 + h * TAU * 4.4 + 0.6;
      const rad = (1 - h) * MAX_R * 0.93;
      points.push({
        x: Math.cos(angle) * rad, z: Math.sin(angle) * rad, y: -h, h,
        size: 3.4 + rnd() * 2.4, color: rnd() > 0.18 ? 'cream' : 'gold',
        phase: rnd() * TAU, twinkle: 2.2 + rnd(), depth: 1,
      });
    }
  }
  // Snow / frost caught in the branches.
  for (let i = 0; i < 140; i++) {
    const h = Math.pow(rnd(), 1.1);
    const angle = rnd() * TAU;
    const rad = (1 - h) * MAX_R * (0.55 + rnd() * 0.45);
    points.push({
      x: Math.cos(angle) * rad, z: Math.sin(angle) * rad, y: -h, h,
      size: 2 + rnd() * 2.6, color: 'white',
      phase: rnd() * TAU, twinkle: 0.8 + rnd(), depth: 0.8,
    });
  }
  return points;
}

export function makeBranchLines() {
  const rnd = mulberry32(5150);
  const out = [];
  for (let i = 0; i < 54; i++) {
    const h0 = 0.03 + (i % 9) * 0.095 + rnd() * 0.045;
    const angle = (i / 54) * TAU * 3.1 + rnd() * 0.8;
    out.push({ h0, angle, len: 0.6 + rnd() * 0.38, droop: 0.02 + rnd() * 0.05 });
  }
  return out;
}

function projectPoint(p, o, yaw) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const x = p.x * cos - p.z * sin;
  const z = p.x * sin + p.z * cos;
  const persp = 1 / (1 + z * (o.persp ?? 0.26));
  return {
    x: o.cx + x * o.height * 0.42 * persp,
    y: o.baseY + p.y * o.height * persp,
    s: persp,
  };
}

export function treeOrnamentPos(h, angle, o) {
  const rad = (1 - h) * MAX_R * 0.9;
  const p = { x: Math.cos(angle) * rad, z: Math.sin(angle) * rad, y: -h };
  return projectPoint(p, o, o.yaw || 0);
}

const ORNAMENTS = [
  { h: 0.22, a: 0.5, img: 'heart', rot: -0.1, size: 0.9 },
  { h: 0.34, a: 2.2, img: 'rain', rot: 0.09, size: 1.02 },
  { h: 0.47, a: 4.2, img: 'cozy', rot: -0.07, size: 0.94 },
  { h: 0.6, a: 1.2, img: 'cafe', rot: 0.1, size: 0.86 },
  { h: 0.71, a: 3.6, img: 'festive', rot: -0.05, size: 0.8 },
];

export function drawTree(ctx, tree, branches, opts) {
  const {
    t = 0, cx = 960, baseY = 940, height = 780, yaw = 0.35,
    progress = 1, mode = 'idle', origin = { x: cx, y: baseY }, target = { x: cx, y: baseY - height * 0.55 },
    opacity = 1, glow = 1, ornaments = 0, ornamentStart = 9.1, ornamentStep = 0.42,
    star = 1, scale = 1, showGround = true,
  } = opts;
  if (opacity <= 0.001) return;
  const o = { cx, baseY, height, yaw, persp: 0.26 };

  ctx.save();
  ctx.globalAlpha = opacity;

  // Warm halo behind the tree.
  const halo = ctx.createRadialGradient(cx, baseY - height * 0.42, height * 0.05, cx, baseY - height * 0.42, height * 0.72);
  halo.addColorStop(0, hexA('#e8b45c', 0.16 * glow));
  halo.addColorStop(0.42, hexA('#4f8e77', 0.075 * glow));
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(cx - height, baseY - height * 1.35, height * 2, height * 1.7);

  if (showGround && mode === 'idle') {
    const g = ctx.createRadialGradient(cx, baseY + 6, 0, cx, baseY + 6, height * 0.45);
    g.addColorStop(0, hexA('#f0c777', 0.12 * glow));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 10, height * 0.44, 44, 0, 0, TAU);
    ctx.fill();
  }

  // Branch structure.
  ctx.save();
  ctx.strokeStyle = hexA('#f0cd85', 0.085 * glow);
  ctx.lineWidth = 1;
  for (const b of branches) {
    const a0 = b.angle;
    const rad = (1 - b.h0) * MAX_R * b.len;
    const p0 = projectPoint({ x: Math.cos(a0) * 0.03, z: Math.sin(a0) * 0.03, y: -b.h0 }, o, yaw);
    const p1 = projectPoint({ x: Math.cos(a0) * rad, z: Math.sin(a0) * rad, y: -b.h0 + b.droop }, o, yaw);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.quadraticCurveTo(lerp(p0.x, p1.x, 0.65), lerp(p0.y, p1.y, 0.2), p1.x, p1.y);
    ctx.stroke();
  }
  ctx.restore();

  // Particle needles.
  const grow = mode === 'grow';
  const collapse = mode === 'collapse';
  for (let i = 0; i < tree.length; i++) {
    const p = tree[i];
    const q = projectPoint(p, o, yaw);
    let px = q.x, py = q.y, a = 1;
    if (grow) {
      const delay = p.h * 0.43 + (p.color === 'white' ? 0.08 : 0);
      const rv = clamp((progress * 1.08 - delay) / 0.58);
      if (rv <= 0) continue;
      const e = ease.outCubic(rv);
      // Sprout from the base of the tree so the silhouette is always a cone.
      const sx = o.cx + Math.sin(p.phase) * (30 + 16 * p.h);
      const sy = o.baseY + (p.phase * 19 % 22) - 6;
      px = lerp(sx, q.x, e);
      py = lerp(sy, q.y, e) - Math.sin(e * Math.PI) * (16 + 18 * (1 - p.h));
      a = clamp(rv * 1.5);
    } else if (collapse) {
      const delay = (1 - p.h) * 0.18 + p.depth * 0.05;
      const rv = clamp((progress * 1.12 - delay) / 0.82);
      if (rv >= 1) continue;
      const e = ease.inCubic(rv);
      const ang = p.phase + rv * 5.2;
      const tx = target.x + Math.cos(ang) * (24 + rv * 120);
      const ty = target.y + Math.sin(ang) * (18 + rv * 90);
      px = lerp(q.x, tx, e);
      py = lerp(q.y, ty, e) - Math.sin(e * Math.PI) * (70 + 70 * p.h);
      a = 1 - rv;
    }
    let al = (0.34 + 0.44 * (0.5 + 0.5 * Math.sin(t * p.twinkle + p.phase))) * a;
    al *= 0.55 + 0.45 * p.depth;
    if (p.color === 'white') al *= 0.6;
    const spr = p.color === 'white' ? WHITE : COLORS[p.color];
    const sz = p.size * (0.8 + 0.25 * q.s) * scale;
    drawSprite(ctx, spr, px, py, sz * 5.2, clamp(al) * opacity);
  }

  // A few bright stars pinned to the tree.
  const rnd = mulberry32(909);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 24; i++) {
    const p = tree[Math.floor(rnd() * tree.length)];
    const q = projectPoint(p, o, yaw);
    const tw = 0.5 + 0.5 * Math.sin(t * 2.2 + i * 1.7);
    drawStar(ctx, STAR, q.x, q.y, 18 + 20 * tw, i * 0.4, 0.5 + 0.4 * tw);
  }
  ctx.restore();

  // Star on top.
  if (star > 0.01) {
    const top = projectPoint({ x: 0, z: 0, y: -1.045 }, o, yaw);
    const pulse = 0.85 + 0.15 * Math.sin(t * 2.4);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(top.x, top.y, 0, top.x, top.y, 180);
    g.addColorStop(0, hexA('#ffe9ae', 0.5 * star));
    g.addColorStop(0.35, hexA('#f2c46c', 0.14 * star));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(top.x, top.y, 180, 0, TAU);
    ctx.fill();
    drawStar(ctx, STAR, top.x, top.y, (150 + 20 * pulse) * star, t * 0.25, star);
    drawSprite(ctx, COLORS.cream, top.x, top.y, 28, star);
    ctx.restore();
  }

  // Hanging photo ornaments.
  if (ornaments > 0) {
    for (let i = 0; i < ORNAMENTS.length; i++) {
      const oo = ORNAMENTS[i];
      const start = ornamentStart + i * ornamentStep;
      const p = clamp((t - start) / 0.7);
      if (p <= 0) continue;
      const e = ease.outBack(clamp(p));
      const q = treeOrnamentPos(oo.h, oo.a + yaw * 0.2, o);
      const w = 86 * oo.size * e;
      const h = 104 * oo.size * e;
      if (w < 2) continue;
      const bob = Math.sin(t * 1.2 + i * 1.3) * 3;
      const xx = q.x, yy = q.y + bob;
      ctx.save();
      ctx.globalAlpha = clamp(p) * opacity;
      ctx.strokeStyle = hexA('#f6d795', 0.35);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(xx, yy - h * 0.5 - 46);
      ctx.quadraticCurveTo(xx + 3, yy - h * 0.5 - 20, xx, yy - h * 0.5);
      ctx.stroke();
      ctx.fillStyle = '#0b2621';
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 18;
      ctx.fillRect(xx - w / 2 - 4, yy - h / 2 - 4, w + 8, h + 8);
      ctx.shadowBlur = 0;
      spriteImage(ctx, opts.images[oo.img], xx - w / 2, yy - h / 2, w, h, 2);
      ctx.strokeStyle = hexA('#f7dfa8', 0.6);
      ctx.lineWidth = 1.2;
      ctx.strokeRect(xx - w / 2 - 3, yy - h / 2 - 3, w + 6, h + 6);
      ctx.restore();
    }
  }

  ctx.restore();
}
