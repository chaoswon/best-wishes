// The phone object: body, bezel, screen clipping, glare, and the screen content hook.
import { clamp, roundRect, hexA } from '../util.js';
import { PHONE, SCREEN, SW, SH, C, F, font, text } from './atoms.js';

export function drawPhone(ctx, t, opts = {}) {
  const { screen, yOffset = 0, alpha = 1, zoom = null, scale = 1 } = opts;
  if (alpha <= 0.004) return;
  const { x, y, w, h, r } = PHONE;

  ctx.save();
  ctx.globalAlpha *= alpha;
  // camera push: keep the phone centred while nudging it up on the y axis
  ctx.translate(0, yOffset);
  if (scale !== 1) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(scale, scale);
    ctx.translate(-(x + w / 2), -(y + h / 2));
  }

  // ambient glow behind the device
  const g0 = ctx.createRadialGradient(x + w / 2, y + h * 0.46, 40, x + w / 2, y + h * 0.46, w * 1.05);
  g0.addColorStop(0, 'rgba(242,207,135,0.18)');
  g0.addColorStop(0.42, 'rgba(242,207,135,0.06)');
  g0.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g0;
  ctx.fillRect(x - w * 0.6, y - 120, w * 2.2, h * 1.3);

  // floor shadow
  const sh = ctx.createRadialGradient(x + w / 2, y + h + 30, 20, x + w / 2, y + h + 30, w * 0.72);
  sh.addColorStop(0, 'rgba(0,0,0,0.6)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h + 26, w * 0.6, 60, 0, 0, Math.PI * 2);
  ctx.fill();

  // body
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 26;
  roundRect(ctx, x, y, w, h, r);
  const bg = ctx.createLinearGradient(x, y, x + w, y + h);
  bg.addColorStop(0, '#26221b');
  bg.addColorStop(0.18, '#14110d');
  bg.addColorStop(0.5, '#0b0908');
  bg.addColorStop(0.82, '#15120e');
  bg.addColorStop(1, '#241f18');
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.restore();

  // rim light
  ctx.save();
  roundRect(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r - 0.75);
  const rim = ctx.createLinearGradient(x, y, x + w, y + h);
  rim.addColorStop(0, 'rgba(255,226,170,0.55)');
  rim.addColorStop(0.35, 'rgba(255,226,170,0.1)');
  rim.addColorStop(0.7, 'rgba(255,226,170,0.06)');
  rim.addColorStop(1, 'rgba(255,226,170,0.42)');
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  // side buttons
  ctx.fillStyle = '#1a1610';
  roundRect(ctx, x - 4, y + 320, 5, 62, 2.5);
  ctx.fill();
  roundRect(ctx, x - 4, y + 402, 5, 108, 2.5);
  ctx.fill();
  roundRect(ctx, x - 4, y + 528, 5, 108, 2.5);
  ctx.fill();
  roundRect(ctx, x + w - 1, y + 430, 5, 150, 2.5);
  ctx.fill();

  // screen
  ctx.save();
  roundRect(ctx, SCREEN.x, SCREEN.y, SCREEN.w, SCREEN.h, SCREEN.r);
  ctx.clip();
  ctx.fillStyle = '#04120f';
  ctx.fillRect(SCREEN.x, SCREEN.y, SCREEN.w, SCREEN.h);

  ctx.save();
  ctx.translate(SCREEN.x, SCREEN.y);
  if (zoom) {
    ctx.translate(zoom.x, zoom.y);
    ctx.scale(zoom.s, zoom.s);
    ctx.translate(-zoom.x, -zoom.y);
  }
  screen(ctx, t);
  ctx.restore();

  // screen glare
  const gl = ctx.createLinearGradient(SCREEN.x, SCREEN.y, SCREEN.x + SCREEN.w * 0.9, SCREEN.y + SCREEN.h * 0.55);
  gl.addColorStop(0, 'rgba(255,255,255,0.055)');
  gl.addColorStop(0.4, 'rgba(255,255,255,0.012)');
  gl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gl;
  ctx.fillRect(SCREEN.x, SCREEN.y, SCREEN.w, SCREEN.h);

  // inner edge shadow (screen sits under the glass)
  ctx.save();
  roundRect(ctx, SCREEN.x, SCREEN.y, SCREEN.w, SCREEN.h, SCREEN.r);
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  ctx.restore(); // end screen clip

  // notch pill sits on top of the screen edge
  ctx.save();
  ctx.fillStyle = '#020504';
  roundRect(ctx, x + w / 2 - 74, y + 14, 148, 34, 18);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + w / 2 + 46, y + 31, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#0d1c19';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + w / 2 + 46, y + 31, 2.2, 0, Math.PI * 2);
  ctx.fillStyle = '#123a33';
  ctx.fill();
  ctx.restore();

  ctx.restore();
}
