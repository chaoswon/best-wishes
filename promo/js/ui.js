import {
  W, H, TAU, clamp, lerp, invLerp, smoothstep, ease, mulberry32, hash, hexA,
  FONTS, setFont, spacedText, text, roundRect, line, circle,
  makeGlowSprite, makeStarSprite, drawSprite, drawStar, spriteImage,
} from './util.js';

export function makeBackground() {
  const rnd = mulberry32(121224);
  const stars = [];
  for (let i = 0; i < 220; i++) {
    stars.push({
      x: rnd() * W, y: rnd() * H * 0.92,
      r: 0.5 + Math.pow(rnd(), 3) * 2.2,
      a: 0.15 + rnd() * 0.65,
      phase: rnd() * TAU, speed: 0.25 + rnd() * 1.1,
      warm: rnd() > 0.3,
    });
  }
  const dust = [];
  for (let i = 0; i < 100; i++) {
    dust.push({
      x: rnd() * W, y: rnd() * H,
      r: 0.8 + rnd() * 2.6,
      a: 0.08 + rnd() * 0.3,
      phase: rnd() * TAU,
      vy: 6 + rnd() * 16,
      vx: -5 + rnd() * 10,
      warm: rnd() > 0.22,
    });
  }
  const snow = [];
  for (let i = 0; i < 130; i++) {
    snow.push({
      x: rnd() * W, y: rnd() * H,
      r: 0.8 + rnd() * 2.4,
      a: 0.12 + rnd() * 0.5,
      phase: rnd() * TAU,
      speed: 18 + rnd() * 38,
      drift: 10 + rnd() * 30,
      depth: 0.4 + rnd() * 0.6,
    });
  }
  return { stars, dust, snow };
}

const starSpr = makeGlowSprite('rgba(255,244,218,1)', 'rgba(255,209,128,0.4)', 64);
const coolSpr = makeGlowSprite('rgba(226,255,247,1)', 'rgba(140,210,196,0.35)', 64);

export function drawBackground(ctx, bg, t, opts = {}) {
  const {
    warm = 1, cool = 0.6, vignette = 1, grain = 1, opacity = 1,
    stars = 1, snow = 0.8, dust = 1, yShift = 0, tint = 0,
  } = opts;
  ctx.save();
  ctx.globalAlpha = opacity;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#041412');
  g.addColorStop(0.38, '#071e1a');
  g.addColorStop(0.74, '#051512');
  g.addColorStop(1, '#020b09');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Wide atmospheric blooms.
  const b1 = ctx.createRadialGradient(W * 0.62, H * 0.52, 0, W * 0.62, H * 0.52, W * 0.55);
  b1.addColorStop(0, hexA('#d9a552', 0.08 * warm));
  b1.addColorStop(0.5, hexA('#7a6838', 0.025 * warm));
  b1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = b1;
  ctx.fillRect(0, 0, W, H);

  const b2 = ctx.createRadialGradient(W * 0.18, H * 0.2, 0, W * 0.18, H * 0.2, W * 0.46);
  b2.addColorStop(0, hexA('#2f8c78', 0.075 * cool));
  b2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = b2;
  ctx.fillRect(0, 0, W, H);

  if (tint) {
    const b3 = ctx.createRadialGradient(W * 0.5, H * 0.5, 0, W * 0.5, H * 0.5, W * 0.7);
    b3.addColorStop(0, hexA('#f3c26e', 0.06 * tint));
    b3.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = b3;
    ctx.fillRect(0, 0, W, H);
  }

  // Stars.
  if (stars > 0) {
    for (const s of bg.stars) {
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
      const a = s.a * tw * stars;
      if (a < 0.03) continue;
      drawSprite(ctx, s.warm ? starSpr : coolSpr, s.x, s.y + yShift * 0.25, s.r * 10, a);
    }
  }

  // Floating dust.
  if (dust > 0) {
    for (const d of bg.dust) {
      const x = (d.x + t * d.vx + W) % W;
      const y = (d.y - t * d.vy + H) % H;
      const a = d.a * (0.55 + 0.45 * Math.sin(t * 0.8 + d.phase)) * dust;
      drawSprite(ctx, d.warm ? starSpr : coolSpr, x, y, d.r * 7, a);
    }
  }

  // Snow.
  if (snow > 0) {
    for (const s of bg.snow) {
      const y = (s.y + t * s.speed) % (H + 40) - 20;
      const x = s.x + Math.sin(t * 0.5 + s.phase) * s.drift;
      ctx.globalAlpha = s.a * snow * (0.55 + 0.45 * s.depth);
      ctx.fillStyle = '#eafff8';
      circle(ctx, x, y, s.r * s.depth);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Vignette.
  if (vignette > 0) {
    const v = ctx.createRadialGradient(W * 0.5, H * 0.46, H * 0.28, W * 0.5, H * 0.5, H * 1.02);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(0.62, 'rgba(0,0,0,0.16)');
    v.addColorStop(1, `rgba(0,0,0,${0.68 * vignette})`);
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

let grainPattern = null;
export function ensureGrain() {
  if (grainPattern) return grainPattern;
  const c = document.createElement('canvas');
  c.width = c.height = 220;
  const g = c.getContext('2d');
  const data = g.createImageData(220, 220);
  const rnd = mulberry32(4411);
  for (let i = 0; i < data.data.length; i += 4) {
    const v = 110 + Math.floor(rnd() * 145);
    data.data[i] = data.data[i + 1] = data.data[i + 2] = v;
    data.data[i + 3] = 255;
  }
  g.putImageData(data, 0, 0);
  grainPattern = c;
  return c;
}

export function drawGrain(ctx, t, alpha = 0.035) {
  const c = ensureGrain();
  if (!c) return;
  const pat = ctx.createPattern(c, 'repeat');
  if (!pat) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'overlay';
  ctx.translate((t * 91) % 220, (t * 57) % 220);
  ctx.fillStyle = pat;
  ctx.fillRect(-220, -220, W + 440, H + 440);
  ctx.restore();
}

export function drawFrame(ctx, t, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(239,207,142,0.22)';
  ctx.lineWidth = 1;
  const m = 34, l = 26;
  for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(x + sx * l, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * l);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawTopHud(ctx, t, alpha = 1, mode = 'film') {
  ctx.save();
  ctx.globalAlpha = alpha;

  // Brand.
  ctx.fillStyle = '#f4d18a';
  ctx.font = `400 19px ${FONTS.serif}`;
  ctx.textAlign = 'left';
  ctx.fillText('✦', 60, 73);
  spacedText(ctx, 'STARLIT GIFT', 92, 72, 13, 'rgba(249,236,207,0.92)', 3.2, FONTS.mono, 500);
  spacedText(ctx, 'GESTURE FILM · 2026', 93, 92, 8.5, 'rgba(228,195,128,0.5)', 2.4, FONTS.mono, 400);

  // Right status.
  const pulse = 0.55 + 0.45 * Math.sin(t * 2.4);
  ctx.fillStyle = hexA('#9fe0c8', 0.75);
  circle(ctx, W - 207, 64, 3.2);
  ctx.fill();
  ctx.fillStyle = hexA('#9fe0c8', 0.12 * pulse);
  circle(ctx, W - 207, 64, 10 + 5 * pulse);
  ctx.fill();
  spacedText(ctx, 'HAND TRACKING', W - 192, 68, 9.5, 'rgba(224,239,230,0.72)', 2.1, FONTS.mono, 500);
  spacedText(ctx, mode === 'film' ? 'LIVE / 30 FPS / 1080P' : 'SENSOR / ACTIVE', W - 60, 86, 7.6, 'rgba(180,204,193,0.45)', 1.7, FONTS.mono, 400, 'right');
  ctx.strokeStyle = 'rgba(246,215,150,0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(W - 60, 45);
  ctx.lineTo(W - 60, 94);
  ctx.stroke();

  // Timecode.
  const total = Math.floor(t * 30);
  const ff = String(total % 30).padStart(2, '0');
  const ss = String(Math.floor(t) % 60).padStart(2, '0');
  const mm = String(Math.floor(t / 60)).padStart(2, '0');
  spacedText(ctx, `00:${mm}:${ss}:${ff}`, W - 60, H - 50, 9, 'rgba(210,224,215,0.42)', 1.4, FONTS.mono, 400, 'right');

  // Bottom right tiny note.
  spacedText(ctx, 'A FILM ABOUT WISHES', 60, H - 50, 8.5, 'rgba(210,224,215,0.34)', 2.2, FONTS.mono, 400);
  ctx.restore();
}

export function drawChapter(ctx, t, localT, opts) {
  const {
    num = '01', cn = '张掌', en = 'OPEN PALM', subtitle = 'BLOOM',
    x = 110, y = 300, alpha = 1, align = 'left', size = 248,
  } = opts;
  if (alpha <= 0.001) return;
  const p = clamp(localT / 0.9);
  const e = ease.outCubic(p);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = align;
  ctx.fillStyle = hexA('#f1cb80', 0.075);
  setFont(ctx, size, FONTS.latin, 300);
  ctx.fillText(num, x - 4 + (align === 'right' ? 4 : 0), y + 84 + (1 - e) * 28);
  ctx.fillStyle = hexA('#f1cb80', 0.11);
  setFont(ctx, size * 1.005, FONTS.latin, 300);
  ctx.fillText(num, x, y + 80 + (1 - e) * 28);

  const lx = align === 'right' ? x + 4 : x;
  ctx.fillStyle = hexA('#f6d795', 0.7);
  ctx.fillRect(lx, y + 108, 34 * e, 1);
  spacedText(ctx, `0${num.slice(-1)} / 05`, lx + 46, y + 113, 9, 'rgba(238,214,164,0.55)', 1.8, FONTS.mono, 400, 'left');
  spacedText(ctx, 'GESTURE STUDY', lx + 126, y + 113, 9, 'rgba(238,214,164,0.28)', 1.8, FONTS.mono, 400, 'left');

  const wipe = clamp((localT - 0.18) / 0.8);
  ctx.save();
  ctx.beginPath();
  ctx.rect(lx - 8, y + 128, 760 * ease.outCubic(wipe), 120);
  ctx.clip();
  const tx = align === 'right' ? lx - 1 : lx;
  setFont(ctx, 46, FONTS.serif, 600);
  ctx.fillStyle = '#f7edd6';
  ctx.textAlign = align;
  ctx.fillText(cn, tx, y + 172);
  setFont(ctx, 12, FONTS.mono, 500);
  ctx.fillStyle = 'rgba(235,202,133,0.82)';
  ctx.textAlign = align;
  ctx.letterSpacing = '3px';
  ctx.fillText(en + '  /  ' + subtitle, tx, y + 199);
  ctx.letterSpacing = '0px';
  ctx.restore();

  // Tiny leading spark.
  if (wipe > 0 && wipe < 1) {
    const sx = lx + 760 * ease.outCubic(wipe) - 10;
    drawSprite(ctx, starSpr, align === 'right' ? lx - 760 * ease.outCubic(wipe) + 10 : sx, y + 170, 28, 0.7);
  }
  ctx.restore();
}

export function drawPoetic(ctx, t, localT, lines, opts) {
  const {
    x = 120, y = 812, alpha = 1, width = 760, align = 'left',
    eyebrow = '', start = 0.35, color = '#f8eed6', size = 36,
  } = opts;
  if (alpha <= 0.001) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const p0 = clamp((localT - start) / 0.9);
  const e0 = ease.outCubic(p0);
  ctx.fillStyle = hexA('#f0ca7f', 0.72);
  ctx.fillRect(x, y - 44, 40 * e0, 1);
  if (eyebrow) spacedText(ctx, eyebrow, x + 52, y - 40, 9, 'rgba(230,198,128,0.58)', 2.2, FONTS.mono, 500, 'left');

  let yy = y;
  for (let i = 0; i < lines.length; i++) {
    const l = typeof lines[i] === 'string' ? { text: lines[i] } : lines[i];
    const p = clamp((localT - start - i * 0.28) / 0.95);
    const e = ease.outCubic(p);
    if (e <= 0) continue;
    ctx.save();
    ctx.beginPath();
    const tx = align === 'right' ? x - width : x;
    ctx.rect(tx - 10, yy - (l.size || size) - 10, width * e + 20, (l.size || size) + 28);
    ctx.clip();
    setFont(ctx, l.size || size, l.family || FONTS.serif, l.weight || 500);
    ctx.fillStyle = l.color || color;
    ctx.textAlign = align;
    ctx.letterSpacing = `${l.spacing || 0.5}px`;
    ctx.fillText(l.text, x, yy);
    ctx.letterSpacing = '0px';
    ctx.restore();
    if (e > 0.02 && e < 0.98) {
      const ex = align === 'right' ? x - width * e : x + width * e;
      drawSprite(ctx, starSpr, ex, yy - 12, 22, 0.5);
    }
    yy += l.gap || (l.size ? l.size * 1.45 : size * 1.5);
  }
  ctx.restore();
}

export function drawPrint(ctx, img, x, y, w, h, rot, opts = {}) {
  const {
    alpha = 1, caption = '', date = '', tape = true, scale = 1, glow = 0,
    paper = '#f4e8cc', ink = '#343a33', accent = '#b78d48',
  } = opts;
  if (alpha <= 0.001) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  const pad = 18;
  const capH = caption ? 64 : 18;
  const cw = w + pad * 2;
  const ch = h + pad + capH;
  ctx.globalAlpha = alpha;

  if (glow > 0) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(cw, ch) * 0.7);
    g.addColorStop(0, hexA('#ffdda0', 0.16 * glow));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-cw, -ch, cw * 2, ch * 2);
  }

  // Paper shadow and body.
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = paper;
  ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Photo.
  ctx.save();
  ctx.beginPath();
  ctx.rect(-w / 2, -ch / 2 + pad, w, h);
  ctx.clip();
  const iw = img.width, ih = img.height;
  const sc = Math.max(w / iw, h / ih);
  const sw = w / sc, sh = h / sc;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, -w / 2, -ch / 2 + pad, w, h);
  ctx.restore();

  // Photo inner line.
  ctx.strokeStyle = hexA(accent, 0.55);
  ctx.lineWidth = 1;
  ctx.strokeRect(-w / 2 - 1, -ch / 2 + pad - 1, w + 2, h + 2);

  if (caption) {
    setFont(ctx, 21, FONTS.serif, 500);
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.fillText(caption, 0, ch / 2 - 25);
    if (date) {
      setFont(ctx, 9, FONTS.mono, 400);
      ctx.fillStyle = 'rgba(90,78,56,0.6)';
      ctx.letterSpacing = '2px';
      ctx.fillText(date, 0, ch / 2 - 7);
      ctx.letterSpacing = '0px';
    }
  }

  // A tiny gold stamp in the corner.
  ctx.strokeStyle = hexA(accent, 0.36);
  ctx.lineWidth = 1;
  ctx.strokeRect(cw / 2 - 34, -ch / 2 + 10, 22, 22);
  setFont(ctx, 8, FONTS.serif, 600);
  ctx.fillStyle = hexA(accent, 0.7);
  ctx.textAlign = 'center';
  ctx.fillText('✦', cw / 2 - 23, -ch / 2 + 25);

  if (tape) {
    ctx.save();
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = 'rgba(246,232,199,0.52)';
    ctx.strokeStyle = 'rgba(178,146,92,0.25)';
    ctx.lineWidth = 1;
    ctx.rotate(-0.28);
    ctx.fillRect(-cw / 2 - 14, -ch / 2 - 4, 64, 18);
    ctx.strokeRect(-cw / 2 - 14, -ch / 2 - 4, 64, 18);
    ctx.rotate(0.56);
    ctx.fillRect(cw / 2 - 50, -ch / 2 - 4, 64, 18);
    ctx.strokeRect(cw / 2 - 50, -ch / 2 - 4, 64, 18);
    ctx.restore();
  }
  ctx.restore();
}

export function drawStack(ctx, images, x, y, t, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const order = ['rain', 'cozy', 'handsLights'];
  for (let i = 0; i < 3; i++) {
    const rot = -0.08 + i * 0.06;
    drawPrint(ctx, images[order[i]], x + i * 14, y - i * 10, 120, 150, rot, {
      alpha: 0.9, caption: '', tape: false, scale: 0.82,
      paper: i === 2 ? '#f7ecd3' : '#e9dcc0',
    });
  }
  ctx.restore();
}

export function drawGiftBox(ctx, x, y, size, rot, opts = {}) {
  const {
    alpha = 1, t = 0, ribbon = 1, open = 0, glow = 1, tag = true, label = '给小丽',
  } = opts;
  if (alpha <= 0.001) return;
  const s = size;
  const w = s, h = s * 0.7, topH = s * 0.3, sideW = s * 0.2;
  const lidH = h * 0.28;
  const lidY = -h * 0.5 - lidH / 2 - open * s * 0.52;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;

  if (glow > 0) {
    const g = ctx.createRadialGradient(0, -s * 0.1, 0, 0, -s * 0.1, s * 1.1);
    g.addColorStop(0, hexA('#ffd89a', 0.2 * glow));
    g.addColorStop(0.55, hexA('#c88f44', 0.06 * glow));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-s * 1.6, -s * 1.4, s * 3.2, s * 3.2);
  }

  // A soft floor shadow.
  const sh = ctx.createRadialGradient(0, h * 0.55, 0, 0, h * 0.55, s * 0.72);
  sh.addColorStop(0, 'rgba(0,0,0,0.55)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(0, h * 0.55, s * 0.7, s * 0.16, 0, 0, TAU);
  ctx.fill();

  // Lid rests on the box (and lifts when open > 0).
  const lidRot = -open * 0.12;

  // Front face.
  const fg = ctx.createLinearGradient(-w / 2, 0, w / 2, h);
  fg.addColorStop(0, '#155446');
  fg.addColorStop(0.5, '#0f3d33');
  fg.addColorStop(1, '#092a22');
  ctx.fillStyle = fg;
  ctx.fillRect(-w / 2, -h * 0.5, w, h);

  // Side face.
  ctx.beginPath();
  ctx.moveTo(w / 2, -h * 0.5);
  ctx.lineTo(w / 2 + sideW, -h * 0.5 - topH * 0.55);
  ctx.lineTo(w / 2 + sideW, h * 0.5 - topH * 0.55);
  ctx.lineTo(w / 2, h * 0.5);
  ctx.closePath();
  ctx.fillStyle = '#0a3028';
  ctx.fill();

  // Top face.
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h * 0.5);
  ctx.lineTo(-w / 2 + sideW, -h * 0.5 - topH * 0.55);
  ctx.lineTo(w / 2 + sideW, -h * 0.5 - topH * 0.55);
  ctx.lineTo(w / 2, -h * 0.5);
  ctx.closePath();
  const tg = ctx.createLinearGradient(-w / 2, -h * 0.5 - topH, w / 2, -h * 0.5);
  tg.addColorStop(0, '#1c6151');
  tg.addColorStop(1, '#10453a');
  ctx.fillStyle = tg;
  ctx.fill();

  // The lid casts a shadow onto the box; a thin gold seam catches the light.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(-w / 2, -h * 0.5 - 10, w + sideW, 12);
  ctx.strokeStyle = 'rgba(246,214,148,0.34)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h * 0.5);
  ctx.lineTo(w / 2, -h * 0.5);
  ctx.stroke();

  // Paper texture: thin diagonal lines.
  ctx.save();
  ctx.beginPath();
  ctx.rect(-w / 2, -h * 0.5, w, h);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,225,160,0.05)';
  ctx.lineWidth = 1;
  for (let i = -w; i < w; i += 18) {
    ctx.beginPath();
    ctx.moveTo(i, -h * 0.5);
    ctx.lineTo(i + h, h * 0.5);
    ctx.stroke();
  }
  ctx.restore();

  // Inset gold rule and an embossed star, like a foiled gift box.
  ctx.strokeStyle = 'rgba(240,202,126,0.2)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-w / 2 + 9, -h / 2 + 9, w - 18, h - 18);
  ctx.save();
  ctx.translate(0, h * 0.02);
  ctx.strokeStyle = 'rgba(246,214,148,0.34)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -46);
  ctx.lineTo(12, -12);
  ctx.lineTo(46, 0);
  ctx.lineTo(12, 12);
  ctx.lineTo(0, 46);
  ctx.lineTo(-12, 12);
  ctx.lineTo(-46, 0);
  ctx.lineTo(-12, -12);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = 'rgba(246,214,148,0.1)';
  ctx.fill();
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU + 0.2;
    const rr = 74 + (i % 3) * 14;
    drawStar(ctx, starSpr, Math.cos(a) * rr, Math.sin(a) * rr * 0.55, 11 + (i % 3) * 4, a, 0.3);
  }
  ctx.restore();

  // Ribbon (vertical/horizontal) on the front.
  const rw = s * 0.085;
  const rg = ctx.createLinearGradient(-rw, 0, rw, 0);
  rg.addColorStop(0, '#8f6026');
  rg.addColorStop(0.28, '#e8bd76');
  rg.addColorStop(0.5, '#ffe4a2');
  rg.addColorStop(0.72, '#d5a45c');
  rg.addColorStop(1, '#8f6026');
  ctx.fillStyle = rg;
  ctx.globalAlpha = alpha * clamp(ribbon);
  ctx.fillRect(-rw / 2, -h * 0.5, rw, h);
  ctx.fillRect(-w / 2, h * 0.1, w, rw * 0.9);
  ctx.globalAlpha = alpha;

  // Gold edge trims.
  ctx.strokeStyle = 'rgba(241,202,126,0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h * 0.5);
  ctx.lineTo(-w / 2, h * 0.5);
  ctx.lineTo(w / 2, h * 0.5);
  ctx.lineTo(w / 2, -h * 0.5);
  ctx.stroke();

  // Lid.
  ctx.save();
  ctx.translate(0, lidY);
  ctx.rotate(lidRot);
  const lw = w + sideW * 2 + 8;
  const lh = lidH;
  ctx.fillStyle = '#0b2b25';
  ctx.fillRect(-lw / 2, -lh / 2, lw, lh);
  ctx.fillStyle = '#13463b';
  ctx.beginPath();
  ctx.moveTo(-lw / 2, -lh / 2);
  ctx.lineTo(-lw / 2 + sideW * 1.2, -lh / 2 - topH * 0.4);
  ctx.lineTo(lw / 2 + sideW * 1.2, -lh / 2 - topH * 0.4);
  ctx.lineTo(lw / 2, -lh / 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rg;
  ctx.fillRect(-rw / 2, -lh / 2, rw, lh);
  ctx.strokeStyle = 'rgba(247,217,152,0.55)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(-lw / 2, -lh / 2, lw, lh);

  // Bow.
  const by = -lh / 2 - 2;
  const bowFill = ctx.createLinearGradient(-110, by - 64, 110, by + 14);
  bowFill.addColorStop(0, 'rgba(255,231,171,0.88)');
  bowFill.addColorStop(0.5, 'rgba(229,178,93,0.62)');
  bowFill.addColorStop(1, 'rgba(154,101,36,0.5)');
  ctx.strokeStyle = '#ffe0a0';
  ctx.lineWidth = 2.4;
  ctx.fillStyle = bowFill;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, by);
    ctx.bezierCurveTo(dir * 66, by - 74, dir * 116, by - 20, dir * 38, by + 2);
    ctx.bezierCurveTo(dir * 26, by + 20, dir * 10, by + 16, 0, by);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#f6d795';
  circle(ctx, 0, by, 7.5);
  ctx.fill();
  ctx.strokeStyle = '#9b6b2d';
  ctx.lineWidth = 1;
  circle(ctx, 0, by, 3.2);
  ctx.stroke();
  ctx.restore();

  // Lid rim overlapping the box, so the lid never looks detached.
  ctx.save();
  ctx.translate(0, -h * 0.5 - 6);
  const lip = ctx.createLinearGradient(0, -14, 0, 15);
  lip.addColorStop(0, '#1a5a4c');
  lip.addColorStop(0.5, '#11443a');
  lip.addColorStop(1, '#0a3028');
  ctx.fillStyle = lip;
  ctx.fillRect(-lw / 2, -13, lw, 27);
  ctx.strokeStyle = 'rgba(246,214,148,0.46)';
  ctx.lineWidth = 1.1;
  ctx.strokeRect(-lw / 2, -13, lw, 27);
  ctx.fillStyle = rg;
  ctx.fillRect(-rw / 2, -13, rw, 27);
  ctx.restore();
  // A soft shadow under the lid rim on the front face.
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(-w / 2 + 2, -h * 0.5 + 16, w - 4, 9);

  // Hanging tag.
  if (tag) {
    ctx.save();
    ctx.translate(w * 0.34, h * 0.08);
    ctx.rotate(0.12);
    ctx.strokeStyle = 'rgba(235,204,140,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-6, -62);
    ctx.quadraticCurveTo(4, -24, 0, 0);
    ctx.stroke();
    ctx.fillStyle = '#f2e5c8';
    ctx.fillRect(-38, 0, 76, 40);
    ctx.strokeStyle = 'rgba(150,116,63,0.5)';
    ctx.strokeRect(-38, 0, 76, 40);
    setFont(ctx, 13, FONTS.serif, 500);
    ctx.fillStyle = '#4b402c';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, 26);
    ctx.restore();
  }

  // If open, a warm light column and a tiny star.
  if (open > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lg = ctx.createLinearGradient(0, -h * 0.5 - open * s * 0.6, 0, -h * 0.5 - s * 1.6);
    lg.addColorStop(0, hexA('#ffe3a5', 0.4 * open));
    lg.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(-w * 0.28, -h * 0.5 - open * s * 0.4);
    ctx.lineTo(w * 0.28, -h * 0.5 - open * s * 0.4);
    ctx.lineTo(w * 0.12, -h * 0.5 - open * s * 1.6);
    ctx.lineTo(-w * 0.12, -h * 0.5 - open * s * 1.6);
    ctx.closePath();
    ctx.fill();
    drawStar(ctx, starSpr, 0, -h * 0.5 - open * s * 0.85, 50 + 18 * Math.sin(t * 3), t * 0.3, open);
    ctx.restore();
  }

  ctx.restore();
}

export function makeMeteors() {
  const rnd = mulberry32(881122);
  const out = [];
  for (let i = 0; i < 48; i++) {
    out.push({
      start: 33.4 + rnd() * 12.4,
      x: 350 + rnd() * 1700,
      y: -100 + rnd() * 440,
      angle: Math.PI * (0.72 + rnd() * 0.12),
      speed: 1000 + rnd() * 1500,
      len: 220 + rnd() * 480,
      width: 1 + rnd() * 3,
      life: 0.6 + rnd() * 0.8,
      warm: rnd() > 0.22,
      photo: null,
    });
  }
  // A steady choreographed shower so the sky never feels empty.
  for (let i = 0; i < 24; i++) {
    out.push({
      start: 33.7 + i * 0.44,
      x: 1150 + (i * 197) % 760,
      y: -80 + (i * 73) % 300,
      angle: Math.PI * (0.745 + (i % 4) * 0.012),
      speed: 1150 + (i % 5) * 130,
      len: 300 + (i % 4) * 130,
      width: 1.6 + (i % 3) * 0.8,
      life: 0.9 + (i % 3) * 0.12,
      warm: i % 5 !== 0,
      photo: null,
    });
  }
  out.push({ start: 34.0, x: 1320, y: -40, angle: Math.PI * 0.77, speed: 1560, len: 610, width: 3.4, life: 1.0, warm: true, photo: null });
  out.push({ start: 39.6, x: 1760, y: 0, angle: Math.PI * 0.775, speed: 1500, len: 620, width: 4.6, life: 1.1, warm: true, photo: null });
  out.push({ start: 43.9, x: 1880, y: 300, angle: Math.PI * 0.775, speed: 1100, len: 700, width: 7, life: 1.15, warm: true, photo: null, big: true });
  return out;
}

export function drawMeteors(ctx, meteors, t, alpha = 1, images = null) {
  if (alpha <= 0.001) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const m of meteors) {
    const age = t - m.start;
    if (age < 0 || age > 1.8) continue;
    const life = clamp(age / m.life);
    const fade = life < 1 ? 1 - ease.inCubic(life) : 0;
    if (fade <= 0) continue;
    const travel = m.speed * age;
    const x = m.x + Math.cos(m.angle) * travel;
    const y = m.y + Math.sin(m.angle) * travel;
    const tx = x - Math.cos(m.angle) * m.len * (0.6 + 0.4 * fade);
    const ty = y - Math.sin(m.angle) * m.len * (0.6 + 0.4 * fade);
    const grad = ctx.createLinearGradient(tx, ty, x, y);
    const col = m.warm ? '255,224,160' : '196,242,230';
    grad.addColorStop(0, `rgba(${col},0)`);
    grad.addColorStop(0.7, `rgba(${col},${0.22 * fade * alpha})`);
    grad.addColorStop(1, `rgba(${col},${0.9 * fade * alpha})`);
    ctx.strokeStyle = grad;
    ctx.lineWidth = m.width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(x, y);
    ctx.stroke();

    // Tail sparks.
    for (let k = 0; k < 4; k++) {
      const u = hash(m.start * 13 + k * 7);
      const px = lerp(tx, x, u);
      const py = lerp(ty, y, u) + Math.sin(u * 20 + t * 4) * 6;
      drawSprite(ctx, m.warm ? starSpr : coolSpr, px, py, (m.width + 2) * 5, 0.25 * fade * alpha);
    }
    drawSprite(ctx, m.warm ? starSpr : coolSpr, x, y, (m.big ? 160 : 80) * fade, 0.95 * alpha);
    if (m.big) {
      drawStar(ctx, starSpr, x, y, 240 * fade, t * 0.6, 0.8 * alpha);
      const g = ctx.createRadialGradient(x, y, 0, x, y, 280);
      g.addColorStop(0, `rgba(255,235,185,${0.35 * fade})`);
      g.addColorStop(1, 'rgba(255,220,150,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 280, 0, TAU);
      ctx.fill();
    }
    if (m.photo && images) {
      const w = 46, h = 56;
      ctx.globalAlpha = 0.8 * fade * alpha;
      ctx.fillStyle = '#f3e6c9';
      ctx.fillRect(x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 6);
      spriteImage(ctx, images[m.photo], x - w / 2, y - h / 2, w, h, 1);
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

export function makeWishParticles(textStr, opts = {}) {
  const {
    size = 108, family = FONTS.serif, weight = 600, color = '#f7e7c4',
    step = 4, max = 4300, letterSpacing = 6,
  } = opts;
  const c = document.createElement('canvas');
  c.width = 1600;
  c.height = 360;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `${weight} ${size}px ${family}`;
  if ('letterSpacing' in g) g.letterSpacing = `${letterSpacing}px`;
  g.fillText(textStr, c.width / 2, c.height / 2);
  const data = g.getImageData(0, 0, c.width, c.height).data;
  const pts = [];
  const rnd = mulberry32(778899);
  for (let y = 0; y < c.height; y += step) {
    for (let x = 0; x < c.width; x += step) {
      const a = data[(y * c.width + x) * 4 + 3];
      if (a > 110) {
        pts.push({
          x: x - c.width / 2 + (rnd() - 0.5) * 1.6,
          y: y - c.height / 2 + (rnd() - 0.5) * 1.6,
          phase: rnd() * TAU,
          size: 2.2 + rnd() * 3.6,
          delay: (x / c.width) * 0.45 + rnd() * 0.35,
          from: rnd(),
          color: rnd() > 0.7 ? color : (rnd() > 0.5 ? '#ffe7ae' : '#d6f0e2'),
        });
        if (pts.length >= max) break;
      }
    }
    if (pts.length >= max) break;
  }
  return { w: c.width, h: c.height, pts };
}

export function drawWishParticles(ctx, wish, t, start, assembleDur, x, y, opts = {}) {
  const {
    alpha = 1, scale = 1, progress = null, glow = 1, drift = 1,
  } = opts;
  if (alpha <= 0.001) return;
  const p = progress == null ? clamp((t - start) / assembleDur) : progress;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const q of wish.pts) {
    const pp = clamp((p * 1.55 - q.delay) / 0.7);
    if (pp <= 0) continue;
    const e = ease.outCubic(pp);
    const ang = q.phase + q.from * TAU;
    // Start as an enlarged ghost of the wish, drifting down into the glyphs.
    const sx = x + q.x * 1.3 + Math.cos(ang) * (90 + q.from * 170);
    const sy = y + q.y * 1.3 - 150 - q.from * 230 + Math.sin(ang) * 46;
    const px = lerp(sx, x + q.x * scale, e) + Math.sin(t * 0.7 + q.phase) * 1.6 * drift;
    const py = lerp(sy, y + q.y * scale, e) + Math.cos(t * 0.8 + q.phase) * 1.4 * drift;
    const shimmer = 0.65 + 0.35 * Math.sin(t * 2.2 + q.phase);
    const a = (0.3 + 0.7 * e) * shimmer * alpha;
    const spr = q.color === '#d6f0e2' ? coolSpr : starSpr;
    drawSprite(ctx, spr, px, py, q.size * 4.6, a);
  }
  ctx.restore();
}

export function drawCutFlash(ctx, t, cut, opts = {}) {
  const { color = '255,231,180', strength = 0.6, dur = 0.55 } = opts;
  if (t < cut || t > cut + dur) return;
  const p = (t - cut) / dur;
  const a = Math.pow(1 - p, 2.4) * strength;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(W * 0.5, H * 0.5, 0, W * 0.5, H * 0.5, W * 0.62);
  g.addColorStop(0, `rgba(${color},${a})`);
  g.addColorStop(0.3, `rgba(${color},${a * 0.35})`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Speed streaks.
  ctx.strokeStyle = `rgba(${color},${a * 0.32})`;
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * TAU + 0.12;
    const r0 = 100 + p * 540;
    const r1 = r0 + 180 + p * 380;
    ctx.beginPath();
    ctx.moveTo(W / 2 + Math.cos(ang) * r0, H / 2 + Math.sin(ang) * r0);
    ctx.lineTo(W / 2 + Math.cos(ang) * r1, H / 2 + Math.sin(ang) * r1);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawBottomBrand(ctx, t, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(248,232,199,0.55)';
  setFont(ctx, 13, FONTS.serif, 500);
  ctx.textAlign = 'left';
  ctx.fillText('把祝福，点亮成一棵树', 60, H - 82);
  spacedText(ctx, 'STARLIT GIFT', 60, H - 62, 7.5, 'rgba(215,190,135,0.35)', 2, FONTS.mono, 400);
  ctx.restore();
}

function fourPointStar(ctx, x, y, r, rot, alpha) {
  if (alpha <= 0.005 || r <= 0.5) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const rr = i % 2 ? r * 0.14 : r;
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, `rgba(255,252,240,${alpha})`);
  g.addColorStop(0.48, `rgba(255,226,160,${alpha})`);
  g.addColorStop(1, `rgba(255,214,140,${alpha * 0.8})`);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = `rgba(255,246,220,${alpha * 0.65})`;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

export function drawEndCard(ctx, t, localT, opts) {
  const { images, alpha = 1 } = opts;
  if (alpha <= 0.001) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  // Deep green field with a horizon glow.
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#041310');
  g.addColorStop(0.55, '#061c17');
  g.addColorStop(1, '#020c0a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const r = ctx.createRadialGradient(W * 0.72, H * 0.48, 0, W * 0.72, H * 0.48, W * 0.55);
  r.addColorStop(0, 'rgba(217,165,82,0.13)');
  r.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = r;
  ctx.fillRect(0, 0, W, H);

  // Box and rising star.
  const boxP = clamp(localT / 0.8);
  const e = ease.outCubic(boxP);
  drawGiftBox(ctx, W * 0.29, H * 0.56, 330, -0.04, {
    t, alpha, ribbon: clamp((localT - 0.1) / 0.8), open: 0, glow: 1,
  });
  // A wish escapes the box and hangs above it.
  const starP = clamp((localT - 0.35) / 0.7);
  if (starP > 0) {
    const sx = W * 0.29 + 4, sy = H * 0.56 - 300 - 9 * Math.sin(t * 1.4);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const beam = ctx.createLinearGradient(0, H * 0.56 - 120, 0, sy - 30);
    beam.addColorStop(0, `rgba(255,222,158,${0.075 * starP})`);
    beam.addColorStop(1, 'rgba(255,222,158,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(sx - 66, H * 0.56 - 100);
    ctx.lineTo(sx + 66, H * 0.56 - 100);
    ctx.lineTo(sx + 22, sy - 56);
    ctx.lineTo(sx - 22, sy - 56);
    ctx.closePath();
    ctx.fill();
    drawSprite(ctx, starSpr, sx, sy, 170, starP * 0.38);
    fourPointStar(ctx, sx, sy, 58 + 5 * Math.sin(t * 2), Math.PI / 4 + Math.sin(t * 0.35) * 0.12, starP);
    fourPointStar(ctx, sx - 112, sy + 50, 16, 0.3, starP * 0.55);
    fourPointStar(ctx, sx + 90, sy - 38, 11, -0.2, starP * 0.45);
    ctx.restore();
  }
  // Floating wish stars around the box.
  for (let i = 0; i < 22; i++) {
    const a = hash(i * 3.7) * TAU;
    const rad = 160 + hash(i * 8.1) * 260;
    const x = W * 0.29 + Math.cos(a) * rad + Math.sin(t * 0.7 + i) * 10;
    const y = H * 0.5 + Math.sin(a) * rad * 0.55 + Math.cos(t * 0.8 + i) * 8 - localT * 12;
    drawSprite(ctx, i % 3 ? starSpr : coolSpr, x, y, 9 + hash(i) * 12, 0.25 + 0.25 * Math.sin(t + i));
  }

  // Copy block.
  const cp = clamp((localT - 0.08) / 0.55);
  ctx.save();
  ctx.beginPath();
  ctx.rect(W * 0.53, H * 0.22, 760 * ease.outCubic(cp), 560);
  ctx.clip();
  spacedText(ctx, 'STARLIT GIFT', W * 0.54, H * 0.34, 12, 'rgba(232,198,128,0.72)', 6, FONTS.mono, 500);
  setFont(ctx, 92, FONTS.serif, 600);
  ctx.fillStyle = '#f8eed7';
  ctx.textAlign = 'left';
  ctx.fillText('把祝福', W * 0.54, H * 0.47);
  ctx.fillText('点亮成一棵树', W * 0.54, H * 0.58);
  ctx.restore();

  const cp2 = clamp((localT - 0.32) / 0.45);
  ctx.save();
  ctx.globalAlpha = alpha * cp2;
  ctx.strokeStyle = 'rgba(240,202,126,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(W * 0.54, H * 0.645);
  ctx.lineTo(W * 0.54 + 420 * ease.outCubic(cp2), H * 0.645);
  ctx.stroke();
  setFont(ctx, 27, FONTS.serif, 500);
  ctx.fillStyle = 'rgba(245,234,209,0.9)';
  ctx.fillText('做一份会发光的圣诞礼物', W * 0.54, H * 0.71);
  setFont(ctx, 15, FONTS.sans, 400);
  ctx.fillStyle = 'rgba(199,218,207,0.62)';
  ctx.fillText('圣诞回忆礼盒 · 最多 12 张照片 · 一段想说的话', W * 0.54, H * 0.755);
  spacedText(ctx, 'BEST WISHES  /  2026', W * 0.54, H * 0.815, 9, 'rgba(219,190,128,0.5)', 2.6, FONTS.mono, 400);
  ctx.restore();

  // Tiny photo strip as proof of the product.
  const sp = clamp((localT - 0.5) / 0.45);
  if (sp > 0) {
    const keys = ['handsLights', 'rain', 'cozy'];
    for (let i = 0; i < 3; i++) {
      const w = 104, h = 130;
      const x = W * 0.55 + i * (w + 24);
      const y = H * 0.84 + (1 - ease.outCubic(clamp(sp * 1.4 - i * 0.15))) * 40;
      ctx.save();
      ctx.globalAlpha = alpha * clamp(sp * 1.6 - i * 0.15);
      ctx.fillStyle = '#f3e6c9';
      ctx.fillRect(x - 5, y - 5, w + 10, h + 10);
      spriteImage(ctx, images[keys[i]], x, y, w, h, 1);
      ctx.strokeStyle = 'rgba(160,125,66,0.4)';
      ctx.strokeRect(x - 5, y - 5, w + 10, h + 10);
      ctx.restore();
    }
    spacedText(ctx, 'DEMO PHOTOS  ·  PEXELS / UNSPLASH', W - 60, H - 36, 7, 'rgba(188,204,193,0.3)', 1.6, FONTS.mono, 400, 'right');
  }

  drawFrame(ctx, t, alpha * 0.7);
  ctx.restore();
}
