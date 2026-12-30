import {
  TAU, clamp, lerp, smoothstep, ease, mulberry32, hash, hexA,
  FONTS, setFont, spacedText, makeGlowSprite, makeStarSprite,
  drawSprite, drawStar, circle, roundRect,
} from './util.js';

// 21 landmarks in a local space (x right, y down), wrist at roughly (0, 205).
// Poses are hand-authored rather than solved, so their silhouettes stay readable.
export const POSES = {
  open: [
    [0, 205],
    [-62, 148], [-98, 92], [-122, 48], [-136, 12],
    [-68, -22], [-80, -94], [-86, -137], [-90, -174],
    [-20, -36], [-26, -114], [-29, -160], [-31, -199],
    [28, -26], [28, -101], [27, -146], [26, -182],
    [70, -4], [77, -60], [80, -96], [82, -126],
  ],
  fist: [
    [0, 205],
    [-60, 145], [-94, 96], [-104, 58], [-58, 44],
    [-66, -38], [-70, -2], [-52, 26], [-26, 40],
    [-18, -52], [-20, -16], [-4, 16], [22, 32],
    [30, -44], [34, -10], [46, 20], [58, 34],
    [68, -22], [76, 2], [82, 24], [86, 38],
  ],
  pinch: [
    [0, 205],
    [-62, 145], [-95, 90], [-112, 48], [-96, 4],
    [-66, -22], [-72, -82], [-90, -52], [-96, 4],
    [-18, -36], [-16, -108], [-14, -152], [-12, -190],
    [28, -26], [32, -96], [34, -140], [36, -176],
    [68, -4], [76, -55], [80, -90], [82, -120],
  ],
  wave: [
    [0, 205],
    [-66, 150], [-108, 96], [-140, 58], [-158, 30],
    [-82, -20], [-102, -92], [-112, -136], [-118, -172],
    [-24, -38], [-40, -118], [-47, -165], [-51, -204],
    [32, -28], [42, -104], [49, -150], [54, -188],
    [76, -2], [94, -58], [104, -96], [110, -130],
  ],
  release: [
    [0, 205],
    [-64, 150], [-102, 96], [-128, 52], [-142, 20],
    [-72, -22], [-88, -90], [-98, -132], [-104, -166],
    [-20, -38], [-30, -112], [-37, -156], [-42, -192],
    [28, -28], [34, -98], [38, -142], [42, -176],
    [70, -4], [82, -58], [88, -93], [92, -122],
  ],
};

const CHAINS = [
  [0, 1, 2, 3, 4],
  [0, 5, 6, 7, 8],
  [0, 9, 10, 11, 12],
  [0, 13, 14, 15, 16],
  [0, 17, 18, 19, 20],
];

const TIPS = [4, 8, 12, 16, 20];

const BONES = [];
for (const chain of CHAINS) {
  for (let i = 0; i < chain.length - 1; i++) BONES.push([chain[i], chain[i + 1]]);
}

export function blendPose(a, b, p) {
  const q = clamp(p);
  return a.map((pt, i) => [lerp(pt[0], b[i][0], q), lerp(pt[1], b[i][1], q)]);
}

export function handPose(name, mixName, p) {
  if (!mixName) return POSES[name];
  return blendPose(POSES[name], POSES[mixName], p);
}

function smoothPath(ctx, pts, tension = 0.5) {
  const n = pts.length;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const cp1x = p1[0] + (p2[0] - p0[0]) / 6 * tension;
    const cp1y = p1[1] + (p2[1] - p0[1]) / 6 * tension;
    const cp2x = p2[0] - (p3[0] - p1[0]) / 6 * tension;
    const cp2y = p2[1] - (p3[1] - p1[1]) / 6 * tension;
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2[0], p2[1]);
  }
  ctx.closePath();
}

const goldSprite = makeGlowSprite('rgba(255,244,214,1)', 'rgba(255,204,112,0.45)', 64);
const starSprite = makeStarSprite('rgba(255,247,225,1)', 160);
const whiteSprite = makeGlowSprite('rgba(235,255,248,1)', 'rgba(150,220,200,0.45)', 64);

const OPEN_PALM_OUTLINE = [
  [0, 205], [-62, 148], [-98, 92], [-68, -22], [-20, -36], [28, -26], [70, -4], [58, 104],
];
const FIST_PALM_OUTLINE = [
  [0, 196], [-72, 132], [-88, 48], [-62, -38], [0, -58], [64, -38], [88, 46], [72, 132],
];

export function createHand() {
  const rnd = mulberry32(77331);
  const dust = [];
  for (let i = 0; i < 120; i++) {
    dust.push({
      bone: Math.floor(rnd() * BONES.length),
      u: rnd(),
      offset: (rnd() - 0.5) * 26,
      speed: 0.08 + rnd() * 0.18,
      phase: rnd() * TAU,
      size: 1.4 + rnd() * 3.4,
      warm: rnd() > 0.35,
    });
  }
  const trails = [];
  for (let i = 0; i < 70; i++) {
    trails.push({ tip: Math.floor(rnd() * 5), life: rnd(), speed: 0.4 + rnd() * 0.6, spread: rnd() - 0.5, size: 1 + rnd() * 2.6 });
  }
  return { dust, trails };
}

function drawFistShape(ctx, t, accent) {
  // Back of a clenched fist: a tapered palm mass, four knuckles, a tucked thumb.
  const pts = [
    [-78, 44], [-76, -20], [-64, -50], [-38, -62], [0, -68], [38, -62],
    [64, -50], [76, -20], [78, 44], [68, 112], [46, 142], [40, 212],
    [-40, 212], [-46, 142], [-68, 112],
  ];
  const palm = ctx.createLinearGradient(-70, -50, 70, 150);
  palm.addColorStop(0, '#165044');
  palm.addColorStop(0.42, '#0d372e');
  palm.addColorStop(1, '#08261f');
  smoothPath(ctx, pts, 0.45);
  ctx.fillStyle = palm;
  ctx.fill();
  ctx.strokeStyle = hexA(accent, 0.46);
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Wrist crease.
  ctx.strokeStyle = 'rgba(0,0,0,0.26)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-42, 146);
  ctx.quadraticCurveTo(0, 158, 42, 146);
  ctx.stroke();

  // Knuckles: four soft bumps along the top edge.
  for (let i = 0; i < 4; i++) {
    const kx = [-57, -19, 19, 57][i];
    const ky = -55 + Math.abs(kx) * 0.04;
    ctx.fillStyle = palm;
    circle(ctx, kx, ky, 17);
    ctx.fill();
    ctx.strokeStyle = hexA(accent, 0.38);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(kx, ky, 17, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    drawSprite(ctx, goldSprite, kx, ky - 8, 30, 0.55);
    // A small shadow under the knuckle.
    ctx.strokeStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath();
    ctx.arc(kx, ky + 4, 12, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }

  // Folded finger grooves.
  for (const x of [-38, 0, 38]) {
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x, -36);
    ctx.quadraticCurveTo(x + 2, 6, x + 1, 66);
    ctx.stroke();
    ctx.strokeStyle = hexA('#ffe4ab', 0.16);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 3, -34);
    ctx.quadraticCurveTo(x + 5, 6, x + 4, 64);
    ctx.stroke();
  }

  // Thumb tucked along the left side.
  ctx.save();
  const thumb = ctx.createLinearGradient(-86, 20, -36, 90);
  thumb.addColorStop(0, '#1a5a4c');
  thumb.addColorStop(1, '#0a2e27');
  ctx.beginPath();
  ctx.moveTo(-78, 62);
  ctx.bezierCurveTo(-88, 34, -78, 6, -56, 4);
  ctx.bezierCurveTo(-38, 2, -28, 22, -34, 44);
  ctx.bezierCurveTo(-48, 56, -64, 68, -68, 92);
  ctx.closePath();
  ctx.fillStyle = thumb;
  ctx.fill();
  ctx.strokeStyle = hexA(accent, 0.42);
  ctx.lineWidth = 1.3;
  ctx.stroke();
  // Nail hint.
  ctx.beginPath();
  ctx.ellipse(-52, 24, 11, 6, -0.35, 0, TAU);
  ctx.fillStyle = 'rgba(255,235,190,0.13)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,235,190,0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Crease between thumb and palm.
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-38, 44);
  ctx.quadraticCurveTo(-24, 58, -26, 92);
  ctx.stroke();
  ctx.restore();

  // Rim light: top and outer edge.
  ctx.strokeStyle = hexA('#ffe6b0', 0.5);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-76, 20);
  ctx.lineTo(-76, -20);
  ctx.quadraticCurveTo(-76, -50, -46, -50);
  ctx.lineTo(46, -50);
  ctx.quadraticCurveTo(76, -50, 76, -20);
  ctx.lineTo(76, 30);
  ctx.stroke();

  // Motes cling to the fist.
  for (let i = 0; i < 30; i++) {
    const a = hash(i * 9.3) * TAU + t * 0.35;
    const rr = 84 + hash(i * 2.7) * 46;
    const px = Math.cos(a) * rr;
    const py = 36 + Math.sin(a) * rr * 0.82;
    drawSprite(ctx, i % 4 ? goldSprite : whiteSprite, px, py, 4 + hash(i) * 8, 0.22 + 0.24 * Math.sin(t * 2 + i));
  }
}

function drawMeter(ctx, x, y, value, color) {
  ctx.strokeStyle = hexA('#f6d795', 0.22);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - 36, y + 4);
  ctx.lineTo(x + 36, y + 4);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 36, y + 4);
  ctx.lineTo(x - 36 + 72 * value, y + 4);
  ctx.stroke();
}

export function drawHand(ctx, hand, opts) {
  const {
    x, y, scale = 1, rot = 0, pose = 'open', mix = null, mixP = 0,
    t = 0, alpha = 1, label = 'OPEN_PALM', conf = 0.98,
    showLabel = true, glow = 1, pinchGlow = 0, fistGlow = 0, accent = '#f6d795',
    fistAmt = null, labelDX = null, labelDY = null,
  } = opts;
  if (alpha <= 0.001) return;

  const L = handPose(pose, mix, mixP);
  const fist = clamp(fistAmt == null ? (pose === 'fist' ? 1 : 0) : fistAmt);

  ctx.save();
  ctx.globalAlpha = alpha * (1 - fist * 0.94);
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  // Palm aura.
  const aura = ctx.createRadialGradient(0, 45, 20, 0, 45, 300);
  aura.addColorStop(0, hexA('#f7d88c', 0.16 * glow));
  aura.addColorStop(0.45, hexA('#e6b65d', 0.06 * glow));
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 45, 300, 0, TAU);
  ctx.fill();

  // Soft body of the hand. The outline bends toward a compact fist shape,
  // which keeps the silhouette readable even when the finger bones overlap.
  const palmPts = OPEN_PALM_OUTLINE.map((p, i) => [
    lerp(p[0], FIST_PALM_OUTLINE[i][0], fist),
    lerp(p[1], FIST_PALM_OUTLINE[i][1], fist),
  ]);
  smoothPath(ctx, palmPts, 0.55);
  const body = ctx.createLinearGradient(0, -80, 0, 220);
  body.addColorStop(0, hexA('#0d332c', 0.12));
  body.addColorStop(0.55, hexA('#123f35', 0.2));
  body.addColorStop(1, hexA('#0a2a24', 0.06));
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = hexA(accent, 0.24 + 0.22 * fist);
  ctx.lineWidth = 1.2 + 0.7 * fist;
  ctx.stroke();

  // Palm constellation.
  ctx.save();
  ctx.strokeStyle = hexA(accent, 0.11);
  ctx.lineWidth = 1;
  for (const [a, b] of [[0, 5], [0, 9], [0, 13], [0, 17], [5, 9], [9, 13], [13, 17]]) {
    ctx.beginPath();
    ctx.moveTo(L[a][0], L[a][1]);
    ctx.lineTo(L[b][0], L[b][1]);
    ctx.stroke();
  }
  ctx.restore();

  // Bones: a wide haze pass plus a crisp core. Folded fingers fade as the fist closes.
  for (const pass of [0, 1]) {
    ctx.strokeStyle = pass === 0
      ? hexA(accent, 0.12 * glow * (1 - 0.75 * fist))
      : hexA('#ffe8b0', 0.7 * (1 - 0.86 * fist));
    ctx.lineWidth = pass === 0 ? 11 : 1.35;
    ctx.lineCap = 'round';
    for (const chain of CHAINS) {
      ctx.beginPath();
      ctx.moveTo(L[chain[0]][0], L[chain[0]][1]);
      for (let i = 1; i < chain.length; i++) {
        const p = L[chain[i]];
        ctx.lineTo(p[0], p[1]);
      }
      ctx.stroke();
    }
  }

  // Drifting motes along the bones.
  for (const d of hand.dust) {
    const [a, b] = BONES[d.bone];
    const u = (d.u + t * d.speed) % 1;
    const px = lerp(L[a][0], L[b][0], u);
    const py = lerp(L[a][1], L[b][1], u);
    const nx = -(L[b][1] - L[a][1]);
    const ny = L[b][0] - L[a][0];
    const len = Math.hypot(nx, ny) || 1;
    const wobble = Math.sin(t * 1.5 + d.phase + d.u * 8) * d.offset;
    const ox = (nx / len) * wobble;
    const oy = (ny / len) * wobble;
    drawSprite(ctx, d.warm ? goldSprite : whiteSprite, px + ox, py + oy, d.size * 4.2, 0.42 * (1 - Math.abs(u - 0.5)));
  }

  // Joints. When the fist closes, the folded phalanges are hidden by the palm.
  const hiddenInFist = new Set([6, 7, 8, 10, 11, 12, 14, 15, 16, 18, 19, 20]);
  for (let i = 0; i < L.length; i++) {
    if (fist > 0.55 && hiddenInFist.has(i)) continue;
    const [px, py] = L[i];
    const tip = TIPS.includes(i);
    const knuckle = i === 5 || i === 9 || i === 13 || i === 17;
    const r = i === 0 ? 5.4 : tip ? 5.2 : knuckle ? 4.4 : 3.2;
    drawSprite(ctx, goldSprite, px, py, tip ? 34 : knuckle ? 30 : 22, (tip ? 0.95 : knuckle ? 0.9 : 0.66) * (1 - fist * 0.15));
    ctx.fillStyle = tip ? '#fff8e4' : '#ffe3a6';
    circle(ctx, px, py, r * (0.72 + 0.18 * Math.sin(t * 2.2 + i)));
    ctx.fill();
    if (tip && fist < 0.55) {
      ctx.strokeStyle = hexA(accent, 0.35);
      ctx.lineWidth = 1;
      circle(ctx, px, py, 11 + 3 * Math.sin(t * 2 + i));
      ctx.stroke();
    }
  }

  // Fingertip trails: more visible while waving, hidden inside a fist.
  for (const tr of hand.trails) {
    const tip = L[TIPS[tr.tip]];
    const px = tip[0] + tr.spread * 65;
    const py = tip[1] - 25 - tr.life * 90;
    const a = (1 - tr.life) * 0.42 * (1 - fist);
    drawSprite(ctx, goldSprite, px, py, tr.size * 5, a);
  }

  // A compact fist replaces the open skeleton as the gesture closes.
  if (fist > 0.005) {
    ctx.globalAlpha = alpha * fist;
    drawFistShape(ctx, t, accent);
    ctx.globalAlpha = alpha;
  }

  // Pinch spark.
  if (pinchGlow > 0.01) {
    const p = L[8];
    const pulse = 1 + 0.12 * Math.sin(t * 9);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawStar(ctx, starSprite, p[0], p[1], (64 + 24 * Math.sin(t * 4)) * pulse, t * 0.6, clamp(pinchGlow));
    ctx.strokeStyle = hexA('#ffe4a3', 0.55 * pinchGlow);
    ctx.lineWidth = 1.4;
    circle(ctx, p[0], p[1], 26 + 10 * (0.5 + 0.5 * Math.sin(t * 5)));
    ctx.stroke();
    circle(ctx, p[0], p[1], 44 + 14 * (0.5 + 0.5 * Math.sin(t * 5 - 1.2)));
    ctx.stroke();
    ctx.restore();
  }

  // Fist compression ring.
  if (fistGlow > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 3; k++) {
      const rr = 190 - k * 26 + 8 * Math.sin(t * 3 + k);
      ctx.strokeStyle = hexA('#f7d78d', (0.16 - k * 0.035) * fistGlow);
      ctx.lineWidth = 1;
      circle(ctx, 0, 40, rr);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();

  // Gesture HUD, drawn in screen space so it stays crisp.
  if (showLabel) {
    const ldx = labelDX ?? 168;
    const ldy = labelDY ?? 250;
    const lx = x + Math.cos(rot) * ldx * scale - Math.sin(rot) * ldy * scale;
    const ly = y + Math.sin(rot) * ldx * scale + Math.cos(rot) * ldy * scale;
    ctx.save();
    ctx.globalAlpha = alpha * 0.9;
    ctx.strokeStyle = hexA('#f6d795', 0.35);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(lx - 74, ly - 16);
    ctx.lineTo(lx - 74, ly + 15);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lx - 74, ly);
    ctx.lineTo(lx - 60, ly);
    ctx.stroke();
    ctx.fillStyle = hexA('#f6d795', 0.85);
    circle(ctx, lx - 56, ly - 3, 2.2);
    ctx.fill();
    setFont(ctx, 11, FONTS.mono, 500);
    ctx.fillStyle = hexA('#f7e7bf', 0.78);
    ctx.textAlign = 'left';
    ctx.fillText(label, lx - 47, ly);
    setFont(ctx, 9, FONTS.mono, 400);
    ctx.fillStyle = hexA('#b7c9bf', 0.65);
    ctx.fillText(`TRACKING  ${(conf * 100).toFixed(0)}%`, lx - 47, ly + 16);
    drawMeter(ctx, lx + 28, ly + 12, conf, hexA('#f6d795', 0.75));
    ctx.restore();
  }
}

export function pinchPointInScreen(opts) {
  const { x, y, scale = 1, rot = 0, pose = 'open', mix = null, mixP = 0 } = opts;
  const L = handPose(pose, mix, mixP);
  const p = L[8];
  const cos = Math.cos(rot), sin = Math.sin(rot);
  return {
    x: x + (p[0] * cos - p[1] * sin) * scale,
    y: y + (p[0] * sin + p[1] * cos) * scale,
  };
}
