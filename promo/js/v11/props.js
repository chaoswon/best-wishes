// Props drawn from the product's own artwork: the polaroid texture, the CSS gift box
// rebuilt as canvas polygons, the dashed orbit ring, the keepsake paper, the meteor
// streaks and the small phone used in the "make one" beat.
import { TAU, clamp, lerp, smoothstep, ease, mulberry32, hexA, roundRect, makeGlowSprite, makeStarSprite, drawSprite } from '../util.js';
import { F, C } from '../v9/atoms.js';
import { drawHand, createHand } from '../hand.js';

const HAND = createHand();

/* ── polaroid card texture (same 360x440 canvas as the product) ──────────── */
export function makeCardTexture(img) {
  const c = document.createElement('canvas');
  c.width = 360; c.height = 440;
  const g = c.getContext('2d');
  g.fillStyle = '#f3e9d2'; g.fillRect(0, 0, 360, 440);
  g.fillStyle = '#153b37'; g.fillRect(20, 20, 320, 350);
  if (img) {
    const scale = Math.max(320 / img.width, 350 / img.height);
    const w = img.width * scale, h = img.height * scale;
    g.save(); g.beginPath(); g.rect(20, 20, 320, 350); g.clip();
    g.drawImage(img, 180 - w / 2, 195 - h / 2, w, h); g.restore();
  } else {
    g.fillStyle = '#9dcfb8'; g.font = '84px Georgia'; g.textAlign = 'center';
    g.fillText('✦', 180, 235);
    g.fillStyle = '#d7e8dc'; g.font = '16px sans-serif';
    g.fillText('YOUR MEMORY HERE', 180, 300);
  }
  g.fillStyle = '#153b37'; g.font = '17px Georgia'; g.textAlign = 'center';
  g.fillText('with a little starlight', 180, 406);
  return c;
}

/* ── gift box, rebuilt from src/unboxing.css polygons ────────────────────── */
function poly(ctx, pts, unit, ox, oy, fill, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    const px = ox + (x / 100) * unit, py = oy + (y / 100) * unit;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

export const PARCEL = {
  front: [[7, 43], [59, 52], [59, 95], [7, 82]],
  side: [[59, 52], [93, 36], [93, 77], [59, 95]],
  inside: [[7, 43], [42, 26], [93, 36], [59, 54]],
  lidFace: [[4, 38], [59, 49], [59, 58], [4, 46]],
  lidSide: [[59, 49], [96, 32], [96, 40], [59, 58]],
  lidTop: [[4, 38], [42, 20], [96, 32], [59, 49]],
};

function goldGrad(ctx, x0, y0, x1, y1, light = 1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#80501d');
  g.addColorStop(0.22, light > 0.8 ? '#e2bd76' : '#d7ae63');
  g.addColorStop(0.41, light > 0.8 ? '#fff2cd' : '#f8e8bb');
  g.addColorStop(0.65, '#af7d39');
  g.addColorStop(0.91, '#efcd88');
  g.addColorStop(1, '#876029');
  return g;
}

function bowLoop(ctx, x, y, w, h, rot, flip, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (flip) ctx.scale(-1, 1);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(w * 0.15, -h * 0.95, w * 0.92, -h * 0.86, w, -h * 0.28);
  ctx.bezierCurveTo(w * 1.05, h * 0.12, w * 0.5, h * 0.34, 0, 0);
  ctx.closePath();
  ctx.fillStyle = goldGrad(ctx, 0, -h, w, h * 0.2);
  ctx.fill();
  ctx.shadowColor = 'rgba(0,0,0,0)';
  ctx.strokeStyle = 'rgba(94,57,22,0.5)';
  ctx.lineWidth = Math.max(1, w * 0.02);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w * 0.12, -h * 0.04);
  ctx.bezierCurveTo(w * 0.3, -h * 0.55, w * 0.72, -h * 0.55, w * 0.86, -h * 0.24);
  ctx.strokeStyle = 'rgba(64,41,15,0.55)';
  ctx.lineWidth = Math.max(1.5, w * 0.06);
  ctx.stroke();
  ctx.restore();
}

export function drawParcel(ctx, cx, cy, size, rot = 0, o = {}) {
  const { open = 0, tagAlpha = 1, alpha = 1, glow = 0, wobble = 0 } = o;
  if (alpha <= 0.003) return;
  const u = size;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy + Math.sin(wobble) * u * 0.012);
  ctx.rotate(rot + Math.sin(wobble) * 0.01);
  ctx.translate(-u / 2, -u / 2);

  // floor shadow
  const sh = ctx.createRadialGradient(u * 0.5, u * 0.93, 2, u * 0.5, u * 0.93, u * 0.42);
  sh.addColorStop(0, 'rgba(6,14,18,0.55)');
  sh.addColorStop(1, 'rgba(6,14,18,0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(u * 0.5, u * 0.94, u * 0.4, u * 0.075, 0, 0, TAU);
  ctx.fill();

  if (glow > 0) {
    const gl = ctx.createRadialGradient(u * 0.5, u * 0.5, u * 0.05, u * 0.5, u * 0.5, u * 0.7);
    gl.addColorStop(0, hexA('#ffdf9e', 0.3 * glow));
    gl.addColorStop(1, 'rgba(255,223,158,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(-u * 0.2, -u * 0.2, u * 1.4, u * 1.4);
  }

  // parcel body
  poly(ctx, PARCEL.front, u, 0, 0, (() => {
    const g = ctx.createLinearGradient(0, u * 0.43, u * 0.6, u * 0.95);
    g.addColorStop(0, '#266e56'); g.addColorStop(1, '#15332e');
    return g;
  })());
  poly(ctx, PARCEL.side, u, 0, 0, (() => {
    const g = ctx.createLinearGradient(u * 0.59, 0, u * 0.93, 0);
    g.addColorStop(0, '#184337'); g.addColorStop(1, '#08261e');
    return g;
  })());
  poly(ctx, PARCEL.inside, u, 0, 0, (() => {
    const g = ctx.createRadialGradient(u * 0.52, u * 0.4, 2, u * 0.52, u * 0.4, u * 0.42);
    g.addColorStop(0, '#ffedac'); g.addColorStop(0.12, '#d5ab58');
    g.addColorStop(0.32, '#375140'); g.addColorStop(0.55, '#11372b');
    return g;
  })(), 1);

  // gold ribbon across the parcel
  ctx.save();
  ctx.globalAlpha *= 0.95;
  poly(ctx, [[30, 46.2], [38.4, 47.6], [38.4, 88.6], [30, 84.8]], u, 0, 0, goldGrad(ctx, u * 0.3, 0, u * 0.39, 0, 0.7));
  poly(ctx, [[79.5, 42.2], [86.6, 39.4], [86.6, 78.6], [79.5, 81.8]], u, 0, 0, goldGrad(ctx, u * 0.8, 0, u * 0.87, 0, 0.55));
  ctx.restore();

  // tag
  if (tagAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha *= tagAlpha;
    ctx.translate(u * 0.44, u * 0.56);
    ctx.rotate(-0.21);
    const tw = u * 0.15, th = u * 0.19;
    const tg = ctx.createLinearGradient(-tw / 2, -th / 2, tw / 2, th / 2);
    tg.addColorStop(0, '#fbefd5'); tg.addColorStop(1, '#d5bb8c');
    ctx.fillStyle = tg;
    ctx.fillRect(-tw / 2, -th / 2, tw, th);
    ctx.fillStyle = '#715b39';
    ctx.font = `${u * 0.075}px Georgia`;
    ctx.textAlign = 'center';
    ctx.fillText('✦', 0, th * 0.22);
    ctx.restore();
  }

  // lid group lifts and rotates away from the body
  const lift = open;
  ctx.save();
  ctx.translate(u * (0.06 * lift), u * (-0.53 * lift));
  ctx.rotate(-0.28 * lift);
  ctx.globalAlpha *= (1 - Math.max(0, (lift - 0.62) / 0.38));
  poly(ctx, PARCEL.lidFace, u, 0, 0, (() => {
    const g = ctx.createLinearGradient(0, u * 0.38, 0, u * 0.58);
    g.addColorStop(0, '#54a582'); g.addColorStop(1, '#235342');
    return g;
  })());
  poly(ctx, PARCEL.lidSide, u, 0, 0, (() => {
    const g = ctx.createLinearGradient(u * 0.59, 0, u * 0.96, 0);
    g.addColorStop(0, '#285342'); g.addColorStop(1, '#173f30');
    return g;
  })());
  poly(ctx, PARCEL.lidTop, u, 0, 0, (() => {
    const g = ctx.createLinearGradient(u * 0.4, u * 0.2, u * 0.9, u * 0.5);
    g.addColorStop(0, '#387c62'); g.addColorStop(1, '#265442');
    return g;
  })());
  poly(ctx, [[26, 34.4], [47.5, 24.6], [52, 26.4], [30.5, 36.2]], u, 0, 0, goldGrad(ctx, u * 0.3, u * 0.25, u * 0.5, 0, 0.8));
  // bow
  bowLoop(ctx, u * 0.44, u * 0.31, u * 0.26, u * 0.2, 0.24, false, 1 - Math.max(0, (lift - 0.25) / 0.5));
  bowLoop(ctx, u * 0.53, u * 0.29, u * 0.24, u * 0.19, -0.42, true, 1 - Math.max(0, (lift - 0.25) / 0.5));
  ctx.beginPath();
  ctx.ellipse(u * 0.49, u * 0.325, u * 0.05, u * 0.045, -0.24, 0, TAU);
  ctx.fillStyle = goldGrad(ctx, u * 0.44, u * 0.28, u * 0.54, u * 0.37);
  ctx.fill();
  ctx.restore();

  // light escaping from the open lid
  if (open > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(u * 0.5, u * 0.45, 2, u * 0.5, u * 0.45, u * 0.55);
    g.addColorStop(0, hexA('#fff0c4', 0.85 * Math.min(1, open * 1.6)));
    g.addColorStop(0.35, hexA('#f4c56b', 0.28 * open));
    g.addColorStop(1, 'rgba(244,197,107,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, u, u);
    ctx.restore();
  }
  ctx.restore();
}

export function drawDial(ctx, cx, cy, r, alpha = 1, rot = -0.3) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.strokeStyle = 'rgba(224,189,120,0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(227,199,138,0.3)';
  ctx.setLineDash([6, 9]);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.93, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, 0, r * 1.13, r * 0.6, 0.2, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  for (const [sx, sy, ph] of [[0, -r, 0], [0, r, 1.6]]) {
    ctx.save();
    ctx.globalAlpha *= alpha * (0.7 + 0.3 * Math.sin(ph));
    ctx.fillStyle = '#ffe8ac';
    ctx.font = `${r * 0.1}px Georgia`;
    ctx.textAlign = 'center';
    ctx.fillText('✧', cx + sx, cy + sy);
    ctx.restore();
  }
}

/* ── meteors: same trajectories as src/meteor-shower.js ──────────────────── */
const M_COLORS = [[255, 192, 103], [169, 213, 255], [255, 224, 164]];

export function makeMeteors(seed, count = 46) {
  const rnd = mulberry32(seed);
  const between = (a, b) => a + rnd() * (b - a);
  const list = [];
  for (let i = 0; i < count; i++) {
    const lead = i === 0 || i === 13 || i === 27;
    const depth = lead ? 1.7 : between(0.12, 1);
    list.push({
      birth: i * 0.16,
      depth,
      x: lead ? 0.54 : between(0.06, 0.96),
      y: lead ? 0.36 : between(0.08, 0.82),
      angle: between(0.46, 0.64),
      speed: between(0.37, 0.55) + depth * 0.14,
      length: lead ? 0.46 : between(0.12, 0.22) + depth * 0.13,
      lifetime: lead ? 2.1 : between(1.2, 1.75),
      color: lead ? M_COLORS[0] : M_COLORS[Math.floor(rnd() * 3)],
      grit: Array.from({ length: 6 + Math.floor(depth * 12) }, () => ({
        along: between(0.09, 1.1), across: between(-1, 1), size: between(0.45, 1.3),
      })),
    });
  }
  return list;
}

export function drawMeteors(ctx, list, t, W, H, alpha = 1) {
  if (alpha <= 0.01) return;
  const unit = Math.max(W, H);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const m of list) {
    const age = t - m.birth;
    if (age < 0 || age >= m.lifetime) continue;
    const phase = age / m.lifetime;
    const distance = (phase - 0.5) * unit * m.speed * m.lifetime;
    const x = m.x * W - Math.cos(m.angle) * distance;
    const y = m.y * H + Math.sin(m.angle) * distance;
    const length = m.length * unit * Math.min(1, 0.35 + phase * 3);
    const radius = (1.1 + 1.8 * m.depth) * (W / 1080) * 2.2;
    const opacity = Math.min(1, age / 0.18, (m.lifetime - age) / 0.32) * alpha;
    const col = m.color.join(',');
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-m.angle);
    ctx.globalAlpha = opacity;
    const glow = ctx.createLinearGradient(0, 0, length, 0);
    glow.addColorStop(0, `rgba(${col},0.9)`);
    glow.addColorStop(0.18, `rgba(${col},0.38)`);
    glow.addColorStop(0.6, `rgba(${col},0.1)`);
    glow.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.moveTo(-radius, 0);
    ctx.quadraticCurveTo(length * 0.15, -radius * 2.6, length, radius * 0.8);
    ctx.quadraticCurveTo(length * 0.12, radius * 2.5, -radius, 0);
    ctx.fill();
    // hot spine + head
    ctx.strokeStyle = `rgba(${col},0.55)`;
    ctx.lineWidth = Math.max(1, radius * 0.35);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(length * 0.4, -radius * 0.4, length * 0.92, radius * 0.1);
    ctx.stroke();
    const head = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 7);
    head.addColorStop(0, `rgba(255,255,255,${0.95 * opacity})`);
    head.addColorStop(0.3, `rgba(${col},${0.5 * opacity})`);
    head.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = head;
    ctx.beginPath(); ctx.arc(0, 0, radius * 7, 0, TAU); ctx.fill();
    // grit
    for (const g of m.grit) {
      const gx = g.along * length;
      const gy = g.across * radius * 2.2;
      ctx.globalAlpha = opacity * 0.4 * (1 - g.along * 0.6);
      ctx.fillStyle = `rgba(${col},0.8)`;
      ctx.beginPath();
      ctx.arc(gx, gy, g.size * (W / 1080) * 1.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

/* ── keepsake paper ──────────────────────────────────────────────────────── */
export function drawPrint(ctx, cx, cy, w, rot, img, caption, sign, alpha = 1, index = '') {
  if (alpha <= 0.004) return;
  const pad = w * 0.04;
  const photoH = w * 0.86;
  const h = photoH + pad * 2 + w * 0.24;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.shadowColor = 'rgba(2,9,11,0.75)';
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 24;
  const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  g.addColorStop(0, '#fff5dc'); g.addColorStop(1, '#d2ba8d');
  ctx.fillStyle = g;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#172a2c';
  ctx.fillRect(-w / 2 + pad, -h / 2 + pad, w - pad * 2, photoH);
  if (img) {
    const iw = img.width, ih = img.height;
    const sc = Math.min((w - pad * 2) / iw, photoH / ih);
    const dw = iw * sc, dh = ih * sc;
    ctx.save();
    ctx.beginPath(); ctx.rect(-w / 2 + pad, -h / 2 + pad, w - pad * 2, photoH); ctx.clip();
    ctx.fillStyle = '#0d1a1b';
    ctx.fillRect(-w / 2 + pad, -h / 2 + pad, w - pad * 2, photoH);
    ctx.drawImage(img, -dw / 2, -h / 2 + pad + (photoH - dh) / 2, dw, dh);
    ctx.restore();
  }
  // caption: shrink to fit, wrap to two lines if it still does not fit
  const maxW = w * 0.63;
  let size = w * 0.062;
  ctx.font = `${size}px ${F.serif}`;
  let lines = [caption];
  if (ctx.measureText(caption).width > maxW) {
    size = Math.max(w * 0.036, (maxW / ctx.measureText(caption).width) * size);
    ctx.font = `${size}px ${F.serif}`;
    if (ctx.measureText(caption).width > maxW) {
      const chars = [...caption];
      let cut = chars.length;
      while (cut > 1 && ctx.measureText(chars.slice(0, cut).join('')).width > maxW) cut--;
      lines = [chars.slice(0, cut).join(''), chars.slice(cut).join('')];
      size = Math.min(size, (maxW / Math.max(ctx.measureText(lines[0]).width, ctx.measureText(lines[1]).width)) * size);
      ctx.font = `${size}px ${F.serif}`;
    }
  }
  ctx.fillStyle = '#34281f';
  ctx.textAlign = 'left';
  const baseY = h / 2 - w * 0.1 - (lines.length - 1) * size * 0.6;
  lines.forEach((ln, i) => ctx.fillText(ln, -w / 2 + pad * 1.6, baseY + i * size * 1.18));
  ctx.font = `italic ${w * 0.048}px ${F.latin}`;
  ctx.fillStyle = 'rgba(52,40,31,0.7)';
  ctx.textAlign = 'right';
  ctx.fillText(sign, w / 2 - pad * 1.6, h / 2 - w * 0.1);
  ctx.restore();
}

/* ── a small phone held in frame ─────────────────────────────────────────── */
export function drawPhoneMini(ctx, cx, cy, w, tilt, t, o = {}) {
  const { alpha = 1, screenT = 0, flying = 0 } = o;
  if (alpha <= 0.004) return;
  const h = w * 2.04;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  // shadow
  const sh = ctx.createRadialGradient(0, h * 0.46, 4, 0, h * 0.46, w * 0.8);
  sh.addColorStop(0, 'rgba(0,0,0,0.5)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh;
  ctx.beginPath(); ctx.ellipse(0, h * 0.5, w * 0.72, h * 0.04, 0, 0, TAU); ctx.fill();

  roundRect(ctx, -w / 2, -h / 2, w, h, w * 0.11);
  const body = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  body.addColorStop(0, '#2a2620');
  body.addColorStop(0.5, '#0d0b09');
  body.addColorStop(1, '#221e18');
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,226,170,0.35)';
  ctx.lineWidth = Math.max(1, w * 0.004);
  ctx.stroke();

  const sw = w * 0.93, shh = h * 0.955;
  ctx.save();
  roundRect(ctx, -sw / 2, -shh / 2, sw, shh, w * 0.085);
  ctx.clip();
  const sg = ctx.createLinearGradient(0, -shh / 2, 0, shh / 2);
  sg.addColorStop(0, '#041310');
  sg.addColorStop(0.5, '#07201a');
  sg.addColorStop(1, '#020b09');
  ctx.fillStyle = sg;
  ctx.fillRect(-sw / 2, -shh / 2, sw, shh);

  // screen content: a letter being written, then photos
  const u = screenT;
  ctx.save();
  ctx.translate(-sw / 2, -shh / 2);
  const pad = sw * 0.06;
  ctx.fillStyle = 'rgba(245,236,214,0.6)';
  ctx.font = `${sw * 0.045}px ${F.sans}`;
  ctx.textAlign = 'left';
  ctx.fillText('制作礼盒', pad, shh * 0.09);
  // letter
  const lw = sw - pad * 2, lh = shh * 0.42;
  roundRect(ctx, pad, shh * 0.13, lw, lh, sw * 0.03);
  ctx.fillStyle = '#fdf7e8';
  ctx.fill();
  ctx.fillStyle = '#a8763a';
  ctx.font = `${sw * 0.032}px ${F.mono}`;
  ctx.fillText('TO', pad + lw * 0.07, shh * 0.19);
  ctx.fillStyle = '#2b2a24';
  ctx.font = `${sw * 0.075}px ${F.serif}`;
  ctx.fillText(typed('小满', u, 0.3, 0.5), pad + lw * 0.07, shh * 0.23);
  ctx.fillStyle = '#2b2a24';
  ctx.font = `${sw * 0.06}px ${F.serif}`;
  ctx.fillText(typed('愿你的手一直暖', u, 0.9, 0.9), pad + lw * 0.07, shh * 0.32);
  ctx.fillStyle = 'rgba(60,50,36,0.55)';
  ctx.font = `${sw * 0.045}px ${F.serif}`;
  ctx.fillText('—— 阿远', pad + lw * 0.07, shh * 0.40);
  // photo thumbs
  for (let i = 0; i < 3; i++) {
    const p = clamp((u - 1.6 - i * 0.35) / 0.35);
    if (p <= 0) continue;
    const tw = (lw - sw * 0.04) / 3;
    const x = pad + i * (tw + sw * 0.02);
    const y = shh * 0.60;
    const sc = 0.7 + 0.3 * ease.outBack(clamp(p));
    ctx.save();
    ctx.translate(x + tw / 2, y + tw / 2);
    ctx.scale(sc, sc);
    roundRect(ctx, -tw / 2, -tw / 2, tw, tw, sw * 0.02);
    ctx.fillStyle = '#f6ead0';
    ctx.fill();
    if (o.thumbs && o.thumbs[i]) {
      const im = o.thumbs[i];
      const s2 = Math.max((tw - 6) / im.width, (tw - 6) / im.height);
      ctx.save();
      roundRect(ctx, -tw / 2 + 3, -tw / 2 + 3, tw - 6, tw - 6, sw * 0.015);
      ctx.clip();
      ctx.drawImage(im, -(im.width * s2) / 2, -(im.height * s2) / 2, im.width * s2, im.height * s2);
      ctx.restore();
    }
    ctx.restore();
  }
  // button
  roundRect(ctx, pad, shh * 0.88, lw, shh * 0.055, shh * 0.028);
  ctx.fillStyle = 'rgba(242,207,135,0.9)';
  ctx.fill();
  ctx.fillStyle = '#1a2b26';
  ctx.font = `${sw * 0.042}px ${F.sans}`;
  ctx.textAlign = 'center';
  ctx.fillText('下一步', sw / 2, shh * 0.917);
  ctx.restore();
  ctx.restore();
  ctx.restore();
}

function typed(str, u, start, dur) {
  const p = clamp((u - start) / dur);
  return str.slice(0, Math.round(p * str.length));
}

/* ── gesture tag: pose name + the product's own lesson copy ──────────────── */
export function drawGestureTag(ctx, x, y, o = {}) {
  const { en = 'OPEN_PALM', cn = '', p = 0, accent = '#9de1c5', alpha = 1, conf = 0.97 } = o;
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = `600 20px ${F.mono}`;
  const wEn = ctx.measureText(en).width;
  ctx.font = `500 26px ${F.sans}`;
  const wCn = ctx.measureText(cn).width;
  const w = Math.max(wEn + 96, wCn + 72);
  const h = cn ? 96 : 58;
  roundRect(ctx, x, y, w, h, 22);
  ctx.fillStyle = 'rgba(6,22,19,0.82)';
  ctx.fill();
  ctx.strokeStyle = hexA(accent, 0.42);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // status dot with a confidence arc
  ctx.beginPath();
  ctx.arc(x + 30, y + (cn ? 34 : 29), 11, 0, TAU);
  ctx.fillStyle = hexA(accent, 0.18);
  ctx.fill();
  ctx.strokeStyle = hexA(accent, 0.85);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(x + 30, y + (cn ? 34 : 29), 11, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(conf * p, 0.05, 1));
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(x + 30, y + (cn ? 34 : 29), 3.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(247,234,209,0.95)';
  ctx.font = `600 20px ${F.mono}`;
  ctx.textAlign = 'left';
  ctx.fillText(en, x + 50, y + (cn ? 32 : 37));
  if (cn) {
    ctx.fillStyle = hexA(accent, 0.92);
    ctx.font = `500 26px ${F.sans}`;
    ctx.fillText(cn, x + 26, y + 76);
  }
  ctx.restore();
  return { w, h };
}

/* ── hand skeleton overlay ───────────────────────────────────────────────── */
export function drawHandOverlay(ctx, x, y, scale, pose, t, alpha, o = {}) {
  if (alpha <= 0.01) return;
  const { mix = null, mixP = 0, rot = 0, accent = '#9de1c5' } = o;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(x, y - 40 * scale, 10, x, y - 40 * scale, 260 * scale);
  halo.addColorStop(0, hexA(accent, 0.1 * alpha));
  halo.addColorStop(0.5, hexA(accent, 0.04 * alpha));
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(x - 300 * scale, y - 340 * scale, 600 * scale, 620 * scale);
  ctx.restore();
  drawHand(ctx, HAND, {
    x, y, scale, rot, pose, mix, mixP, t, alpha,
    label: pose === 'pinch' ? 'PINCH' : pose === 'fist' ? 'CLOSED_FIST' : pose === 'wave' ? 'WAVE' : 'OPEN_PALM',
    conf: 0.98, glow: 0.9, pinchGlow: mixP, showLabel: false, accent,
  });
}