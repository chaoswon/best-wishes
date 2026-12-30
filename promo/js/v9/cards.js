// Big cards: 4 layouts, slam-in typography, echo type, speed lines.
// Vertical frame: 1080 x 1920.
import { TAU, clamp, lerp, smoothstep, ease, roundRect, hexA } from '../util.js';
import { C, F, font, text, spaced } from './atoms.js';

export const CW = 1080;
export const CH = 1920;

const DARK = '#0c0a08';
const PAPER = '#efe7d8';
const INK = '#141210';
const GOLD = '#f2cf87';

function slam(p) {
  // 1.55 -> 1 with an aggressive outExpo and a hard alpha cut-in.
  const e = ease.outExpo(clamp(p));
  return { scale: 1.55 - 0.55 * e, alpha: clamp(p * 2.6) };
}

function fitSize(ctx, str, maxW, base, family, weight) {
  font(ctx, base, family, weight);
  const w = ctx.measureText(str).width;
  return w > maxW ? (base * maxW) / w : base;
}

function speedLines(ctx, y, p, color, alpha = 1) {
  if (p <= 0 || p >= 1) return;
  const e = 1 - Math.pow(1 - p, 2);
  const a = (1 - p) * alpha;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = hexA(color, 0.5 * a);
  for (let i = 0; i < 14; i++) {
    const yy = y - 120 + i * 34;
    const len = 120 + (i % 5) * 130;
    const off = ((i * 97) % 220) - 110;
    const x0 = 90 + off + e * 260;
    ctx.globalAlpha = a * (0.25 + 0.55 * ((i * 37) % 10) / 10);
    ctx.fillRect(x0, yy, len * (0.4 + e * 0.9), 2.4);
  }
  ctx.restore();
}

function echo(ctx, str, size, y, color, u, alpha = 0.055, drift = 90) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  font(ctx, size, F.serif, 600);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const w = ctx.measureText(str).width + 220;
  const off = -((u * drift) % w);
  for (let i = -1; i < 3; i++) {
    ctx.strokeText(str, off + i * w, y);
  }
  ctx.restore();
}

function frameMarks(ctx, color, index, total, opts = {}) {
  const { alpha = 1, dark = false } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.save();
  ctx.globalAlpha = 0.5;
  text(ctx, index, CW - 30, CH - 70, 430, hexA(color, 0.075), F.mono, 700, 'right');
  ctx.restore();
  ctx.fillStyle = hexA(color, 0.22);
  ctx.fillRect(88, 150, 904, 1);
  // bottom
  spaced(ctx, 'STEP', 88, 1826, 15, hexA(color, 0.5), 4, F.mono, 500);
  text(ctx, `${index} / ${total}`, 88, 1866, 26, hexA(color, 0.82), F.mono, 500);
  ctx.fillStyle = hexA(color, 0.22);
  ctx.fillRect(88, 1790, 904, 1);
  // right bottom tick scale
  for (let i = 0; i < total; i++) {
    const on = i < Number(index);
    ctx.fillStyle = hexA(color, on ? 0.8 : 0.22);
    ctx.fillRect(700 + i * 26, 1846, 18, on ? 4 : 2);
  }
  ctx.restore();
}

export function drawCard(ctx, u, card, index, total) {
  const layout = card.layout % 4;
  const accent = card.accent || GOLD;
  const field = layout === 0 ? accent : layout === 1 ? PAPER : DARK;
  const ink = layout === 0 ? INK : layout === 1 ? '#1a1813' : '#f7f1e4';
  const keywordColor = layout === 0 ? INK : layout === 1 ? '#96682a' : accent;

  ctx.save();
  ctx.fillStyle = field;
  ctx.fillRect(0, 0, CW, CH);

  // field texture
  if (layout === 0) {
    const g = ctx.createLinearGradient(0, 0, CW, CH);
    g.addColorStop(0, 'rgba(255,255,255,0.18)');
    g.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CW, CH);
  } else if (layout === 1) {
    const g = ctx.createRadialGradient(CW * 0.8, CH * 0.12, 40, CW * 0.8, CH * 0.12, CW * 1.15);
    g.addColorStop(0, 'rgba(255,250,236,0.62)');
    g.addColorStop(0.55, 'rgba(248,240,222,0.2)');
    g.addColorStop(1, 'rgba(224,208,178,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CW, CH);
    const edge = ctx.createLinearGradient(0, CH * 0.55, 0, CH);
    edge.addColorStop(0, 'rgba(196,178,146,0)');
    edge.addColorStop(1, 'rgba(178,158,124,0.28)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, CH * 0.55, CW, CH * 0.45);
  } else {
    const g = ctx.createRadialGradient(CW * 0.66, CH * 0.3, 20, CW * 0.66, CH * 0.3, CW * 0.95);
    g.addColorStop(0, hexA(accent, 0.16));
    g.addColorStop(0.5, hexA(accent, 0.04));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CW, CH);
    ctx.strokeStyle = hexA(ink, 0.05);
    ctx.lineWidth = 1;
    for (let x = 0; x <= CW; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CH);
      ctx.stroke();
    }
  }

  // echo type
  const echoY = layout === 1 ? 1560 : layout === 3 ? 1200 : 1260;
  echo(ctx, card.keyword, layout === 1 ? 460 : 540, echoY, ink, u,
    layout === 0 ? 0.07 : layout === 1 ? 0.035 : 0.055, layout === 1 ? 110 : 80);

  const align = layout === 3 ? 'center' : 'left';
  const x = align === 'center' ? CW / 2 : 88;

  // line 1
  const p1 = clamp(u / 0.13);
  const s1 = slam(p1);
  ctx.save();
  ctx.translate(x, 740);
  ctx.scale(s1.scale, s1.scale);
  ctx.globalAlpha = s1.alpha;
  ctx.textAlign = align;
  font(ctx, 58, F.sans, 500);
  ctx.fillStyle = hexA(ink, 0.72);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '10px';
  ctx.fillText(card.line, 0, 0);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.restore();
  speedLines(ctx, 700, p1, ink, 0.5);

  // keyword
  const p2 = clamp((u - 0.5) / 0.15);
  const s2 = slam(p2);
  const size = fitSize(ctx, card.keyword, layout === 3 ? 940 : 900, 172, F.serif, 600);
  ctx.save();
  ctx.translate(x, 960);
  ctx.scale(s2.scale, s2.scale);
  ctx.globalAlpha = s2.alpha;
  ctx.textAlign = align;
  font(ctx, size, F.serif, 600);
  ctx.fillStyle = keywordColor;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(card.keyword, 0, 0);
  ctx.restore();
  speedLines(ctx, 900, clamp((u - 0.46) / 0.28), layout === 0 ? ink : accent, 1);

  // underline that wipes in after the keyword lands
  const wp = ease.outCubic(clamp((u - 0.62) / 0.2));
  if (wp > 0) {
    ctx.save();
    ctx.fillStyle = layout === 0 ? ink : layout === 1 ? keywordColor : accent;
    const w = (layout === 3 ? 420 : 300) * wp;
    const ux = align === 'center' ? CW / 2 - w / 2 : 88;
    ctx.fillRect(ux, 1020, w, 6);
    ctx.restore();
  }

  // suffix note
  const p3 = smoothstep(0.72, 0.92, u);
  if (card.sub) {
    ctx.save();
    ctx.globalAlpha = p3 * 0.8;
    text(ctx, card.sub, align === 'center' ? CW / 2 : 92, 1096, 30, hexA(ink, 0.62), F.sans, 400, align);
    ctx.restore();
  }

  frameMarks(ctx, ink, String(index).padStart(2, '0'), total, { alpha: smoothstep(0.05, 0.3, u) });

  // entry flash
  if (u < 0.18) {
    ctx.save();
    ctx.globalAlpha = (1 - u / 0.18) * 0.55;
    ctx.fillStyle = layout === 2 || layout === 3 ? '#fff3dd' : '#ffffff';
    ctx.fillRect(0, 0, CW, CH);
    ctx.restore();
  }
  ctx.restore();
}

export function drawMoreCard(ctx, u) {
  ctx.save();
  ctx.fillStyle = DARK;
  ctx.fillRect(0, 0, CW, CH);
  const g = ctx.createRadialGradient(CW * 0.5, CH * 0.44, 20, CW * 0.5, CH * 0.44, CW * 1.0);
  g.addColorStop(0, hexA(GOLD, 0.2));
  g.addColorStop(0.5, hexA(GOLD, 0.05));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CW, CH);

  echo(ctx, '还有更多？', 470, 1180, GOLD, u, 0.05, 120);

  const p1 = clamp(u / 0.14);
  const s1 = slam(p1);
  ctx.save();
  ctx.translate(CW / 2, 860);
  ctx.scale(s1.scale, s1.scale);
  ctx.globalAlpha = s1.alpha;
  text(ctx, '还有', 0, 0, 74, hexA('#f7f1e4', 0.72), F.sans, 500, 'center');
  ctx.restore();

  const p2 = clamp((u - 0.28) / 0.16);
  const s2 = slam(p2);
  ctx.save();
  ctx.translate(CW / 2, 1060);
  ctx.scale(s2.scale, s2.scale);
  ctx.globalAlpha = s2.alpha;
  text(ctx, '更多？', 0, 0, 250, GOLD, F.serif, 600, 'center');
  ctx.restore();

  frameMarks(ctx, '#f7f1e4', '11', 11, { alpha: 1 });
  ctx.restore();
}

export function drawFlashCard(ctx, u, label, i) {
  const palettes = [
    [GOLD, INK], [PAPER, '#1a1813'], [DARK, GOLD], ['#9de1c5', '#06231d'],
    [DARK, '#ef9b8f'], ['#f6ead0', '#1a1813'], [DARK, GOLD], [GOLD, INK],
  ];
  const [bg, fg] = palettes[i % palettes.length];
  ctx.save();
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CW, CH);
  if (i % 3 === 2) {
    const g = ctx.createRadialGradient(CW * 0.5, CH * 0.5, 20, CW * 0.5, CH * 0.5, CW);
    g.addColorStop(0, hexA(fg, 0.16));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CW, CH);
  }
  // big numeral ring
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.strokeStyle = fg;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(CW / 2, CH / 2, 300 + 30 * clamp(u / 0.25), 0, TAU);
  ctx.stroke();
  ctx.restore();

  const p = clamp(u / 0.12);
  const e = ease.outExpo(p);
  const size = fitSize(ctx, label, 860, 230, F.serif, 600);
  ctx.save();
  ctx.translate(CW / 2, CH / 2 + size * 0.34);
  ctx.scale(1.4 - 0.4 * e, 1.4 - 0.4 * e);
  ctx.globalAlpha = clamp(p * 3);
  text(ctx, label, 0, 0, size, fg, F.serif, 600, 'center');
  ctx.restore();

  text(ctx, String(i + 1).padStart(2, '0'), CW / 2, CH / 2 - 300, 22, hexA(fg, 0.6), F.mono, 500, 'center');
  if (u < 0.08) {
    ctx.globalAlpha = (1 - u / 0.08) * 0.7;
    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(0, 0, CW, CH);
  }
  ctx.restore();
}
