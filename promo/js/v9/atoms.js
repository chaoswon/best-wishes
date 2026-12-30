// Shared design tokens + mobile UI atoms for the 9:16 product film.
// Everything is drawn in *screen-local* coordinates: 0..SW x 0..SH.
import { TAU, clamp, lerp, smoothstep, ease, roundRect, hexA, FONTS, setFont } from '../util.js';

export const SW = 754;
export const SH = 1592;

export const PHONE = { x: 149, y: 150, w: 782, h: 1620, r: 62, bezel: 14 };
export const SCREEN = { x: PHONE.x + PHONE.bezel, y: PHONE.y + PHONE.bezel, w: SW, h: SH, r: 50 };

export const C = {
  bg0: '#04120f',
  bg1: '#07201a',
  panel: '#0b2b24',
  panel2: '#10392f',
  cream: '#f6ead0',
  cream2: '#fdf7e8',
  ink: '#071c18',
  text: '#f5ecd6',
  muted: '#9fc7b5',
  muted2: 'rgba(245,236,214,0.46)',
  gold: '#f2cf87',
  gold2: '#ffe4a4',
  goldDim: 'rgba(242,207,135,0.42)',
  goldFaint: 'rgba(242,207,135,0.16)',
  line: 'rgba(242,207,135,0.20)',
  line2: 'rgba(242,207,135,0.09)',
  mint: '#9de1c5',
  rose: '#ef9b8f',
  red: '#d76a4a',
  paperInk: '#2b2a24',
  paperMuted: '#7d7666',
};

export const F = {
  serif: '"Songti SC","STSong","Noto Serif SC",serif',
  sans: '"PingFang SC","Hiragino Sans GB","Noto Sans SC",sans-serif',
  latin: '"Cormorant Garamond","Times New Roman",serif',
  mono: '"Inter","SF Mono",monospace',
};

export function font(ctx, size, family = F.sans, weight = 400, style = 'normal') {
  ctx.font = `${style} ${weight} ${size}px ${family}`;
}

export function text(ctx, str, x, y, size, color, family = F.sans, weight = 400, align = 'left', style = 'normal') {
  font(ctx, size, family, weight, style);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

export function spaced(ctx, str, x, y, size, color, spacing = 2, family = F.mono, weight = 500, align = 'left') {
  font(ctx, size, family, weight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if ('letterSpacing' in ctx) {
    ctx.letterSpacing = `${spacing}px`;
    ctx.fillText(str, x, y);
    ctx.letterSpacing = '0px';
  } else {
    const chars = [...str];
    let total = 0;
    for (const ch of chars) total += ctx.measureText(ch).width + spacing;
    total -= spacing;
    let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    ctx.textAlign = 'left';
    for (const ch of chars) {
      ctx.fillText(ch, cx, y);
      cx += ctx.measureText(ch).width + spacing;
    }
  }
}

export function wrap(ctx, str, x, y, maxW, lh) {
  const chars = [...str];
  let line = '';
  let yy = y;
  for (const ch of chars) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy);
      line = ch;
      yy += lh;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}

/* ── circles / pills ─────────────────────────────────────────────────────── */

export function ring(ctx, x, y, r, color, w = 1.5) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}

export function dot(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
}

export function fourStar(ctx, x, y, r, rot = 0, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.16, -r * 0.16, r, 0);
  ctx.quadraticCurveTo(r * 0.16, r * 0.16, 0, r);
  ctx.quadraticCurveTo(-r * 0.16, r * 0.16, -r, 0);
  ctx.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r);
  ctx.closePath();
  ctx.fillStyle = '#ffe9bd';
  ctx.fill();
  ctx.restore();
}

/* ── phone chrome ────────────────────────────────────────────────────────── */

export function statusBar(ctx, t, tone = 'light') {
  const color = tone === 'light' ? '#f5ecd6' : '#1a2b26';
  ctx.save();
  text(ctx, '9:41', 46, 50, 23, color, F.sans, 600);
  // signal bars
  for (let i = 0; i < 4; i++) {
    const h = 5 + i * 3;
    ctx.fillStyle = color;
    ctx.globalAlpha = i === 3 ? 0.5 : 1;
    roundRect(ctx, 596 + i * 9, 46 - h, 5, h, 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // wifi
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = i === 2 ? 1 : 0.55;
    ctx.beginPath();
    ctx.arc(652, 46, 5 + i * 6, Math.PI * 1.25, Math.PI * 1.75);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  dot(ctx, 652, 45, 2.2, color);
  // battery
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.5;
  roundRect(ctx, 676, 33, 30, 15, 4);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  roundRect(ctx, 679, 36, 20, 9, 2);
  ctx.fill();
  roundRect(ctx, 708, 38, 3, 5, 1.5);
  ctx.fill();
  ctx.restore();
}

export function appBar(ctx, t, opts = {}) {
  const { title = '', right = '', sub = '', alpha = 1, glyph = '✦' } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  statusBar(ctx, t);
  // brand mark
  ring(ctx, 68, 118, 22, C.goldDim, 1.2);
  text(ctx, glyph, 68, 126, 20, C.gold, F.serif, 500, 'center');
  if (title) {
    text(ctx, title, 102, 112, 25, C.text, F.sans, 500);
    spaced(ctx, 'STARLIT GIFT · 星光圣诞礼物', 102, 138, 12, C.muted2, 1.4, F.mono, 400);
  } else {
    text(ctx, 'STARLIT GIFT', 102, 112, 19, C.text, F.mono, 500);
    spaced(ctx, '星光圣诞礼物', 102, 138, 14, C.muted2, 2, F.sans, 400);
  }
  if (right) {
    text(ctx, right, SW - 44, 122, 21, C.goldDim, F.mono, 500, 'right');
  }
  const g = ctx.createLinearGradient(34, 0, SW - 34, 0);
  g.addColorStop(0, 'rgba(242,207,135,0)');
  g.addColorStop(0.5, 'rgba(242,207,135,0.22)');
  g.addColorStop(1, 'rgba(242,207,135,0)');
  ctx.fillStyle = g;
  ctx.fillRect(34, 172, SW - 68, 1);
  ctx.restore();
}

export function homeBar(ctx, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(245,236,214,0.42)';
  roundRect(ctx, SW / 2 - 82, SH - 22, 164, 7, 4);
  ctx.fill();
  ctx.restore();
}

export function island(ctx, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#020504';
  roundRect(ctx, SW / 2 - 74, 14, 148, 34, 18);
  ctx.fill();
  dot(ctx, SW / 2 + 46, 31, 5, '#0d1c19');
  dot(ctx, SW / 2 + 46, 31, 2.2, '#123a33');
  ctx.restore();
}

/* ── panels & bars ───────────────────────────────────────────────────────── */

export function panel(ctx, x, y, w, h, r = 28, opts = {}) {
  const { fill = C.panel, border = C.line2, top = 0.05, alpha = 1, shadow = 0 } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = shadow;
    ctx.shadowOffsetY = shadow * 0.4;
  }
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  if (top > 0) {
    const g = ctx.createLinearGradient(0, y, 0, y + h * 0.5);
    g.addColorStop(0, `rgba(255,240,205,${top})`);
    g.addColorStop(1, 'rgba(255,240,205,0)');
    roundRect(ctx, x, y, w, h, r);
    ctx.fillStyle = g;
    ctx.fill();
  }
  ctx.restore();
}

export function button(ctx, x, y, w, h, label, opts = {}) {
  const {
    primary = true, press = 0, alpha = 1, size = 30, sub = '', icon = '', disabled = false,
  } = opts;
  const p = clamp(press);
  const scale = 1 - 0.02 * Math.sin(Math.PI * p);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(scale, scale);
  ctx.translate(-(x + w / 2), -(y + h / 2));
  if (primary) {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, disabled ? '#5d5545' : C.gold2);
    g.addColorStop(1, disabled ? '#4a4335' : C.gold);
    roundRect(ctx, x, y, w, h, h / 2);
    ctx.fillStyle = g;
    ctx.fill();
    if (!disabled) {
      const sh = ctx.createLinearGradient(x, y, x, y + h * 0.7);
      sh.addColorStop(0, 'rgba(255,255,255,0.45)');
      sh.addColorStop(1, 'rgba(255,255,255,0)');
      roundRect(ctx, x, y, w, h, h / 2);
      ctx.fillStyle = sh;
      ctx.fill();
    }
    text(ctx, label, x + w / 2, y + h / 2 + size * 0.36, size, disabled ? 'rgba(7,28,24,0.5)' : C.ink, F.sans, 600, 'center');
  } else {
    roundRect(ctx, x, y, w, h, h / 2);
    ctx.fillStyle = 'rgba(242,207,135,0.08)';
    ctx.fill();
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    text(ctx, label, x + w / 2, y + h / 2 + size * 0.36, size, C.gold, F.sans, 500, 'center');
  }
  if (sub) text(ctx, sub, x + w / 2, y + h + 34, 18, C.muted2, F.sans, 400, 'center');
  ctx.restore();
}

export function ghostChip(ctx, x, y, label, opts = {}) {
  const { color = C.gold, size = 18, pad = 16, h = 38, alpha = 1, bg = 'rgba(242,207,135,0.09)' } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  font(ctx, size, F.sans, 500);
  const w = ctx.measureText(label).width + pad * 2;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = hexA(color, 0.34);
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + size * 0.35, size, color, F.sans, 500, 'center');
  ctx.restore();
  return w;
}

export function field(ctx, x, y, w, h, opts = {}) {
  const { label = '', value = '', caret = 0, focus = 1, size = 30, alpha = 1, family = F.serif } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (label) spaced(ctx, label, x, y - 12, 14, focus > 0.5 ? C.gold : C.paperMuted, 2, F.mono, 500);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, 'rgba(255,250,235,0.5)');
  g.addColorStop(1, 'rgba(255,246,226,0.24)');
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = focus > 0.5 ? 'rgba(180,140,70,0.55)' : 'rgba(120,105,80,0.28)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  const shown = value;
  text(ctx, shown, x + 18, y + h / 2 + size * 0.34, size, C.paperInk, family, 500);
  if (caret > 0.5 && focus > 0.5) {
    font(ctx, size, family, 500);
    const tw = ctx.measureText(shown).width;
    ctx.fillStyle = '#a8763a';
    ctx.fillRect(x + 18 + tw + 3, y + h / 2 - size * 0.52, 2.2, size * 1.05);
  }
  ctx.restore();
}

export function toast(ctx, label, x, y, alpha = 1) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  font(ctx, 22, F.sans, 500);
  const w = ctx.measureText(label).width + 56;
  roundRect(ctx, x - w / 2, y - 32, w, 64, 32);
  ctx.fillStyle = 'rgba(6,24,19,0.94)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,207,135,0.32)';
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, '✓', x - w / 2 + 30, y + 8, 22, C.gold, F.sans, 600, 'center');
  text(ctx, label, x - w / 2 + 52, y + 8, 22, C.text, F.sans, 500);
  ctx.restore();
}

export function ripple(ctx, x, y, p, color = C.gold, alpha = 1) {
  if (p <= 0 || p >= 1) return;
  ctx.save();
  ctx.globalAlpha = alpha * (1 - p) * 0.8;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4 * (1 - p) + 0.6;
  ctx.beginPath();
  ctx.arc(x, y, 14 + p * 82, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = alpha * (1 - p) * 0.55;
  ctx.beginPath();
  ctx.arc(x, y, 8 + p * 46, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

export function tapRing(ctx, x, y, p, alpha = 1) {
  if (p <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha * clamp(1 - p) * 0.5;
  ctx.beginPath();
  ctx.arc(x, y, 26 + 6 * Math.sin(p * Math.PI), 0, TAU);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fill();
  ctx.restore();
}

export function stepDots(ctx, x, y, n, current, opts = {}) {
  const { color = C.gold, dim = 'rgba(245,236,214,0.22)', gap = 26, r = 5, alpha = 1 } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    const cx = x + i * gap;
    if (i === current) {
      roundRect(ctx, cx - 12, y - 3, 24, 6, 3);
      ctx.fillStyle = color;
      ctx.fill();
    } else {
      dot(ctx, cx, y, r * 0.62, dim);
    }
  }
  ctx.restore();
}

export function spinner(ctx, x, y, r, p, color = C.ink) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(p * TAU * 1.6);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 1.25);
  ctx.stroke();
  ctx.restore();
}

/* ── star field for full-bleed screens ───────────────────────────────────── */

export function stars(ctx, list, t, alpha = 1, tint = '#fff3d2') {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of list) {
    const tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph));
    ctx.globalAlpha = alpha * s.a * tw;
    ctx.fillStyle = s.warm ? tint : '#cfe9df';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function makeStars(seed, count, w = SW, h = SH) {
  let a = seed >>> 0;
  const rnd = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push({
      x: rnd() * w,
      y: rnd() * h,
      r: 0.5 + rnd() * 1.7,
      a: 0.22 + rnd() * 0.68,
      sp: 0.6 + rnd() * 2.2,
      ph: rnd() * TAU,
      warm: rnd() > 0.42,
    });
  }
  return out;
}

export function screenBg(ctx, t, opts = {}) {
  const { warm = 1, alpha = 1, seed = 1 } = opts;
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, 0, SH);
  g.addColorStop(0, '#041310');
  g.addColorStop(0.42, '#07201a');
  g.addColorStop(1, '#020b09');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SW, SH);

  const b1 = ctx.createRadialGradient(SW * 0.5, SH * 0.38, 0, SW * 0.5, SH * 0.38, SW * 0.95);
  b1.addColorStop(0, hexA('#e0a94f', 0.13 * warm));
  b1.addColorStop(0.45, hexA('#4f7a3f', 0.05 * warm));
  b1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = b1;
  ctx.fillRect(0, 0, SW, SH);

  const b2 = ctx.createRadialGradient(SW * 0.16, SH * 0.82, 0, SW * 0.16, SH * 0.82, SW * 0.75);
  b2.addColorStop(0, hexA('#2f9c84', 0.1));
  b2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = b2;
  ctx.fillRect(0, 0, SW, SH);
  ctx.restore();
}
