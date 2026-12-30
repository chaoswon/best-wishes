// The 11 phone screens. Each draw function runs in screen-local space (0..754 x 0..1592)
// and is a pure function of (u = local seconds, t = global seconds).
import {
  TAU, clamp, lerp, smoothstep, ease, roundRect, hexA, FONTS,
  makeGlowSprite, makeStarSprite, drawSprite, drawStar, spriteImage,
} from '../util.js';
import {
  C, F, SW, SH, font, text, spaced, wrap, ring, dot, fourStar, panel, button,
  ghostChip, field, toast, ripple, tapRing, stepDots, spinner, statusBar, appBar,
  homeBar, screenBg, stars, makeStars,
} from './atoms.js';
import { makeTree, makeBranchLines, drawTree, treeOrnamentPos } from '../tree.js';
import { createHand, drawHand, pinchPointInScreen } from '../hand.js';
import { drawPrint, drawGiftBox, makeMeteors, drawMeteors, makeWishParticles, drawWishParticles } from '../ui.js';
import { IMG } from '../assets.js';

const TREE = makeTree(2300);
const BRANCHES = makeBranchLines();
const HAND = createHand();
const STARS_A = makeStars(11, 110);
const STARS_B = makeStars(29, 150);
const MET = makeMeteors().map((m) => ({ ...m, start: 0.4 + (m.start % 2.4) * 0.55 }));
const WISH = makeWishParticles('愿你被温柔拥抱', { size: 96, weight: 600, family: FONTS.serif, step: 4, letterSpacing: 4 });

const goldSpr = makeGlowSprite('rgba(255,243,210,1)', 'rgba(255,201,110,0.4)', 64);
const warmSpr = makeGlowSprite('rgba(255,224,160,1)', 'rgba(216,140,60,0.34)', 64);

const P = {
  handsLights: '圣诞灯下，第一次牵你的手',
  rain: '一起躲过雨的屋檐',
  cozy: '你煮的那杯热可可',
  hug: '抱一抱，就不冷了',
  cafe: '窗边的第三张桌子',
  festive: '第一棵一起装饰的树',
  gift: '偷偷放在你包里的礼物',
  starry: '去年那场没看成的雪',
  heart: '说好了明年还一起',
};

const GRID_KEYS = ['rain', 'cozy', 'handsLights', 'cafe', 'festive', 'hug'];

function glowBlob(ctx, x, y, r, color, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, hexA(color, a));
  g.addColorStop(0.45, hexA(color, a * 0.26));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function typed(str, u, start, dur) {
  const p = clamp((u - start) / dur);
  return str.slice(0, Math.round(p * str.length));
}

function caret(ctx, x, y, size, u, color = '#a8763a') {
  if (Math.sin(u * 9) > 0) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y - size * 0.78, 2.2, size * 0.94);
  }
}

function checkMark(ctx, x, y, s, color = C.ink, w = 3.4) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.5, y);
  ctx.lineTo(x - s * 0.08, y + s * 0.42);
  ctx.lineTo(x + s * 0.55, y - s * 0.44);
  ctx.stroke();
  ctx.restore();
}

function radio(ctx, x, y, on, size = 22) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, size / 2, 0, TAU);
  ctx.strokeStyle = on ? C.gold : 'rgba(245,236,214,0.32)';
  ctx.lineWidth = on ? 2.2 : 1.4;
  ctx.stroke();
  if (on) {
    ctx.beginPath();
    ctx.arc(x, y, size / 2 - 6, 0, TAU);
    ctx.fillStyle = C.gold;
    ctx.fill();
  }
  ctx.restore();
}

function shareCircle(ctx, x, y, glyph, label, p = 1) {
  ctx.save();
  ctx.globalAlpha = p;
  ctx.beginPath();
  ctx.arc(x, y, 42, 0, TAU);
  ctx.fillStyle = 'rgba(242,207,135,0.1)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,207,135,0.28)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  text(ctx, glyph, x, y + 9, 26, C.gold, F.serif, 600, 'center');
  text(ctx, label, x, y + 74, 19, C.muted, F.sans, 400, 'center');
  ctx.restore();
}

/* ═══ 01 guide ═══════════════════════════════════════════════════════════ */
function guide(ctx, u, t) {
  screenBg(ctx, t, { warm: 0.85 });
  stars(ctx, STARS_A, t, 0.55);
  drawTree(ctx, TREE, BRANCHES, {
    t, cx: SW / 2, baseY: 1520, height: 820, yaw: 0.32 + Math.sin(t * 0.18) * 0.03,
    progress: 1, mode: 'idle', opacity: 0.4, glow: 0.8, star: 0.55, showGround: false, ornaments: 0,
  });
  ctx.fillStyle = 'rgba(3,14,11,0.5)';
  ctx.fillRect(0, 0, SW, SH);

  const sp = ease.outCubic(clamp(u / 0.38));
  const sy = 420 + (1 - sp) * 460;
  ctx.save();
  panel(ctx, 0, sy, SW, SH - sy + 40, 44, { fill: '#0a2620', border: 'rgba(242,207,135,0.2)', top: 0.08, shadow: 50 });
  roundRect(ctx, SW / 2 - 38, sy + 18, 76, 6, 3);
  ctx.fillStyle = 'rgba(245,236,214,0.24)';
  ctx.fill();
  ctx.restore();

  const camOn = smoothstep(1.62, 1.95, u);
  text(ctx, '用手势打开礼盒', 46, sy + 96, 40, C.text, F.serif, 600);
  font(ctx, 21, F.sans, 400);
  ctx.fillStyle = C.muted;
  wrap(ctx, '开启摄像头，并在浏览器提示中允许访问。画面仅在本机用于识别手势。', 46, sy + 136, 600, 32);

  // camera preview
  const cx0 = 67, cy0 = sy + 206, cw = 620, chh = 340;
  ctx.save();
  roundRect(ctx, cx0, cy0, cw, chh, 28);
  ctx.fillStyle = '#041210';
  ctx.fill();
  ctx.clip();
  const cg = ctx.createRadialGradient(cx0 + cw / 2, cy0 + chh * 0.55, 10, cx0 + cw / 2, cy0 + chh * 0.55, cw * 0.6);
  cg.addColorStop(0, hexA('#1d6d5b', 0.34 * camOn));
  cg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = cg;
  ctx.fillRect(cx0, cy0, cw, chh);
  if (camOn > 0.02) {
    ctx.globalAlpha = camOn;
    drawHand(ctx, HAND, {
      x: cx0 + cw / 2, y: cy0 + chh * 0.86, scale: 0.66, rot: -0.03, pose: 'open', t,
      label: 'OPEN_PALM', conf: 0.98, glow: 1.1, showLabel: false,
    });
    ctx.globalAlpha = 1;
  }
  if (camOn > 0.02 && camOn < 1) {
    const sc = (u - 1.62) / 0.5;
    ctx.fillStyle = hexA('#9de1c5', 0.16 * (1 - sc));
    ctx.fillRect(cx0, cy0 + sc * chh, cw, 2);
  }
  ctx.restore();
  // brackets + border
  ctx.save();
  ctx.strokeStyle = camOn > 0.5 ? 'rgba(157,225,197,0.55)' : 'rgba(242,207,135,0.3)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, cx0, cy0, cw, chh, 28);
  ctx.stroke();
  ctx.lineWidth = 2.6;
  const bl = 30;
  for (const [bx, by, ax, ay] of [[cx0 + 16, cy0 + 16, 1, 1], [cx0 + cw - 16, cy0 + 16, -1, 1], [cx0 + 16, cy0 + chh - 16, 1, -1], [cx0 + cw - 16, cy0 + chh - 16, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(bx, by + ay * bl);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + ax * bl, by);
    ctx.stroke();
  }
  ctx.restore();
  if (camOn > 0.5) {
    ctx.save();
    ctx.globalAlpha = smoothstep(1.9, 2.1, u);
    roundRect(ctx, cx0 + 20, cy0 + 18, 132, 34, 17);
    ctx.fillStyle = 'rgba(8,30,24,0.86)';
    ctx.fill();
    dot(ctx, cx0 + 40, cy0 + 35, 5, C.mint);
    text(ctx, '识别中就绪', cx0 + 56, cy0 + 42, 17, C.mint, F.sans, 500);
    ctx.restore();
  }

  // gesture rows
  const rows = [['张掌', '拆开礼盒'], ['捏合', '翻阅照片'], ['握拳', '收下祝福']];
  rows.forEach((r, i) => {
    const ry = sy + 636 + i * 60;
    const on = i === 0 && u > 2.15;
    ctx.save();
    ctx.globalAlpha = smoothstep(0.2 + i * 0.06, 0.45 + i * 0.06, u);
    dot(ctx, 62, ry - 7, 4, on ? C.gold : 'rgba(242,207,135,0.4)');
    text(ctx, r[0], 82, ry, 23, on ? C.gold2 : C.text, F.sans, 600);
    text(ctx, r[1], 168, ry, 23, C.muted, F.sans, 400);
    if (on) {
      ctx.globalAlpha = smoothstep(2.15, 2.35, u);
      text(ctx, '已识别', 600, ry, 18, C.mint, F.sans, 500, 'right');
    }
    ctx.restore();
  });

  // divider + button
  ctx.fillStyle = 'rgba(242,207,135,0.12)';
  ctx.fillRect(46, sy + 812, SW - 92, 1);
  const pressed = smoothstep(0.5, 0.56, u) * (1 - smoothstep(0.62, 0.72, u));
  button(ctx, 67, sy + 900, 620, 88, camOn > 0.5 ? '摄像头已开启' : '开启摄像头', { press: pressed, primary: camOn <= 0.5, alpha: smoothstep(0.15, 0.4, u) });
  if (pressed > 0) ripple(ctx, 377, sy + 944, clamp((u - 0.5) / 0.4), C.gold, 1);
  text(ctx, '手势识别在本机完成，视频不会上传', SW / 2, sy + 1026, 18, C.muted2, F.sans, 400, 'center');

  // iOS permission alert
  const ap = clamp((u - 0.72) / 0.22);
  const aout = clamp((u - 1.62) / 0.2);
  if (ap > 0 && aout < 1) {
    ctx.fillStyle = `rgba(3,10,8,${0.5 * ease.outCubic(ap) * (1 - aout)})`;
    ctx.fillRect(0, 0, SW, SH);
    const s = 0.94 + 0.06 * ease.outCubic(ap);
    ctx.save();
    ctx.globalAlpha = ease.outCubic(ap) * (1 - aout);
    ctx.translate(SW / 2, 300);
    ctx.scale(s, s);
    ctx.translate(-SW / 2, -300);
    const aw = 540, ah = 268, ax = (SW - aw) / 2, ay = 300 - ah / 2;
    roundRect(ctx, ax, ay, aw, ah, 34);
    ctx.fillStyle = 'rgba(18,36,32,0.98)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();
    font(ctx, 24, F.sans, 600);
    ctx.fillStyle = C.text;
    ctx.textAlign = 'center';
    wrap(ctx, '允许「星光圣诞礼物」使用摄像头？', SW / 2, ay + 74, 430, 36);
    font(ctx, 17, F.sans, 400);
    ctx.fillStyle = C.muted;
    ctx.textAlign = 'center';
    wrap(ctx, '用于识别张掌、捏合与握拳手势', SW / 2, ay + 148, 420, 26);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(ax, ay + 196, aw, 1);
    ctx.fillRect(SW / 2, ay + 196, 1, 64);
    text(ctx, '不允许', ax + aw / 4, ay + 238, 23, C.muted, F.sans, 400, 'center');
    text(ctx, '允许', ax + aw * 0.75, ay + 238, 23, C.gold2, F.sans, 600, 'center');
    // tap
    const tp = clamp((u - 1.34) / 0.26);
    if (tp > 0 && tp < 1) {
      ctx.beginPath();
      ctx.arc(ax + aw * 0.75, ay + 218, 10 + tp * 34, 0, TAU);
      ctx.fillStyle = hexA('#f2cf87', 0.22 * (1 - tp));
      ctx.fill();
    }
    ctx.restore();
  }
}

/* ═══ 02 letter ══════════════════════════════════════════════════════════ */
function letter(ctx, u, t) {
  screenBg(ctx, t, { warm: 0.7 });
  stars(ctx, STARS_A, t, 0.3);
  appBar(ctx, t, { title: '制作礼盒', right: '1 / 3' });

  const to = typed('小丽', u, 0.12, 0.32);
  const wish = typed('愿你被温柔拥抱', u, 0.42, 1.15);
  const from = typed('啊峰', u, 1.35, 0.4);

  // paper
  ctx.save();
  ctx.translate(377, 570);
  ctx.rotate(-0.006);
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  roundRect(ctx, -318, -318, 636, 636, 10);
  const pg = ctx.createLinearGradient(0, -318, 0, 318);
  pg.addColorStop(0, '#fdf7e8');
  pg.addColorStop(1, '#f2e5c9');
  ctx.fillStyle = pg;
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // deckle edges
  ctx.strokeStyle = 'rgba(150,120,70,0.18)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(-300 + i * 150, 300);
    ctx.lineTo(-288 + i * 150, 306);
    ctx.stroke();
  }
  // stamp
  ctx.save();
  ctx.translate(232, -238);
  ctx.rotate(0.08);
  ring(ctx, 0, 0, 42, 'rgba(176,133,66,0.55)', 1.2);
  ring(ctx, 0, 0, 34, 'rgba(176,133,66,0.28)', 1);
  text(ctx, '✦', 0, 12, 28, '#a8763a', F.serif, 500, 'center');
  spaced(ctx, '2026', 0, 62, 11, '#a8763a', 2, F.mono, 500, 'center');
  ctx.restore();

  spaced(ctx, 'TO', -268, -196, 15, '#a8763a', 3, F.mono, 600);
  text(ctx, to || ' ', -268, -136, 46, C.paperInk, F.serif, 600);
  if (u < 0.5) caret(ctx, -268 + (to.length * 46), -136, 46, u, '#9a6f31');
  ctx.fillStyle = 'rgba(90,72,46,0.28)';
  ctx.fillRect(-268, -114, 500, 1);

  spaced(ctx, '祝福语', -268, -56, 15, '#a8763a', 3, F.mono, 600);
  text(ctx, `${wish.length} / 24`, 232, -56, 15, 'rgba(120,100,66,0.75)', F.mono, 500, 'right');
  text(ctx, wish, -268, 30, 40, C.paperInk, F.serif, 600);
  if (wish.length < 7) caret(ctx, -268 + wish.length * 40, 30, 40, u, '#9a6f31');
  ctx.fillStyle = 'rgba(90,72,46,0.2)';
  ctx.fillRect(-268, 96, 500, 1);

  spaced(ctx, 'FROM', -268, 156, 15, '#a8763a', 3, F.mono, 600);
  text(ctx, from || ' ', -268, 212, 32, C.paperInk, F.serif, 500);
  if (from.length < 2 && u > 1.3) caret(ctx, -268 + from.length * 32, 212, 32, u, '#9a6f31');
  text(ctx, '✦', 232, 212, 22, 'rgba(168,118,58,0.7)', F.serif, 500, 'center');
  ctx.restore();

  // steps
  ['贺卡', '照片', '检查'].forEach((l, i) => {
    const x = 44 + i * 160;
    const on = i === 0;
    ctx.save();
    ctx.globalAlpha = on ? 1 : 0.5;
    if (on) {
      roundRect(ctx, x, 962, 26, 26, 13);
      ctx.fillStyle = C.gold;
      ctx.fill();
      text(ctx, '1', x + 13, 981, 16, C.ink, F.mono, 600, 'center');
    } else {
      ring(ctx, x + 13, 975, 13, 'rgba(245,236,214,0.3)', 1.2);
      text(ctx, String(i + 1), x + 13, 981, 14, C.muted2, F.mono, 500, 'center');
    }
    text(ctx, l, x + 38, 982, 22, on ? C.text : C.muted, F.sans, on ? 500 : 400);
    ctx.restore();
  });

  // preset chips
  const chipX = [44, 330, 470];
  ['愿你被温柔拥抱', '圣诞快乐', '新年好'].forEach((s, i) => {
    ghostChip(ctx, chipX[i], 1044, s, { size: 17, h: 40, alpha: smoothstep(0.9 + i * 0.1, 1.1 + i * 0.1, u) });
  });
  text(ctx, '点一下直接套用', 44, 1114, 17, C.muted2, F.sans, 400);

  // what the receiver sees first
  ctx.save();
  ctx.globalAlpha = smoothstep(1.2, 1.5, u);
  ctx.fillStyle = 'rgba(242,207,135,0.14)';
  ctx.fillRect(44, 1160, 666, 1);
  text(ctx, '贺卡会放在礼盒最上面', 44, 1214, 23, C.text, F.sans, 500);
  font(ctx, 19, F.sans, 400);
  ctx.fillStyle = C.muted;
  wrap(ctx, '她拆开礼盒时先看到这张卡，再看到树上的照片。', 44, 1250, 640, 28);
  ctx.restore();

  button(ctx, 34, 1408, 686, 88, '下一步：添加照片', { press: smoothstep(2.45, 2.52, u) * (1 - smoothstep(2.6, 2.75, u)) });
  if (u > 2.45 && u < 2.85) ripple(ctx, 377, 1452, clamp((u - 2.45) / 0.35), C.gold);
  text(ctx, '最多 12 张照片，之后仍可修改', SW / 2, 1540, 18, C.muted2, F.sans, 400, 'center');
  homeBar(ctx);
}

/* ═══ 03 photos ══════════════════════════════════════════════════════════ */
function photos(ctx, u, t) {
  screenBg(ctx, t, { warm: 0.7 });
  stars(ctx, STARS_A, t, 0.28);
  appBar(ctx, t, { title: '回忆相册', right: '6 / 12' });

  const gx = 47, gy = 228, cell = 208, gap = 18;
  for (let i = 0; i < 12; i++) {
    const col = i % 3, row = Math.floor(i / 3);
    const x = gx + col * (cell + gap);
    const y = gy + row * (cell + gap);
    const filled = i < 6;
    const pop = filled ? ease.outBack(clamp((u - 0.1 - i * 0.12) / 0.3)) : 0;
    ctx.save();
    if (filled) {
      if (pop <= 0.01) { ctx.restore(); continue; }
      ctx.globalAlpha = clamp(pop * 1.6);
      ctx.translate(x + cell / 2, y + cell / 2);
      ctx.scale(0.86 + 0.14 * pop, 0.86 + 0.14 * pop);
      ctx.translate(-(x + cell / 2), -(y + cell / 2));
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 6;
      roundRect(ctx, x, y, cell, cell, 14);
      ctx.fillStyle = '#f6ead0';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      spriteImage(ctx, IMG[GRID_KEYS[i]], x + 6, y + 6, cell - 12, cell - 12, 10);
      ctx.strokeStyle = i === 2 ? C.gold : 'rgba(246,234,208,0.35)';
      ctx.lineWidth = i === 2 ? 3 : 1.4;
      roundRect(ctx, x, y, cell, cell, 14);
      ctx.stroke();
      // check
      ctx.beginPath();
      ctx.arc(x + cell - 22, y + 22, 14, 0, TAU);
      ctx.fillStyle = i === 2 ? C.gold : 'rgba(8,26,21,0.72)';
      ctx.fill();
      checkMark(ctx, x + cell - 22, y + 22, 12, i === 2 ? C.ink : C.gold, 2.6);
      text(ctx, `${i + 1}`, x + 16, y + cell - 14, 15, 'rgba(7,28,24,0.6)', F.mono, 600);
    } else {
      ctx.globalAlpha = smoothstep(0.6 + i * 0.02, 0.9 + i * 0.02, u) * 0.9;
      ctx.setLineDash([8, 8]);
      roundRect(ctx, x, y, cell, cell, 14);
      ctx.strokeStyle = 'rgba(242,207,135,0.26)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, '+', x + cell / 2, y + cell / 2 + 12, 34, 'rgba(242,207,135,0.35)', F.sans, 300, 'center');
    }
    ctx.restore();
  }

  // counter
  const cw = clamp((u - 0.2) / 1.2);
  const n = Math.min(6, 1 + Math.floor(cw * 6));
  text(ctx, `${n}`, 44, 1184, 46, C.gold, F.mono, 600);
  text(ctx, '/ 12 已选', 94, 1180, 21, C.muted, F.sans, 400);
  const barW = 666;
  ctx.fillStyle = 'rgba(245,236,214,0.12)';
  roundRect(ctx, 44, 1204, barW, 6, 3);
  ctx.fill();
  ctx.fillStyle = C.gold;
  roundRect(ctx, 44, 1204, barW * (n / 12), 6, 3);
  ctx.fill();
  text(ctx, '点按取消选择 · 长按拖动排序', 44, 1256, 18, C.muted2, F.sans, 400);
  ghostChip(ctx, 44, 1288, '+ 从相册继续添加', { size: 18, h: 52, alpha: smoothstep(0.9, 1.2, u) });

  button(ctx, 34, 1408, 686, 88, '下一步：检查礼盒', { press: smoothstep(2.5, 2.57, u) * (1 - smoothstep(2.65, 2.8, u)) });
  if (u > 2.5 && u < 2.9) ripple(ctx, 377, 1452, clamp((u - 2.5) / 0.35), C.gold);
  text(ctx, '已选 6 张 · 还可添加 6 张', SW / 2, 1540, 18, C.muted2, F.sans, 400, 'center');
  homeBar(ctx);
}

/* ═══ 04 caption ═════════════════════════════════════════════════════════ */
function caption(ctx, u, t) {
  screenBg(ctx, t, { warm: 0.65 });
  stars(ctx, STARS_A, t, 0.25);
  appBar(ctx, t, { title: '编辑回忆', right: '3 / 6' });

  ctx.save();
  ctx.translate(377, 456);
  ctx.rotate(-0.004);
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 14;
  roundRect(ctx, -300, -236, 600, 472, 8);
  const pg = ctx.createLinearGradient(0, -236, 0, 236);
  pg.addColorStop(0, '#fdf8ea');
  pg.addColorStop(1, '#f0e3c6');
  ctx.fillStyle = pg;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  spriteImage(ctx, IMG.rain, -282, -218, 564, 380, 3);
  // tape
  ctx.fillStyle = 'rgba(240,228,200,0.62)';
  ctx.save();
  ctx.translate(238, -232);
  ctx.rotate(0.5);
  ctx.fillRect(-38, -14, 76, 28);
  ctx.restore();
  text(ctx, '12 / 24', -282, 208, 19, '#8a7b5d', F.mono, 500);
  text(ctx, 'NO.3', 282, 208, 17, 'rgba(138,123,93,0.8)', F.mono, 500, 'right');
  ctx.restore();

  // caption input
  const cap = typed('一起躲过雨的屋檐', u, 0.35, 1.35);
  spaced(ctx, '配文', 44, 790, 15, C.gold, 3, F.mono, 600);
  panel(ctx, 34, 808, 686, 96, 16, { fill: 'rgba(242,207,135,0.07)', border: 'rgba(242,207,135,0.28)' });
  text(ctx, cap, 58, 866, 32, C.text, F.serif, 500);
  if (cap.length < 8) caret(ctx, 58 + cap.length * 32, 866, 32, u, C.gold);
  text(ctx, `${cap.length} / 24`, 692, 886, 15, C.muted2, F.mono, 400, 'right');

  // reorder
  ghostChip(ctx, 34, 936, '↑ 前移', { size: 18, h: 44, alpha: smoothstep(1.5, 1.7, u) });
  ghostChip(ctx, 566, 936, '后移 ↓', { size: 18, h: 44, alpha: smoothstep(1.5, 1.7, u) });
  spaced(ctx, '相册里的 6 张', 44, 1044, 15, C.gold, 3, F.mono, 600);
  text(ctx, '拖动可以随时调整顺序', 44, 1074, 17, C.muted2, F.sans, 400);

  // thumbs
  GRID_KEYS.forEach((k, i) => {
    const x = 44 + i * 106;
    const on = i === 2;
    ctx.save();
    ctx.globalAlpha = smoothstep(0.1 + i * 0.05, 0.3 + i * 0.05, u);
    roundRect(ctx, x, 1096, 94, 94, 10);
    ctx.fillStyle = '#f6ead0';
    ctx.fill();
    spriteImage(ctx, IMG[k], x + 4, 1100, 86, 86, 8);
    if (on) {
      ctx.strokeStyle = C.gold;
      ctx.lineWidth = 2.6;
      roundRect(ctx, x, 1096, 94, 94, 10);
      ctx.stroke();
    }
    ctx.restore();
  });

  // auto-save note
  const saveP = smoothstep(1.5, 1.8, u);
  if (saveP > 0) {
    ctx.save();
    ctx.globalAlpha = saveP * 0.8;
    dot(ctx, 52, 1244, 4, C.mint);
    text(ctx, '已自动保存', 66, 1251, 18, C.muted, F.sans, 400);
    ctx.restore();
  }

  button(ctx, 34, 1408, 686, 88, '保存并继续', { press: smoothstep(2.4, 2.47, u) * (1 - smoothstep(2.55, 2.7, u)) });
  if (u > 2.4 && u < 2.8) ripple(ctx, 377, 1452, clamp((u - 2.4) / 0.35), C.gold);
  text(ctx, '第 3 张 · 共 6 张', SW / 2, 1540, 18, C.muted2, F.sans, 400, 'center');
  homeBar(ctx);
}

/* ═══ 05 review ══════════════════════════════════════════════════════════ */
function review(ctx, u, t) {
  screenBg(ctx, t, { warm: 0.6 });
  stars(ctx, STARS_A, t, 0.22);
  appBar(ctx, t, { title: '检查这份礼盒', right: '2 / 3' });

  // letter preview
  ctx.save();
  ctx.translate(377, 386);
  ctx.rotate(-0.004);
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 12;
  roundRect(ctx, -310, -142, 620, 284, 8);
  const pg = ctx.createLinearGradient(0, -142, 0, 142);
  pg.addColorStop(0, '#fdf7e8');
  pg.addColorStop(1, '#f2e5c9');
  ctx.fillStyle = pg;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  spaced(ctx, 'TO · 小丽', -276, -86, 15, '#a8763a', 2.4, F.mono, 600);
  text(ctx, '愿你被温柔拥抱', -276, -18, 40, C.paperInk, F.serif, 600);
  text(ctx, '—— 啊峰', -276, 56, 24, 'rgba(60,52,38,0.7)', F.serif, 400);
  ring(ctx, 244, -82, 34, 'rgba(176,133,66,0.5)', 1.2);
  text(ctx, '✦', 244, -72, 22, '#a8763a', F.serif, 500, 'center');
  ctx.restore();

  // summary rows
  panel(ctx, 34, 576, 686, 336, 24, { fill: 'rgba(11,43,36,0.9)' });
  const rows = [
    ['收礼人', '小丽'],
    ['祝福语', '愿你被温柔拥抱'],
    ['署名', '啊峰'],
    ['照片', '6 张 · 12 月 24 日'],
  ];
  rows.forEach((r, i) => {
    const y = 620 + i * 62;
    ctx.save();
    ctx.globalAlpha = smoothstep(0.15 + i * 0.08, 0.35 + i * 0.08, u);
    text(ctx, r[0], 62, y, 20, C.muted, F.sans, 400);
    text(ctx, r[1], 692, y, 23, C.text, F.sans, 500, 'right');
    if (i < 3) {
      ctx.fillStyle = 'rgba(242,207,135,0.1)';
      ctx.fillRect(62, y + 22, 630, 1);
    }
    checkMark(ctx, 620, y - 7, 10, C.mint, 2.2);
    ctx.restore();
  });

  // photo strip
  GRID_KEYS.forEach((k, i) => {
    ctx.save();
    ctx.globalAlpha = smoothstep(0.45 + i * 0.05, 0.65 + i * 0.05, u);
    roundRect(ctx, 62 + i * 52, 826, 44, 44, 5);
    ctx.fillStyle = '#f6ead0';
    ctx.fill();
    spriteImage(ctx, IMG[k], 63 + i * 52, 827, 42, 42, 4);
    ctx.restore();
  });

  ghostChip(ctx, 34, 948, '体验收礼人的开盒过程  →', { size: 19, h: 52, alpha: smoothstep(0.9, 1.15, u) });

  ctx.save();
  ctx.globalAlpha = smoothstep(1.0, 1.3, u);
  ctx.fillStyle = 'rgba(242,207,135,0.14)';
  ctx.fillRect(34, 1046, 686, 1);
  drawGiftBox(ctx, 620, 1150, 120, -0.02, { t, alpha: 1, ribbon: 1, open: 0, glow: 0.6, tag: false });
  text(ctx, '圣诞回忆礼盒', 44, 1114, 24, C.text, F.sans, 500);
  text(ctx, '1 张贺卡 · 6 张照片 · 永久链接', 44, 1148, 18, C.muted, F.sans, 400);
  text(ctx, '¥6.90', 44, 1204, 34, C.gold2, F.serif, 600);
  text(ctx, '一次性付费，收礼人免费拆开', 44, 1240, 18, C.muted2, F.sans, 400);
  ctx.restore();

  button(ctx, 34, 1408, 686, 88, '前往付款  ¥6.90', { press: smoothstep(2.4, 2.47, u) * (1 - smoothstep(2.55, 2.7, u)) });
  if (u > 2.4 && u < 2.8) ripple(ctx, 377, 1452, clamp((u - 2.4) / 0.35), C.gold);
  text(ctx, '支付宝 · 微信 · 支持关页后找回订单', SW / 2, 1540, 18, C.muted2, F.sans, 400, 'center');
  homeBar(ctx);
}

/* ═══ 06 pay ═════════════════════════════════════════════════════════════ */
function pay(ctx, u, t) {
  screenBg(ctx, t, { warm: 0.6 });
  stars(ctx, STARS_A, t, 0.2);
  appBar(ctx, t, { title: '订单确认', right: '2 / 3' });

  panel(ctx, 34, 226, 686, 210, 24, { fill: 'rgba(11,43,36,0.92)' });
  roundRect(ctx, 58, 254, 92, 92, 12);
  ctx.fillStyle = 'rgba(242,207,135,0.12)';
  ctx.fill();
  text(ctx, '✦', 104, 312, 38, C.gold, F.serif, 500, 'center');
  text(ctx, '圣诞回忆礼盒', 172, 300, 28, C.text, F.sans, 500);
  text(ctx, '1 张贺卡 · 6 张照片 · 永久链接', 172, 332, 18, C.muted, F.sans, 400);
  text(ctx, '¥6.90', 692, 312, 40, C.gold2, F.serif, 600, 'right');
  text(ctx, '一次性付费', 692, 340, 16, C.muted2, F.sans, 400, 'right');

  spaced(ctx, '支付方式', 44, 494, 15, C.gold, 3, F.mono, 600);
  panel(ctx, 34, 512, 686, 168, 24, { fill: 'rgba(11,43,36,0.92)' });
  const sel = 0;
  [['支付宝', '推荐 · 手机网站支付'], ['微信支付', '需在系统浏览器中完成']].forEach((r, i) => {
    const y = 552 + i * 72;
    radio(ctx, 72, y - 6, i === sel);
    text(ctx, r[0], 100, y, 24, C.text, F.sans, 500);
    text(ctx, r[1], 692, y, 17, C.muted2, F.sans, 400, 'right');
    if (i === 0) {
      ctx.fillStyle = 'rgba(242,207,135,0.1)';
      ctx.fillRect(62, y + 22, 630, 1);
    }
  });
  if (u > 0.55 && u < 1.0) ripple(ctx, 72, 546, clamp((u - 0.55) / 0.4), C.gold);

  text(ctx, '支付完成后生成专属礼物链接，', 44, 726, 19, C.muted, F.sans, 400);
  text(ctx, '收礼人打开即拆，不需要付费。', 44, 756, 19, C.muted, F.sans, 400);
  ghostChip(ctx, 44, 790, '✓ 7 天内可原路退款', { size: 17, h: 40, color: C.mint, bg: 'rgba(157,225,197,0.09)' });

  panel(ctx, 34, 872, 686, 226, 24, { fill: 'rgba(11,43,36,0.72)' });
  spaced(ctx, '支付后你会得到', 62, 916, 14, C.gold, 3, F.mono, 600);
  [['专属礼物链接', '可复制、可重新发送'],
    ['收礼人免费拆开', '她不需要注册或付费'],
    ['永久有效', '链接长期可访问']].forEach((r, i) => {
    const y = 968 + i * 52;
    dot(ctx, 68, y - 7, 3.4, C.gold);
    text(ctx, r[0], 86, y, 21, C.text, F.sans, 500);
    text(ctx, r[1], 692, y, 18, C.muted2, F.sans, 400, 'right');
  });

  // pay button
  const paying = smoothstep(1.1, 1.2, u) * (1 - smoothstep(1.5, 1.6, u));
  button(ctx, 34, 1408, 686, 88, paying > 0.3 ? '' : '确认支付  ¥6.90', {
    press: smoothstep(0.98, 1.04, u) * (1 - smoothstep(1.08, 1.18, u)),
  });
  if (paying > 0.3) spinner(ctx, 377, 1452, 20, (u - 1.1) * 3, C.ink);
  if (u > 0.98 && u < 1.4) ripple(ctx, 377, 1452, clamp((u - 0.98) / 0.35), C.gold);
  text(ctx, '支付即同意《礼盒服务条款》', SW / 2, 1540, 18, C.muted2, F.sans, 400, 'center');
  homeBar(ctx);

  // success panel
  const sp = ease.outCubic(clamp((u - 1.62) / 0.42));
  if (sp > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(3,14,11,${0.72 * sp})`;
    ctx.fillRect(0, 0, SW, SH);
    const py = SH - sp * 760;
    panel(ctx, 0, py, SW, 800, 44, { fill: '#0a2620', border: 'rgba(242,207,135,0.22)', top: 0.08, shadow: 50 });
    roundRect(ctx, SW / 2 - 38, py + 18, 76, 6, 3);
    ctx.fillStyle = 'rgba(245,236,214,0.22)';
    ctx.fill();
    // check
    ctx.beginPath();
    ctx.arc(377, py + 132, 54, 0, TAU);
    ctx.fillStyle = 'rgba(157,225,197,0.14)';
    ctx.fill();
    ctx.strokeStyle = C.mint;
    ctx.lineWidth = 2;
    ctx.stroke();
    const cp = clamp((u - 1.8) / 0.3);
    ctx.save();
    ctx.globalAlpha = cp;
    checkMark(ctx, 377, py + 132, 34, C.mint, 4);
    ctx.restore();
    text(ctx, '支付成功', SW / 2, py + 244, 40, C.text, F.serif, 600, 'center');
    text(ctx, '礼物链接已生成，可以发给小丽了', SW / 2, py + 288, 20, C.muted, F.sans, 400, 'center');
    text(ctx, '¥6.90', SW / 2, py + 350, 30, C.gold, F.mono, 500, 'center');
    button(ctx, 67, py + 420, 620, 88, '打开已购礼盒', { press: smoothstep(2.5, 2.57, u) * (1 - smoothstep(2.65, 2.8, u)) });
    if (u > 2.5) ripple(ctx, 377, py + 464, clamp((u - 2.5) / 0.35), C.gold);
    // burst
    const bp = clamp((u - 1.72) / 0.9);
    if (bp > 0 && bp < 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU + 0.3;
        const r = 40 + bp * 260;
        drawSprite(ctx, goldSpr, 377 + Math.cos(a) * r, py + 132 + Math.sin(a) * r * 0.7, 26 * (1 - bp), 0.5 * (1 - bp));
      }
      ctx.restore();
    }
    ctx.restore();
  }
}

/* ═══ 07 link ════════════════════════════════════════════════════════════ */
function link(ctx, u, t) {
  screenBg(ctx, t, { warm: 0.65 });
  stars(ctx, STARS_A, t, 0.3);
  appBar(ctx, t, { title: '礼物已生成', right: '完成' });

  // ribboned card
  ctx.save();
  ctx.translate(377, 330);
  ctx.rotate(-0.01);
  const cg = ctx.createLinearGradient(0, -110, 0, 110);
  cg.addColorStop(0, 'rgba(242,207,135,0.16)');
  cg.addColorStop(1, 'rgba(242,207,135,0.05)');
  roundRect(ctx, -300, -110, 600, 220, 18);
  ctx.fillStyle = cg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,207,135,0.34)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  text(ctx, '✦', 0, -30, 34, C.gold, F.serif, 500, 'center');
  text(ctx, '礼物链接已生成', 0, 24, 34, C.text, F.serif, 600, 'center');
  text(ctx, '永久有效 · 收礼人免费拆开', 0, 66, 18, C.muted, F.sans, 400, 'center');
  ctx.restore();

  spaced(ctx, '专属链接', 44, 512, 15, C.gold, 3, F.mono, 600);
  panel(ctx, 34, 530, 686, 92, 16, { fill: 'rgba(242,207,135,0.07)', border: 'rgba(242,207,135,0.24)' });
  text(ctx, 'best-wishes.chaoswon.club/g/9F2A', 58, 584, 21, C.text, F.mono, 400);
  roundRect(ctx, 566, 548, 130, 56, 28);
  ctx.fillStyle = u > 0.95 ? C.gold : 'rgba(242,207,135,0.16)';
  ctx.fill();
  text(ctx, u > 0.95 ? '已复制' : '复制', 631, 584, 20, u > 0.95 ? C.ink : C.gold, F.sans, 600, 'center');
  if (u > 0.9 && u < 1.4) ripple(ctx, 631, 576, clamp((u - 0.9) / 0.4), C.gold);
  toast(ctx, '链接已复制', 377, 700, smoothstep(1.05, 1.2, u) * (1 - smoothstep(1.9, 2.1, u)));

  spaced(ctx, '分享给 小丽', 44, 852, 15, C.gold, 3, F.mono, 600);
  panel(ctx, 34, 872, 686, 250, 24, { fill: 'rgba(11,43,36,0.9)' });
  shareCircle(ctx, 154, 962, '✉', '微信', smoothstep(1.2, 1.35, u));
  shareCircle(ctx, 377, 962, '◍', '朋友圈', smoothstep(1.32, 1.47, u));
  shareCircle(ctx, 600, 962, '↗', '更多', smoothstep(1.44, 1.59, u));

  spaced(ctx, '链接里有什么', 44, 1170, 14, C.gold, 3, F.mono, 600);
  GRID_KEYS.slice(0, 4).forEach((k, i) => {
    ctx.save();
    ctx.globalAlpha = smoothstep(1.6 + i * 0.06, 1.8 + i * 0.06, u);
    roundRect(ctx, 44 + i * 78, 1192, 68, 68, 7);
    ctx.fillStyle = '#f6ead0';
    ctx.fill();
    spriteImage(ctx, IMG[k], 47 + i * 78, 1195, 62, 62, 5);
    ctx.restore();
  });
  text(ctx, '1 张贺卡 · 6 张照片 · 一颗会发光的树', 44, 1300, 19, C.muted, F.sans, 400);

  button(ctx, 34, 1408, 686, 88, '发给小丽', { press: smoothstep(2.45, 2.52, u) * (1 - smoothstep(2.6, 2.75, u)) });
  if (u > 2.45 && u < 2.85) ripple(ctx, 377, 1452, clamp((u - 2.45) / 0.35), C.gold);
  text(ctx, '订单可随时找回 · 支持重新发送', SW / 2, 1540, 18, C.muted2, F.sans, 400, 'center');
  homeBar(ctx);
}

/* ═══ 08 unbox ═══════════════════════════════════════════════════════════ */
function unbox(ctx, u, t) {
  screenBg(ctx, t, { warm: 1.25 });
  stars(ctx, STARS_B, t, 1);
  statusBar(ctx, t);

  const open = ease.outCubic(clamp((u - 0.95) / 0.7));
  const grow = clamp((u - 1.2) / 1.7);

  // the box sits low and shrinks into the base of the tree
  drawGiftBox(ctx, SW / 2, 1270, 250, -0.02, {
    t,
    alpha: smoothstep(0.05, 0.35, u) * (1 - 0.72 * grow),
    ribbon: clamp((u - 0.2) / 0.6),
    open, glow: 1.15, tag: u > 1.9 && grow < 0.35, label: '给小丽',
  });

  if (u > 1.0) {
    const lp = clamp((u - 1.0) / 0.8);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowBlob(ctx, SW / 2, 1120, 400, '#ffdca0', 0.26 * (1 - lp) + 0.06);
    drawStar(ctx, warmSpr, SW / 2, 1120, 440 * (1 - lp * 0.6), t * 0.3, 0.45 * (1 - lp));
    ctx.restore();
  }

  drawTree(ctx, TREE, BRANCHES, {
    t, cx: SW / 2, baseY: 1330, height: 880, yaw: 0.3 + Math.sin(t * 0.2) * 0.04,
    progress: grow, mode: 'grow', origin: { x: SW / 2, y: 1160 },
    opacity: smoothstep(1.0, 1.4, u), glow: 1, ornaments: grow > 0.72 ? 1 : 0,
    ornamentStart: 2.3, ornamentStep: 0.15, star: smoothstep(2.0, 2.5, u), images: IMG, showGround: false,
  });

  drawHand(ctx, HAND, {
    x: 118, y: 1230, scale: 0.52, rot: -0.06, pose: 'open', t,
    alpha: smoothstep(0.4, 0.8, u) * (1 - smoothstep(1.9, 2.4, u)) * 0.95,
    label: 'OPEN_PALM', conf: 0.99, glow: 1, showLabel: false,
  });

  // copy
  const tp = smoothstep(0.1, 0.45, u);
  ctx.save();
  ctx.globalAlpha = tp;
  text(ctx, '你收到一份来自星星的礼物', SW / 2, 210, 32, C.text, F.serif, 600, 'center');
  text(ctx, '来自 啊峰 · 给小丽', SW / 2, 250, 19, C.goldDim, F.sans, 400, 'center');
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = smoothstep(0.6, 0.9, u);
  ghostChip(ctx, 44, 300, '张掌 · 拆封', { size: 18, h: 42 });
  ctx.restore();

  if (u > 2.35) {
    ctx.save();
    ctx.globalAlpha = smoothstep(2.35, 2.65, u);
    text(ctx, '6 张回忆已经挂上枝头', SW / 2, 1500, 21, C.muted, F.sans, 400, 'center');
    ctx.restore();
  }
}

/* ═══ 09 pinch ═══════════════════════════════════════════════════════════ */
function pinch(ctx, u, t) {
  screenBg(ctx, t, { warm: 0.9 });
  stars(ctx, STARS_B, t, 0.8);
  statusBar(ctx, t);

  drawTree(ctx, TREE, BRANCHES, {
    t, cx: SW / 2 - 30, baseY: 1440, height: 940, yaw: 0.3,
    progress: 1, mode: 'idle', opacity: 0.62, glow: 0.9, star: 0.7,
    ornaments: 1, ornamentStart: 0.05, ornamentStep: 0.05, images: IMG, showGround: false,
  });

  const pinchP = smoothstep(0.5, 0.72, u) * (1 - smoothstep(1.05, 1.3, u));

  // thread from hand to photo
  if (pinchP > 0.1) {
    const hp = pinchPointInScreen({ x: 590, y: 1180, scale: 0.7, rot: -0.06, pose: 'open', mix: 'pinch', mixP: pinchP });
    ctx.save();
    ctx.globalAlpha = pinchP * 0.6;
    ctx.strokeStyle = 'rgba(242,207,135,0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(hp.x, hp.y);
    ctx.quadraticCurveTo(400, 900, 330, 800);
    ctx.stroke();
    for (let i = 0; i < 10; i++) {
      const p = (i / 10 + t * 0.5) % 1;
      const x = (1 - p) * (1 - p) * hp.x + 2 * (1 - p) * p * 400 + p * p * 330;
      const y = (1 - p) * (1 - p) * hp.y + 2 * (1 - p) * p * 900 + p * p * 800;
      drawSprite(ctx, goldSpr, x, y, 7, 0.3 * pinchP);
    }
    ctx.restore();
  }

  // the photo flies out and expands
  const fly = clamp((u - 0.85) / 0.5);
  if (fly > 0) {
    const e = ease.outCubic(fly);
    const cx = lerp(320, 377, e);
    const cy = lerp(700, 600, e);
    const sc = lerp(0.18, 1, e);
    drawPrint(ctx, IMG.handsLights, cx, cy, 380, 420, lerp(0.18, -0.012, e), {
      alpha: clamp(fly * 2.2), caption: P.handsLights, date: '12 / 24', scale: sc, glow: 1.1,
    });
    if (fly < 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowBlob(ctx, cx, cy, 220 * (1 - fly) + 60, '#ffdfa2', 0.28 * (1 - fly));
      ctx.restore();
    }
  }

  drawHand(ctx, HAND, {
    x: 590, y: 1200, scale: 0.7, rot: -0.06, pose: 'open', mix: 'pinch', mixP: pinchP, t,
    alpha: smoothstep(0.2, 0.5, u) * (1 - smoothstep(2.4, 2.8, u)),
    label: 'PINCH', conf: 0.97, glow: 1, pinchGlow: pinchP, showLabel: false,
  });

  ctx.save();
  ctx.globalAlpha = smoothstep(0.15, 0.4, u);
  ghostChip(ctx, 44, 300, '捏合 · 翻照片', { size: 18, h: 42 });
  ctx.restore();

  if (u > 1.7) {
    ctx.save();
    ctx.globalAlpha = smoothstep(1.7, 2.0, u);
    stepDots(ctx, SW / 2 - 65, 1470, 6, 1, { gap: 26 });
    text(ctx, '第 2 张 / 共 6 张', SW / 2, 1516, 19, C.muted2, F.sans, 400, 'center');
    ctx.restore();
  }
}

/* ═══ 10 wish ════════════════════════════════════════════════════════════ */
function wish(ctx, u, t) {
  screenBg(ctx, t, { warm: 0.75 });
  stars(ctx, STARS_B, t, 1.15);
  statusBar(ctx, t);

  drawTree(ctx, TREE, BRANCHES, {
    t, cx: SW / 2, baseY: 1600, height: 560, yaw: 0.32,
    progress: 1, mode: 'idle', opacity: 0.55, glow: 0.85, star: 0.6,
    ornaments: 1, ornamentStart: 0.05, ornamentStep: 0.05, images: IMG, showGround: false,
  });

  drawMeteors(ctx, MET, t, 1, IMG);

  drawWishParticles(ctx, WISH, t, 0.85, 1.5, SW / 2, 720, { alpha: 1, scale: 0.96, glow: 1.1 });

  // dedication
  const dp = smoothstep(1.75, 2.15, u);
  if (dp > 0) {
    ctx.save();
    ctx.globalAlpha = dp;
    spaced(ctx, '给小丽', SW / 2, 900, 17, 'rgba(240,212,151,0.9)', 6, F.serif, 500, 'center');
    ctx.fillStyle = 'rgba(240,212,151,0.4)';
    ctx.fillRect(SW / 2 - 26, 918, 52, 1);
    text(ctx, '—— 啊峰', SW / 2 + 120, 966, 18, 'rgba(241,229,204,0.72)', F.serif, 400, 'center');
    ctx.restore();
  }

  const waveP = smoothstep(0.45, 0.7, u);
  drawHand(ctx, HAND, {
    x: 150, y: 1300, scale: 0.62, rot: -0.2 + Math.sin(t * 2.6) * 0.1 * waveP,
    pose: 'wave', t, alpha: waveP * 0.9, label: 'WAVE', conf: 0.96, glow: 1.1, showLabel: false,
  });

  ctx.save();
  ctx.globalAlpha = smoothstep(0.1, 0.35, u);
  ghostChip(ctx, 44, 300, '挥手 · 唤来流星雨', { size: 18, h: 42 });
  ctx.restore();
}

/* ═══ 11 keep ════════════════════════════════════════════════════════════ */
function keep(ctx, u, t) {
  screenBg(ctx, t, { warm: 1.0 });
  stars(ctx, STARS_B, t, 0.95);
  statusBar(ctx, t);

  const collapse = ease.inOutCubic(clamp((u - 0.55) / 0.85));
  drawTree(ctx, TREE, BRANCHES, {
    t, cx: SW / 2, baseY: lerp(1400, 1150, collapse), height: lerp(940, 120, collapse), yaw: 0.3,
    progress: 1, mode: 'collapse', origin: { x: SW / 2, y: 1150 }, target: { x: SW / 2, y: 1080 },
    opacity: (1 - collapse * 0.78), glow: 0.9, star: 0.5,
    ornaments: collapse < 0.4 ? 1 : 0, ornamentStart: 0.05, ornamentStep: 0.05, images: IMG, showGround: false,
  });

  const boxIn = smoothstep(1.1, 1.45, u);
  if (boxIn > 0) {
    drawGiftBox(ctx, SW / 2, 1080, 300 * (0.85 + 0.15 * boxIn), -0.01, {
      t, alpha: boxIn, ribbon: clamp((u - 1.35) / 0.5), open: 0, glow: 1.5,
      tag: u > 1.75, label: '给小丽',
    });
  }

  // sparks rising out of the sealed box
  if (u > 1.3) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) {
      const seed = i * 12.9898;
      const ph = (seed % 1 + 1) % 1;
      const life = ((u - 1.3) * (0.35 + ph * 0.5) + ph) % 1;
      const x = SW / 2 + Math.sin(seed * 3.1 + t * 1.2) * (30 + ph * 150);
      const y = 1180 - life * (260 + ph * 320);
      const a = Math.sin(life * Math.PI) * 0.55;
      ctx.globalAlpha = a * boxIn;
      ctx.fillStyle = ph > 0.5 ? C.gold : C.mint;
      ctx.beginPath();
      ctx.arc(x, y, 1.4 + ph * 2.2, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  const bp = clamp((u - 0.95) / 1.0);
  if (bp > 0 && bp < 1) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowBlob(ctx, SW / 2, 1080, 400, '#ffdfa2', 0.34 * (1 - bp));
    ctx.restore();
  }

  ctx.save();
  ctx.globalAlpha = smoothstep(0.1, 0.35, u);
  ghostChip(ctx, 44, 300, '握拳 · 收下祝福', { size: 18, h: 42 });
  ctx.restore();

  if (u > 2.1) {
    ctx.save();
    ctx.globalAlpha = smoothstep(2.1, 2.4, u);
    text(ctx, '把整棵树，收进一个礼盒', SW / 2, 1400, 30, C.text, F.serif, 600, 'center');
    text(ctx, '已珍藏 · 永久有效', SW / 2, 1448, 19, C.goldDim, F.sans, 400, 'center');
    ctx.restore();
  }
}

/* ═══ 00 home (opening only) ═════════════════════════════════════════════ */
function home(ctx, h, t) {
  screenBg(ctx, t, { warm: 1.1 });
  stars(ctx, STARS_A, t, 0.9);
  drawTree(ctx, TREE, BRANCHES, {
    t, cx: SW / 2, baseY: 1330, height: 780, yaw: 0.3 + Math.sin(t * 0.2) * 0.03,
    progress: clamp(h / 1.2), mode: 'grow', origin: { x: SW / 2, y: 900 },
    opacity: 1, glow: 1.05, star: smoothstep(0.8, 1.4, h), ornaments: 0, showGround: true,
  });
  statusBar(ctx, t);

  // brand
  ring(ctx, 68, 118, 22, C.goldDim, 1.2);
  text(ctx, '✦', 68, 126, 20, C.gold, F.serif, 500, 'center');
  text(ctx, 'STARLIT GIFT', 102, 112, 19, C.text, F.mono, 500);
  spaced(ctx, '星光圣诞礼物', 102, 138, 14, C.muted2, 2, F.sans, 400);

  // headline
  ctx.save();
  ctx.globalAlpha = smoothstep(0.15, 0.5, h);
  text(ctx, '把祝福', 44, 262, 46, C.text, F.serif, 600);
  text(ctx, '点亮成一棵树', 44, 318, 46, C.gold, F.serif, 600);
  font(ctx, 19, F.sans, 400);
  ctx.fillStyle = C.muted;
  wrap(ctx, '把照片排成一段回忆，逐张配文，再写下对方的名字。', 44, 362, 600, 28);
  ctx.restore();

  // gesture hint
  ghostChip(ctx, 44, 424, '张掌 · 拆开礼盒', { size: 17, h: 40 });

  // CTA
  button(ctx, 34, 1408, 686, 88, '开始制作礼盒', { press: smoothstep(1.1, 1.17, h) * (1 - smoothstep(1.2, 1.3, h)) });
  if (h > 1.1 && h < 1.5) ripple(ctx, 377, 1452, clamp((h - 1.1) / 0.35), C.gold);
  text(ctx, '¥6.90 · 收礼人免费拆开', SW / 2, 1540, 18, C.muted2, F.sans, 400, 'center');
  homeBar(ctx);
}

export const SCREENS = { home, guide, letter, photos, caption, review, pay, link, unbox, pinch, wish, keep };
