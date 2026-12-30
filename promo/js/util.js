export const W = 1920;
export const H = 1080;
export const TAU = Math.PI * 2;

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, p) => a + (b - a) * p;
export const invLerp = (a, b, x) => clamp((x - a) / (b - a));
export const smoothstep = (a, b, x) => {
  const p = invLerp(a, b, x);
  return p * p * (3 - 2 * p);
};

export const ease = {
  outQuad: p => 1 - (1 - p) * (1 - p),
  outCubic: p => 1 - Math.pow(1 - p, 3),
  outQuart: p => 1 - Math.pow(1 - p, 4),
  outQuint: p => 1 - Math.pow(1 - p, 5),
  outExpo: p => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p)),
  inCubic: p => p * p * p,
  inOutCubic: p => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
  inOutSine: p => -(Math.cos(Math.PI * p) - 1) / 2,
  outBack: p => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
  },
};

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function hexA(hex, a) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

export const FONTS = {
  serif: '"Songti SC","STSong","Noto Serif SC",serif',
  sans: '"PingFang SC","Hiragino Sans GB","Noto Sans SC",sans-serif',
  latin: '"Cormorant Garamond","Times New Roman",serif',
  mono: '"Inter","SF Mono",monospace',
};

export function setFont(ctx, size, family = FONTS.serif, weight = 400, style = 'normal') {
  ctx.font = `${style} ${weight} ${size}px ${family}`;
}

export function text(ctx, str, x, y, size, color, family = FONTS.serif, weight = 400, align = 'left', style = 'normal') {
  setFont(ctx, size, family, weight, style);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

export function spacedText(ctx, str, x, y, size, color, spacing, family = FONTS.mono, weight = 400, align = 'left') {
  setFont(ctx, size, family, weight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if ('letterSpacing' in ctx) {
    ctx.letterSpacing = `${spacing}px`;
    ctx.fillText(str, x, y);
    ctx.letterSpacing = '0px';
  } else {
    const chars = [...str];
    const widths = chars.map(c => ctx.measureText(c).width + spacing);
    const total = widths.reduce((a, b) => a + b, 0) - spacing;
    let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    for (let i = 0; i < chars.length; i++) {
      ctx.textAlign = 'left';
      ctx.fillText(chars[i], cx, y);
      cx += widths[i];
    }
  }
}

// A soft radial sprite used for every particle. Pre-rendering avoids per-frame gradients.
export function makeGlowSprite(inner, outer, size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.16, inner);
  grad.addColorStop(0.45, outer);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

export function makeStarSprite(color, size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.translate(size / 2, size / 2);
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, size * 0.22);
  grad.addColorStop(0, color);
  grad.addColorStop(0.35, hexA('#ffd98f', 0.5));
  grad.addColorStop(1, 'rgba(255,217,143,0)');
  g.fillStyle = grad;
  g.fillRect(-size / 2, -size / 2, size, size);
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 2; k++) {
    g.save();
    g.rotate(k * Math.PI / 2);
    const lg = g.createLinearGradient(-size * 0.48, 0, size * 0.48, 0);
    lg.addColorStop(0, 'rgba(255,225,160,0)');
    lg.addColorStop(0.48, hexA('#fff5d6', 0.05));
    lg.addColorStop(0.5, hexA('#fff8e2', 0.95));
    lg.addColorStop(0.52, hexA('#fff5d6', 0.05));
    lg.addColorStop(1, 'rgba(255,225,160,0)');
    g.fillStyle = lg;
    g.beginPath();
    g.moveTo(-size * 0.48, -size * 0.012);
    g.lineTo(-size * 0.1, -size * 0.05);
    g.lineTo(0, -size * 0.13);
    g.lineTo(size * 0.1, -size * 0.05);
    g.lineTo(size * 0.48, -size * 0.012);
    g.lineTo(size * 0.1, size * 0.05);
    g.lineTo(0, size * 0.13);
    g.lineTo(-size * 0.1, size * 0.05);
    g.closePath();
    g.fill();
    g.restore();
  }
  return c;
}

export function drawSprite(ctx, sprite, x, y, size, alpha = 1) {
  if (alpha <= 0.002) return;
  ctx.globalAlpha = alpha;
  ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
  ctx.globalAlpha = 1;
}

export function drawStar(ctx, sprite, x, y, size, rot, alpha = 1) {
  if (alpha <= 0.002) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
  ctx.restore();
  ctx.globalAlpha = 1;
}

export function drawWrappedText(ctx, str, x, y, maxWidth, lineHeight) {
  const chars = [...str];
  let line = '';
  let yy = y;
  for (const ch of chars) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = ch;
      yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}

export function spriteImage(ctx, img, x, y, w, h, radius = 0) {
  ctx.save();
  if (radius) {
    roundRect(ctx, x, y, w, h, radius);
    ctx.clip();
  } else {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
  }
  const iw = img.width, ih = img.height;
  const scale = Math.max(w / iw, h / ih);
  const sw = w / scale, sh = h / scale;
  const sx = (iw - sw) / 2, sy = (ih - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  ctx.restore();
}

export function drawParticles(ctx, pts, color, alpha, size) {
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  for (const p of pts) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, (p.r || 1) * size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
