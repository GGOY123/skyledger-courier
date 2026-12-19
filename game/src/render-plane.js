// The courier aircraft, drawn as a detailed rear-view chase model: fuselage, dihedral
// wings with navigation lights, tail fin, spinning propeller blur, fixed gear, damage
// smoke and boost vortices. Screen space, scaled from its true projected depth.

import { PALETTE } from './config.js';
import { surfaceAt } from './world.js';
import { projectWorld, rotateWithCamera } from './render-sky.js';

const CX = 640;
const CY = 360;
const FOCAL = CX / Math.tan((50 * Math.PI) / 180 / 2);

function glowDot(ctx, x, y, radius, color, alpha = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = radius * 5;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWing(ctx, side) {
  ctx.save();
  ctx.scale(side, 1);
  const gradient = ctx.createLinearGradient(20, -10, 190, 32);
  gradient.addColorStop(0, PALETTE.planeWing);
  gradient.addColorStop(0.55, '#b9b3a5');
  gradient.addColorStop(1, '#8d897f');
  ctx.beginPath();
  ctx.moveTo(28, -6);
  ctx.lineTo(186, 12);
  ctx.quadraticCurveTo(198, 17, 188, 28);
  ctx.lineTo(96, 30);
  ctx.lineTo(34, 20);
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.strokeStyle = 'rgba(48, 48, 50, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 241, 210, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(36, -3);
  ctx.lineTo(184, 14);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(52, 52, 58, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(92, 18);
  ctx.lineTo(96, 29);
  ctx.moveTo(142, 24);
  ctx.lineTo(146, 30);
  ctx.stroke();
  ctx.fillStyle = PALETTE.planeAccent;
  ctx.fillRect(160, 20, 18, 3);
  ctx.restore();
}

function drawProp(ctx, time, plane) {
  const speed = plane.engineOn ? 3.2 + plane.throttle * 17 : 0.6;
  ctx.save();
  ctx.translate(0, -112);
  ctx.globalAlpha = 0.12 + plane.throttle * 0.12;
  ctx.fillStyle = '#e9e3d3';
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.3 + plane.throttle * 0.2;
  ctx.strokeStyle = 'rgba(255, 246, 224, 0.8)';
  ctx.lineWidth = 4;
  for (let blade = 0; blade < 3; blade += 1) {
    const angle = (time * speed + plane.prop * 0.25) + (blade / 3) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(0, 0, 55, angle, angle + 0.55);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = PALETTE.planeDark;
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  void time;
}

function drawSmoke(ctx, plane, time) {
  const damage = plane.hull < 62 ? (62 - plane.hull) / 62 : 0;
  if (damage <= 0 && plane.damageFlash <= 0) return;
  const puffs = 7;
  for (let index = 0; index < puffs; index += 1) {
    const phase = (time * 0.9 + index * 0.19) % 1;
    const x = Math.sin(index * 2.1 + time) * 16 + (index % 2 === 0 ? -8 : 8);
    const y = 96 + phase * 90;
    const radius = 8 + phase * 20;
    ctx.globalAlpha = (1 - phase) * (0.12 + damage * 0.5);
    ctx.fillStyle = index % 3 === 0 ? '#ffb066' : '#6f6a63';
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawVortices(ctx, plane) {
  if (!plane.boost) return;
  ctx.save();
  ctx.globalAlpha = 0.18 + Math.sin(plane.prop * 3) * 0.05;
  ctx.strokeStyle = '#f4f1e6';
  ctx.lineWidth = 2.4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 184, 22);
    ctx.quadraticCurveTo(side * 150, 86, side * 74, 154);
    ctx.stroke();
    ctx.globalAlpha *= 0.7;
  }
  ctx.restore();
}

export function drawAircraft(ctx, world, plane, camera, time) {
  const center = projectWorld(camera, plane.x, plane.y, plane.z);
  if (!center) return;
  const depth = Math.max(10, center.z);
  const scale = Math.max(0.5, Math.min(1.7, FOCAL / depth / 55));
  const rotated = rotateWithCamera(camera, center.x, center.y);
  const shakeX = Math.sin(time * 83) * camera.shake * 5 + Math.sin(time * 31) * camera.shake * 2;
  const shakeY = Math.cos(time * 71) * camera.shake * 4;

  const surface = surfaceAt(world, plane.x, plane.z);
  const altitude = plane.y - surface.ground;
  if (altitude < 34 && surface.kind !== 'sea') {
    const shadowPoint = projectWorld(camera, plane.x, surface.ground + 0.3, plane.z);
    if (shadowPoint) {
      const shadow = rotateWithCamera(camera, shadowPoint.x, shadowPoint.y);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 0.3 - altitude / 140);
      ctx.fillStyle = '#0a0e16';
      ctx.beginPath();
      ctx.ellipse(shadow.x + shakeX, shadow.y + shakeY, 165 * scale, 32 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.save();
  ctx.translate(rotated.x + shakeX, rotated.y + shakeY);
  ctx.rotate(plane.roll + camera.roll);
  ctx.scale(scale, scale * (1 + Math.sin(plane.pitch) * 0.16));
  drawSmoke(ctx, plane, time);
  drawVortices(ctx, plane);
  drawProp(ctx, time, plane);

  drawWing(ctx, -1);
  drawWing(ctx, 1);

  ctx.fillStyle = '#8f8b7f';
  ctx.strokeStyle = 'rgba(40, 42, 48, 0.6)';
  ctx.lineWidth = 1.2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 14, 84);
    ctx.lineTo(side * 96, 92);
    ctx.lineTo(side * 84, 102);
    ctx.lineTo(side * 12, 98);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const fin = ctx.createLinearGradient(-10, 60, 12, 134);
  fin.addColorStop(0, PALETTE.planeBody);
  fin.addColorStop(1, '#a9a396');
  ctx.beginPath();
  ctx.moveTo(0, 56);
  ctx.lineTo(11, 130);
  ctx.lineTo(-9, 132);
  ctx.lineTo(-12, 62);
  ctx.closePath();
  ctx.fillStyle = fin;
  ctx.fill();
  ctx.strokeStyle = 'rgba(48, 48, 52, 0.65)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = PALETTE.planeAccent;
  ctx.beginPath();
  ctx.moveTo(-4, 74);
  ctx.lineTo(7, 92);
  ctx.lineTo(-7, 90);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2c2f38';
  ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('07', 0, 118);

  const body = ctx.createLinearGradient(-30, 0, 30, 0);
  body.addColorStop(0, '#f2e9d7');
  body.addColorStop(0.42, PALETTE.planeBody);
  body.addColorStop(1, '#9c978c');
  ctx.beginPath();
  ctx.moveTo(0, -124);
  ctx.bezierCurveTo(19, -112, 29, -76, 30, -24);
  ctx.bezierCurveTo(30, 28, 22, 74, 13, 102);
  ctx.lineTo(10, 124);
  ctx.lineTo(-10, 124);
  ctx.lineTo(-13, 102);
  ctx.bezierCurveTo(-22, 74, -30, 28, -30, -24);
  ctx.bezierCurveTo(-29, -76, -19, -112, 0, -124);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(46, 48, 54, 0.7)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.globalAlpha = 0.35;
  ctx.fillStyle = PALETTE.planeBelly;
  ctx.beginPath();
  ctx.ellipse(0, 22, 22, 76, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.strokeStyle = PALETTE.planeAccent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-24, 24);
  ctx.bezierCurveTo(-18, 58, -14, 82, -11, 100);
  ctx.moveTo(24, 24);
  ctx.bezierCurveTo(18, 58, 14, 82, 11, 100);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(70, 68, 64, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-24, -30);
  ctx.lineTo(24, -30);
  ctx.moveTo(-25, 44);
  ctx.lineTo(25, 44);
  ctx.moveTo(-18, 66);
  ctx.lineTo(18, 66);
  ctx.stroke();

  const glass = ctx.createLinearGradient(-18, -68, 18, -22);
  glass.addColorStop(0, '#b9dfe8');
  glass.addColorStop(0.5, PALETTE.planeGlass);
  glass.addColorStop(1, '#3d6f86');
  ctx.beginPath();
  ctx.ellipse(0, -48, 20, 25, 0, 0, Math.PI * 2);
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = '#2b3038';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -50, 15, Math.PI * 1.12, Math.PI * 1.48);
  ctx.stroke();

  ctx.fillStyle = '#3a3d42';
  ctx.beginPath();
  ctx.arc(0, -45, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9b79b';
  ctx.beginPath();
  ctx.arc(0, -48, 3.6, 0, Math.PI * 2);
  ctx.fill();

  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#5b5a58';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(side * 54, 26);
    ctx.lineTo(side * 60, 54);
    ctx.stroke();
    ctx.fillStyle = '#23262c';
    ctx.beginPath();
    ctx.ellipse(side * 60, 58, 10, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7f7a70';
    ctx.beginPath();
    ctx.ellipse(side * 60, 57, 4, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(55, 55, 58, 0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-4, -80);
  ctx.lineTo(-6, -128);
  ctx.stroke();
  glowDot(ctx, -2, -130, 1.6, PALETTE.strobe, 1);

  glowDot(ctx, -188, 20, 3.2, PALETTE.navRed, 0.95);
  glowDot(ctx, 188, 20, 3.2, PALETTE.navGreen, 0.95);
  const blink = (Math.sin(time * 5.4) + 1) / 2;
  glowDot(ctx, 0, 134, 2.2, PALETTE.strobe, blink > 0.82 ? 1 : 0.18);
  glowDot(ctx, 0, -120, 3.2, '#ffd9a0', 0.35 + plane.throttle * 0.4);
  ctx.restore();
  void CX;
  void CY;
}
