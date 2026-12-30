// The product's own particle tree, in 3D: 2100 spiral points, additive dots,
// polaroid cards hanging on the branches, a five-point star, and a perspective camera
// that can dolly, orbit and tilt with the beat.
import { TAU, clamp, lerp, smoothstep, ease, mulberry32, makeGlowSprite, drawSprite, hexA } from '../util.js';

export const TREE_N = 2100;
export const TREE_H = 5.9;
export const STAR_Y = 6.15;

const PALETTE = ['#f4c56b', '#9de1c5', '#ed9387', '#f7ead1'];
const DOT = PALETTE.map((c) => makeGlowSprite(hexA(c, 1), hexA(c, 0.46), 32));

export function makeTree(seed = 20261224, n = TREE_N) {
  const rnd = mulberry32(seed);
  const base = new Float32Array(n * 3);
  const cloud = new Float32Array(n * 3);
  const col = new Uint8Array(n);
  const order = new Float32Array(n);
  const phase = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const y = t * TREE_H;
    const radius = (1 - t) * 2.35 + 0.1;
    const angle = t * Math.PI * 36 + rnd() * 0.7;
    const wobble = (rnd() - 0.5) * 0.25;
    base[i * 3] = Math.cos(angle) * (radius + wobble);
    base[i * 3 + 1] = y;
    base[i * 3 + 2] = Math.sin(angle) * (radius + wobble);
    const spread = 1 + rnd() * 2.5;
    cloud[i * 3] = (rnd() - 0.5) * 7.2 * spread;
    cloud[i * 3 + 1] = (rnd() - 0.5) * 5.6 * spread + 2.4;
    cloud[i * 3 + 2] = (rnd() - 0.5) * 4.8 * spread;
    col[i] = Math.floor(rnd() * 4);
    order[i] = rnd();
    phase[i] = rnd() * TAU;
  }
  return { n, base, cloud, col, order, phase };
}

export function makeCam() {
  return { px: 0, py: 3.6, pz: 17, tx: 0, ty: 3.0, tz: 0, fov: 34, roll: 0 };
}

export function camBasis(cam, W, H) {
  let fx = cam.tx - cam.px, fy = cam.ty - cam.py, fz = cam.tz - cam.pz;
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl; fy /= fl; fz /= fl;
  // right = normalize(cross(forward, worldUp))
  let rx = -fz, ry = 0, rz = fx;
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl; ry /= rl; rz /= rl;
  // up = cross(right, forward)
  const ux = ry * fz - rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy - ry * fx;
  const focal = 1 / Math.tan((cam.fov * Math.PI) / 360);
  return { cam, fx, fy, fz, rx, ry, rz, ux, uy, uz, focal, W, H };
}

export function project(b, x, y, z) {
  const c = b.cam;
  const dx = x - c.px, dy = y - c.py, dz = z - c.pz;
  const zc = dx * b.fx + dy * b.fy + dz * b.fz;
  if (zc < 0.35) return null;
  const xc = dx * b.rx + dy * b.ry + dz * b.rz;
  const yc = dx * b.ux + dy * b.uy + dz * b.uz;
  const scale = (b.H * 0.5 * b.focal) / zc;
  return { x: b.W * 0.5 + xc * scale, y: b.H * 0.5 - yc * scale, z: zc, scale };
}

const rotY = (x, z, a) => {
  const c = Math.cos(a), s = Math.sin(a);
  return [x * c - z * s, x * s + z * c];
};

/* ── particle tree ───────────────────────────────────────────────────────── */

export function renderTree(ctx, tree, cam, W, H, o = {}) {
  const {
    t = 0, yaw = 0, mix = 0, mixJitter = 0, alpha = 1, glow = 1,
    pixel = 0.028, warm = 1, swirl = 0, groupY = 0, tilt = 0, collapse = 0, cloudScale = 1,
  } = o;
  if (alpha <= 0.002) return;
  const b = camBasis(cam, W, H);
  const bx = Math.cos(yaw), bz = Math.sin(yaw);
  const cosT = Math.cos(tilt), sinT = Math.sin(tilt);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < tree.n; i++) {
    const k = i * 3;
    let px = tree.base[k], py = tree.base[k + 1], pz = tree.base[k + 2];
    if (mix > 0.0005) {
      const m = clamp(mix + (tree.order[i] - 0.5) * mixJitter);
      let cx = tree.cloud[k] * cloudScale, cy = tree.cloud[k + 1] * cloudScale, cz = tree.cloud[k + 2] * cloudScale;
      if (swirl > 0.001) {
        const r = Math.hypot(cx, cz);
        const a = swirl * (1.6 - r * 0.08);
        const [sx, sz] = rotY(cx, cz, a);
        cx = sx; cz = sz;
      }
      px = lerp(px, cx, m);
      py = lerp(py, cy, m);
      pz = lerp(pz, cz, m);
    }
    // product wave
    const wave = Math.sin(t * 1.5 + i * 0.013) * (0.012 + mix * 0.02);
    px += wave; py += wave * 0.6; pz += wave;
    if (collapse > 0.001) {
      const cd = clamp(collapse * 1.25 - tree.order[i] * 0.25);
      px = lerp(px, 0, cd);
      py = lerp(py, STAR_Y, cd);
      pz = lerp(pz, 0, cd);
    }
    // group rotation
    let x = px * bx - pz * bz;
    let z = px * bz + pz * bx;
    let y = py + groupY;
    if (tilt) {
      const y2 = y * cosT - z * sinT;
      const z2 = y * sinT + z * cosT;
      y = y2; z = z2;
    }
    const pr = project(b, x, y, z);
    if (!pr) continue;
    const tw = 0.72 + 0.28 * Math.sin(t * 2.2 + tree.phase[i]);
    const size = clamp(pixel * pr.scale, 1.8, 30);
    const a = alpha * glow * tw * clamp(1.5 - pr.z / 34, 0.25, 1);
    drawSprite(ctx, DOT[tree.col[i]], pr.x, pr.y, size * 3.6, a * 0.42);
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.fillStyle = PALETTE[tree.col[i]];
    const core = Math.max(1.5, size * 0.72);
    ctx.fillRect(pr.x - core / 2, pr.y - core / 2, core, core);
  }
  ctx.restore();
}

/* ── hanging polaroid cards ──────────────────────────────────────────────── */

export function makeCards(textures) {
  const n = textures.length;
  return textures.map((tex, i) => {
    // a spiral of cards: each one a little higher and further round the tree
    const angle = -0.55 + (i * Math.PI * 2) / Math.max(1, n) * 0.92;
    const y = 1.05 + (i / Math.max(1, n - 1)) * 3.05 + (i % 2) * 0.12;
    const radius = (1 - y / 6) * 2.2 + 0.5;
    return { tex, angle, y, radius, rotY: angle * 0.55, i };
  });
}

function texQuad(ctx, img, p0, p1, p2, p3, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const tri = (a, b2, c, u0, v0, u1, v1, u2, v2) => {
    const den = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0);
    if (Math.abs(den) < 1e-6) return;
    const A = ((b2.x - a.x) * (v2 - v0) - (c.x - a.x) * (v1 - v0)) / den;
    const B = ((b2.y - a.y) * (v2 - v0) - (c.y - a.y) * (v1 - v0)) / den;
    const C = ((c.x - a.x) * (u1 - u0) - (b2.x - a.x) * (u2 - u0)) / den;
    const D = ((c.y - a.y) * (u1 - u0) - (b2.y - a.y) * (u2 - u0)) / den;
    const E = a.x - A * u0 - C * v0;
    const F = a.y - B * u0 - D * v0;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b2.x, b2.y); ctx.lineTo(c.x, c.y);
    ctx.closePath();
    ctx.clip();
    ctx.setTransform(A, B, C, D, E, F);
    ctx.drawImage(img, 0, 0, 1, 1);
    ctx.restore();
  };
  tri(p0, p1, p2, 0, 0, 1, 0, 1, 1);
  tri(p0, p2, p3, 0, 0, 1, 1, 0, 1);
  ctx.restore();
}

export function renderCards(ctx, cards, cam, W, H, o = {}) {
  const {
    t = 0, yaw = 0, alpha = 1, bloom = 0, groupY = 0, tilt = 0,
    offset = null, highlight = -1,
  } = o;
  if (alpha <= 0.002 || !cards.length) return;
  const b = camBasis(cam, W, H);
  const sway = Math.sin(t * 0.35) * 0.08;
  const items = [];
  for (const c of cards) {
    const a = c.angle + yaw + sway;
    const rad = c.radius + bloom * (1.5 + c.i * 0.4);
    let x = Math.sin(a) * rad;
    let z = Math.cos(a) * rad;
    let y = c.y + bloom * (0.5 + c.i * 0.2) + Math.sin(t * 0.9 + c.i) * 0.02;
    const off = offset ? offset[c.i] : null;
    if (off) { x += off[0]; y += off[1]; z += off[2]; }
    if (tilt) {
      const y2 = y * Math.cos(tilt) - z * Math.sin(tilt);
      z = y * Math.sin(tilt) + z * Math.cos(tilt);
      y = y2;
    }
    y += groupY;
    const pr = project(b, x, y, z);
    if (!pr) continue;
    items.push({ c, pr, a, x, y, z, sx: Math.cos(a), sz: Math.sin(a) });
  }
  items.sort((p, q) => q.pr.z - p.pr.z);
  for (const item of items) {
    const { c } = item;
    const hw = 0.46, hh = 0.56;
    const rY = c.rotY + yaw + sway;
    const cs = Math.cos(rY), sn = Math.sin(rY);
    const corners = [[-hw, hh], [hw, hh], [hw, -hh], [-hw, -hh]].map(([u, v]) => project(
      b, item.x + u * cs, item.y + v, item.z - u * sn,
    ));
    if (corners.some((p) => !p)) continue;
    const dim = highlight < 0 ? 1 : (c.i === highlight ? 1 : 0.35);
    // a soft drop shadow keeps the cards readable against the dots
    ctx.save();
    ctx.globalAlpha = alpha * dim * 0.5;
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y + 8);
    ctx.lineTo(corners[1].x, corners[1].y + 8);
    ctx.lineTo(corners[2].x, corners[2].y + 8);
    ctx.lineTo(corners[3].x, corners[3].y + 8);
    ctx.closePath();
    ctx.fillStyle = 'rgba(2,10,8,0.5)';
    ctx.fill();
    ctx.restore();
    texQuad(ctx, c.tex, corners[0], corners[1], corners[2], corners[3], alpha * dim);
  }
}

/* ── the star on top ─────────────────────────────────────────────────────── */

const STAR_SPR = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.translate(128, 128);
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 62 : 28;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath();
  g.fillStyle = '#ffd98f';
  g.fill();
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 34 : 15;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath();
  g.fillStyle = 'rgba(255,248,224,0.85)';
  g.fill();
  g.globalCompositeOperation = 'lighter';
  const glow = g.createRadialGradient(0, 0, 4, 0, 0, 126);
  glow.addColorStop(0, 'rgba(255,236,178,0.9)');
  glow.addColorStop(0.35, 'rgba(244,197,107,0.22)');
  glow.addColorStop(1, 'rgba(244,197,107,0)');
  g.fillStyle = glow;
  g.fillRect(-128, -128, 256, 256);
  return c;
})();

export function renderStar(ctx, cam, W, H, o = {}) {
  const { t = 0, yaw = 0, alpha = 1, groupY = 0, scale = 1, roll = 0.18 } = o;
  if (alpha <= 0.002) return;
  const b = camBasis(cam, W, H);
  const p = project(b, 0, STAR_Y + groupY, 0);
  if (!p) return;
  const size = 1.05 * p.scale * scale;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  const halo = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, size * 0.85);
  halo.addColorStop(0, 'rgba(255,246,214,0.9)');
  halo.addColorStop(0.28, 'rgba(244,197,107,0.34)');
  halo.addColorStop(1, 'rgba(244,197,107,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(p.x - size, p.y - size, size * 2, size * 2);
  ctx.translate(p.x, p.y);
  ctx.rotate(roll + Math.sin(t * 1.8) * 0.2 + Math.sin(yaw) * 0.1);
  const pulse = 1 + Math.sin(t * 2.4) * 0.08;
  ctx.scale(pulse, pulse);
  ctx.drawImage(STAR_SPR, -size / 2, -size / 2, size, size);
  ctx.restore();
}