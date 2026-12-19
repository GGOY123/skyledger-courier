// Every lit instrument and screen: ALT/SPD/HDG, compass tape, artificial horizon,
// throttle/fuel/hull gauges, mission banner, warnings, and the title, pause, landing,
// crash and win screens. This file only reads the run; it never changes it.

import { AIRCRAFT, FONTS, MISSIONS, PALETTE, RUNWAY, SCORE, VIEW } from './config.js';
import { altitudeFt, sinkFpm } from './flight.js';
import { currentTarget, dropCheck, missionForPhase } from './world.js';

const CX = VIEW.width / 2;

function rounded(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

function panel(ctx, x, y, width, height, alpha = 0.74, stroke = PALETTE.panelEdge) {
  ctx.save();
  rounded(ctx, x, y, width, height, 10);
  ctx.fillStyle = `rgba(8, 13, 24, ${alpha})`;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function label(ctx, text, x, y, options = {}) {
  ctx.save();
  ctx.font = options.font ?? FONTS.label;
  ctx.fillStyle = options.color ?? PALETTE.hudDim;
  ctx.textAlign = options.align ?? 'left';
  ctx.textBaseline = options.baseline ?? 'alphabetic';
  if (options.alpha !== undefined) ctx.globalAlpha = options.alpha;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function value(ctx, text, x, y, size = 38, color = PALETTE.hud) {
  ctx.save();
  ctx.font = `700 ${size}px ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, monospace`;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
  ctx.restore();
}

function angleDiffDeg(a, b) {
  let difference = a - b;
  while (difference > 180) difference -= 360;
  while (difference < -180) difference += 360;
  return difference;
}

function drawTopBar(ctx, game) {
  const { plane, world } = game;
  const gradient = ctx.createLinearGradient(0, 0, 0, 150);
  gradient.addColorStop(0, 'rgba(6, 10, 18, 0.94)');
  gradient.addColorStop(0.62, 'rgba(6, 10, 18, 0.62)');
  gradient.addColorStop(1, 'rgba(6, 10, 18, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, 150);
  ctx.strokeStyle = 'rgba(255, 220, 160, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 104);
  ctx.lineTo(VIEW.width, 104);
  ctx.stroke();

  const alt = Math.round(altitudeFt(plane));
  const speed = Math.round(plane.speed);
  const heading = Math.round((((plane.yaw * 180) / Math.PI) % 360 + 360) % 360);
  const stats = [
    { name: 'ALT', text: String(alt), unit: 'FT', x: 34 },
    { name: 'SPD', text: String(speed), unit: 'KT', x: 218 },
    { name: 'HDG', text: String(heading).padStart(3, '0'), unit: '°', x: 402 },
  ];
  for (const stat of stats) {
    label(ctx, stat.name, stat.x, 26, { color: PALETTE.hudDim, font: '700 11px "Segoe UI", Arial, sans-serif' });
    value(ctx, stat.text, stat.x, 68, 38, PALETTE.hud);
    label(ctx, stat.unit, stat.x + ctx.measureText(stat.text).width + 8, 68, {
      color: PALETTE.hudDim,
      font: '600 12px ui-monospace, Menlo, monospace',
    });
  }
  ctx.strokeStyle = 'rgba(255, 231, 176, 0.18)';
  for (const x of [200, 384]) {
    ctx.beginPath();
    ctx.moveTo(x, 20);
    ctx.lineTo(x, 74);
    ctx.stroke();
  }

  const mission = missionForPhase(world.phase);
  label(ctx, `MISSION ${mission.number} / 3  ·  ${mission.title}`, CX, 28, {
    color: PALETTE.hud,
    font: '700 18px "Segoe UI", "Helvetica Neue", Arial, sans-serif',
    align: 'center',
  });

  let subline = '';
  if (world.phase === 'rings') {
    const target = currentTarget(world, plane);
    subline = `RING ${Math.min(world.ringIndex + 1, world.rings.length)} OF ${world.rings.length}  ·  ${Math.round(target?.distance ?? 0)} m AHEAD`;
  } else if (world.phase === 'cargo') {
    const check = dropCheck(world, plane);
    subline = check.ok ? 'IN THE DROP ZONE  ·  SPACE TO RELEASE' : `DROP ZONE ${Math.round(check.distance)} m  ·  SPACE OVER THE ISLAND`;
  } else if (world.phase === 'landing') {
    const target = currentTarget(world, plane);
    subline = `RUNWAY ${Math.round(target?.distance ?? 0)} m  ·  UNDER ${AIRCRAFT.maxLandingSpeed} kt`;
  } else {
    subline = 'RUN COMPLETE';
  }
  label(ctx, subline, CX, 52, {
    color: world.phase === 'cargo' && dropCheck(world, plane).ok ? PALETTE.good : PALETTE.hudDim,
    font: '600 13px "Segoe UI", "Helvetica Neue", Arial, sans-serif',
    align: 'center',
  });

  if (world.phase === 'rings') {
    for (let index = 0; index < world.rings.length; index += 1) {
      const ring = world.rings[index];
      const x = CX - (world.rings.length - 1) * 9 + index * 18;
      ctx.beginPath();
      ctx.arc(x, 72, 3, 0, Math.PI * 2);
      ctx.fillStyle =
        ring.state === 'cleared' ? PALETTE.good : ring.state === 'scraped' ? PALETTE.danger : ring.state === 'missed' ? PALETTE.warn : 'rgba(255, 231, 176, 0.22)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 231, 176, 0.3)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  label(ctx, 'SCORE', VIEW.width - 34, 26, { color: PALETTE.hudDim, align: 'right' });
  value(ctx, String(world.score), VIEW.width - 34 - 118, 68, 36, PALETTE.hud);
  ctx.save();
  ctx.textAlign = 'right';
  ctx.font = '600 12px ui-monospace, Menlo, monospace';
  ctx.fillStyle = PALETTE.hudDim;
  const minutes = Math.floor(world.elapsed / 60);
  const seconds = Math.floor(world.elapsed % 60);
  ctx.fillText(`T+${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`, VIEW.width - 34, 88);
  ctx.restore();
}

function drawCompass(ctx, game) {
  const { plane, world } = game;
  const heading = (((plane.yaw * 180) / Math.PI) % 360 + 360) % 360;
  const width = 680;
  const left = CX - width / 2;
  const top = 112;
  panel(ctx, left, top, width, 36, 0.5, 'rgba(255, 220, 160, 0.18)');
  ctx.save();
  ctx.beginPath();
  ctx.rect(left + 8, top, width - 16, 36);
  ctx.clip();
  const pxPerDegree = 5.4;
  for (let offset = -70; offset <= 70; offset += 5) {
    const degrees = heading + offset;
    const x = CX + offset * pxPerDegree;
    const major = Math.round(degrees) % 30 === 0;
    const cardinal = Math.round(degrees) % 90 === 0;
    ctx.strokeStyle = cardinal ? PALETTE.hud : major ? PALETTE.hudDim : 'rgba(255, 231, 176, 0.2)';
    ctx.lineWidth = cardinal ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, top + 26);
    ctx.lineTo(x, top + (major ? 14 : 20));
    ctx.stroke();
    if (major) {
      const normalized = ((Math.round(degrees) % 360) + 360) % 360;
      const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
      ctx.font = cardinal ? '700 13px "Segoe UI", Arial, sans-serif' : '600 10px ui-monospace, Menlo, monospace';
      ctx.fillStyle = cardinal ? PALETTE.hud : PALETTE.hudDim;
      ctx.textAlign = 'center';
      ctx.fillText(names[normalized] ?? String(normalized), x, top + 11);
    }
  }
  const target = currentTarget(world, plane);
  if (target && Math.abs(target.bearing) <= 70) {
    const x = CX + target.bearing * pxPerDegree;
    ctx.fillStyle = PALETTE.ring;
    ctx.beginPath();
    ctx.moveTo(x, top + 30);
    ctx.lineTo(x - 4, top + 35);
    ctx.lineTo(x + 4, top + 35);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.hud;
  ctx.beginPath();
  ctx.moveTo(CX, top + 30);
  ctx.lineTo(CX - 5, top + 36);
  ctx.lineTo(CX + 5, top + 36);
  ctx.closePath();
  ctx.fill();
}

function drawAttitude(ctx, game) {
  const { plane } = game;
  const x = 22;
  const y = 540;
  panel(ctx, x, y, 214, 160, 0.68);
  label(ctx, 'ATTITUDE', x + 12, y + 18, { color: PALETTE.hudDim });
  const centerX = x + 70;
  const centerY = y + 88;
  const radius = 54;
  ctx.save();
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(centerX, centerY);
  ctx.rotate(-plane.roll);
  const pitchPixels = Math.max(-80, Math.min(80, ((plane.pitch * 180) / Math.PI) * 3.2));
  ctx.fillStyle = '#2c5b84';
  ctx.fillRect(-100, -120 + pitchPixels, 200, 120);
  ctx.fillStyle = '#5d4b39';
  ctx.fillRect(-100, pitchPixels, 200, 120);
  ctx.strokeStyle = 'rgba(255, 247, 224, 0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-100, pitchPixels);
  ctx.lineTo(100, pitchPixels);
  ctx.stroke();
  ctx.font = '600 8px ui-monospace, Menlo, monospace';
  ctx.fillStyle = 'rgba(255, 247, 224, 0.6)';
  ctx.textAlign = 'center';
  for (let degrees = -20; degrees <= 20; degrees += 10) {
    if (degrees === 0) continue;
    const lineY = pitchPixels + degrees * 3.2;
    ctx.beginPath();
    ctx.moveTo(-24, lineY);
    ctx.lineTo(24, lineY);
    ctx.stroke();
    ctx.fillText(String(degrees), 34, lineY + 3);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255, 231, 176, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.hud;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(centerX - 18, centerY);
  ctx.lineTo(centerX - 5, centerY);
  ctx.moveTo(centerX + 5, centerY);
  ctx.lineTo(centerX + 18, centerY);
  ctx.moveTo(centerX, centerY - 2);
  ctx.lineTo(centerX, centerY + 4);
  ctx.stroke();
  ctx.fillStyle = PALETTE.hud;
  ctx.beginPath();
  ctx.arc(centerX, centerY, 2, 0, Math.PI * 2);
  ctx.fill();

  const vertical = Math.round(plane.verticalSpeed * 196.85);
  label(ctx, 'V/S', x + 140, y + 48, { color: PALETTE.hudDim });
  value(ctx, `${vertical > 0 ? '+' : ''}${vertical}`, x + 140, y + 66, 15, vertical < -900 ? PALETTE.danger : PALETTE.hud);
  label(ctx, 'FPM', x + 140, y + 80, { color: PALETTE.hudDim, font: FONTS.small });
  label(ctx, plane.onGround ? 'ON GROUND' : plane.stalled ? 'STALL' : 'CLEAN', x + 140, y + 108, {
    color: plane.stalled ? PALETTE.danger : plane.onGround ? PALETTE.warn : PALETTE.good,
    font: '700 10px "Segoe UI", Arial, sans-serif',
  });
  label(ctx, plane.gearDown ? 'GEAR DOWN' : 'GEAR UP', x + 140, y + 126, { color: PALETTE.hudDim, font: FONTS.small });
  label(ctx, `HDG ${String(Math.round((((plane.yaw * 180) / Math.PI) % 360 + 360) % 360)).padStart(3, '0')}°`, x + 140, y + 144, {
    color: PALETTE.hudDim,
    font: FONTS.small,
  });
}

function gauge(ctx, x, y, width, title, fraction, text, color) {
  label(ctx, title, x, y, { color: PALETTE.hudDim });
  ctx.save();
  ctx.textAlign = 'right';
  ctx.font = '700 11px ui-monospace, Menlo, monospace';
  ctx.fillStyle = color;
  ctx.fillText(text, x + width, y);
  ctx.restore();
  rounded(ctx, x, y + 7, width, 8, 4);
  ctx.fillStyle = 'rgba(255, 231, 176, 0.13)';
  ctx.fill();
  rounded(ctx, x, y + 7, Math.max(3, width * Math.max(0, Math.min(1, fraction))), 8, 4);
  ctx.fillStyle = color;
  ctx.fill();
  for (let tick = 1; tick < 10; tick += 1) {
    const tickX = x + (width * tick) / 10;
    ctx.strokeStyle = 'rgba(6, 10, 18, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tickX, y + 7);
    ctx.lineTo(tickX, y + 15);
    ctx.stroke();
  }
}

function drawGauges(ctx, game) {
  const { plane, world } = game;
  const x = 1006;
  const y = 540;
  const width = 252;
  panel(ctx, x, y, width, 160, 0.68);
  label(ctx, 'ENGINE', x + 12, y + 18, { color: PALETTE.hudDim });
  const fuelColor = plane.fuel < 20 ? PALETTE.danger : plane.fuel < 40 ? PALETTE.warn : PALETTE.cool;
  const hullColor = plane.hull < 30 ? PALETTE.danger : plane.hull < 60 ? PALETTE.warn : PALETTE.good;
  gauge(ctx, x + 14, y + 34, width - 28, 'THROTTLE', plane.throttle, `${Math.round(plane.throttle * 100)}%`, PALETTE.warn);
  gauge(ctx, x + 14, y + 68, width - 28, 'FUEL', plane.fuel / AIRCRAFT.fuelMax, `${Math.round(plane.fuel)}%`, fuelColor);
  gauge(ctx, x + 14, y + 102, width - 28, 'HULL', plane.hull / AIRCRAFT.hullMax, `${Math.round(plane.hull)}%`, hullColor);
  label(ctx, plane.boost ? 'BOOST ENGAGED · FUEL BURN HIGH' : plane.engineOn ? 'PROP 2,400 RPM · ENGINE NOMINAL' : 'ENGINE OUT — GLIDE', x + 14, y + 138, {
    color: plane.boost ? PALETTE.warn : plane.engineOn ? PALETTE.hudDim : PALETTE.danger,
    font: '600 10px "Segoe UI", Arial, sans-serif',
  });
  label(ctx, world.phase === 'landing' ? 'FLAPS 20 · GEAR DOWN' : plane.gearDown ? 'GEAR DOWN' : 'GEAR UP', x + 14, y + 152, {
    color: PALETTE.hudDim,
    font: '500 10px "Segoe UI", Arial, sans-serif',
  });
}

function drawPhasePanel(ctx, game) {
  const { plane, world } = game;
  if (world.phase === 'cargo') {
    const check = dropCheck(world, plane);
    const width = 380;
    panel(ctx, CX - width / 2, 154, width, 34, 0.55, check.ok ? 'rgba(147, 224, 141, 0.5)' : PALETTE.panelEdge);
    label(ctx, check.ok ? 'IN THE ZONE — PRESS SPACE TO DROP' : `DROP ZONE ${Math.round(check.distance)} m · ALT ${Math.round(altitudeFt(plane))} ft`, CX, 176, {
      color: check.ok ? PALETTE.good : PALETTE.hud,
      font: '700 12px "Segoe UI", Arial, sans-serif',
      align: 'center',
    });
  } else if (world.phase === 'landing') {
    const width = 430;
    panel(ctx, CX - width / 2, 154, width, 34, 0.55);
    const speedOk = plane.speed <= AIRCRAFT.maxLandingSpeed;
    const sink = Math.round(sinkFpm(plane));
    const sinkOk = sink <= 760;
    label(ctx, `${Math.round(plane.speed)} kt ${speedOk ? 'OK' : 'FAST'}  ·  ${sink} fpm ${sinkOk ? 'OK' : 'STEEP'}  ·  ${Math.abs(plane.x).toFixed(0)} m OFFSET`, CX, 176, {
      color: speedOk && sinkOk ? PALETTE.good : PALETTE.warn,
      font: '700 12px ui-monospace, Menlo, monospace',
      align: 'center',
    });
  }
}

function drawWarnings(ctx, game) {
  const { plane, world } = game;
  const blink = (Math.sin(game.time * 8) + 1) / 2;
  if (plane.stalled) {
    ctx.save();
    ctx.globalAlpha = 0.65 + blink * 0.35;
    label(ctx, 'STALL', CX, 386, {
      color: PALETTE.danger,
      font: '800 44px "Segoe UI", Arial, sans-serif',
      align: 'center',
    });
    label(ctx, 'NOSE DOWN · ADD POWER', CX, 410, {
      color: PALETTE.danger,
      font: '700 12px "Segoe UI", Arial, sans-serif',
      align: 'center',
    });
    ctx.restore();
  }
  if (plane.fuel < 20 && plane.engineOn) {
    ctx.save();
    ctx.globalAlpha = 0.55 + blink * 0.35;
    label(ctx, 'LOW FUEL', CX, 446, { color: PALETTE.warn, font: '700 18px "Segoe UI", Arial, sans-serif', align: 'center' });
    ctx.restore();
  }
  if (!plane.engineOn && !plane.onGround) {
    label(ctx, 'ENGINE OUT — GLIDE TO THE STRIP', CX, 468, { color: PALETTE.danger, font: '700 14px "Segoe UI", Arial, sans-serif', align: 'center' });
  }
  if (world.messageTime > 0 && world.message) {
    const color = world.messageKind === 'danger' ? PALETTE.danger : world.messageKind === 'warn' ? PALETTE.warn : world.messageKind === 'good' ? PALETTE.good : PALETTE.hud;
    const width = Math.max(240, ctx.measureText(world.message).width + 70);
    panel(ctx, CX - width / 2, 196, width, 30, 0.6, 'rgba(255, 220, 160, 0.22)');
    label(ctx, world.message, CX, 216, { color, font: '700 13px "Segoe UI", Arial, sans-serif', align: 'center' });
  }
}

function drawControls(ctx) {
  label(ctx, 'W/S THROTTLE   ·   A/D BANK & TURN   ·   MOUSE GENTLE STEER   ·   SHIFT BOOST   ·   SPACE DROP   ·   P PAUSE   ·   R RESTART', CX, 711, {
    color: 'rgba(255, 231, 176, 0.48)',
    font: '500 10px "Segoe UI", Arial, sans-serif',
    align: 'center',
  });
}

function drawVignette(ctx, game) {
  const gradient = ctx.createRadialGradient(CX, 380, 250, CX, 380, 760);
  gradient.addColorStop(0, 'rgba(4, 8, 16, 0)');
  gradient.addColorStop(1, 'rgba(4, 8, 16, 0.48)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (game.plane.damageFlash > 0) {
    const flash = ctx.createRadialGradient(CX, 360, 280, CX, 360, 760);
    flash.addColorStop(0, 'rgba(255, 60, 40, 0)');
    flash.addColorStop(1, `rgba(255, 60, 40, ${0.45 * game.plane.damageFlash})`);
    ctx.fillStyle = flash;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

export function drawHUD(ctx, game) {
  drawTopBar(ctx, game);
  drawCompass(ctx, game);
  drawPhasePanel(ctx, game);
  drawAttitude(ctx, game);
  drawGauges(ctx, game);
  drawWarnings(ctx, game);
  drawControls(ctx);
  drawVignette(ctx, game);
}

function drawMissionCards(ctx) {
  const x = 914;
  const y = 96;
  const width = 300;
  label(ctx, 'THREE SORTIES · ONE RUN', x, y - 10, { color: PALETTE.hudDim, font: '700 10px "Segoe UI", Arial, sans-serif' });
  MISSIONS.forEach((mission, index) => {
    const top = y + index * 108;
    panel(ctx, x, top, width, 96, 0.62);
    ctx.save();
    ctx.fillStyle = index === 0 ? PALETTE.ring : 'rgba(255, 231, 176, 0.14)';
    ctx.beginPath();
    ctx.arc(x + 28, top + 30, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = index === 0 ? '#0b111e' : PALETTE.hud;
    ctx.font = '800 15px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(mission.number), x + 28, top + 35);
    ctx.restore();
    label(ctx, mission.title, x + 54, top + 28, {
      color: PALETTE.hud,
      font: '700 15px "Segoe UI", Arial, sans-serif',
    });
    label(ctx, mission.brief, x + 54, top + 50, {
      color: PALETTE.hudDim,
      font: '500 11px "Segoe UI", Arial, sans-serif',
    });
    label(ctx, mission.goal, x + 16, top + 78, {
      color: index === 0 ? PALETTE.ring : PALETTE.hudDim,
      font: '600 10px ui-monospace, Menlo, monospace',
    });
  });
}

export function drawTitle(ctx, game) {
  const shade = ctx.createLinearGradient(0, 0, 880, 0);
  shade.addColorStop(0, 'rgba(5, 9, 17, 0.9)');
  shade.addColorStop(0.72, 'rgba(5, 9, 17, 0.45)');
  shade.addColorStop(1, 'rgba(5, 9, 17, 0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 980, VIEW.height);
  const lower = ctx.createLinearGradient(0, 520, 0, VIEW.height);
  lower.addColorStop(0, 'rgba(5, 9, 17, 0)');
  lower.addColorStop(1, 'rgba(5, 9, 17, 0.88)');
  ctx.fillStyle = lower;
  ctx.fillRect(0, 500, VIEW.width, 220);

  label(ctx, 'DAWN ARCHIPELAGO  ·  COURIER RUN 07', 64, 106, {
    color: PALETTE.ring,
    font: '700 12px ui-monospace, Menlo, monospace',
  });
  ctx.save();
  ctx.font = '800 68px "Segoe UI", "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('SKYLEDGER', 60, 180);
  ctx.fillStyle = PALETTE.ring;
  ctx.fillText('COURIER', 60, 246);
  ctx.restore();
  label(ctx, 'A dawn mail run through the islands: six rings, one cargo drop, and the home strip before the fuel runs out.', 64, 282, {
    color: 'rgba(247, 236, 213, 0.78)',
    font: '500 14px "Segoe UI", Arial, sans-serif',
  });

  drawMissionCards(ctx);

  panel(ctx, 64, 452, 540, 174, 0.66);
  label(ctx, 'FLIGHT CONTROLS', 82, 476, { color: PALETTE.ring, font: '700 11px "Segoe UI", Arial, sans-serif' });
  const controls = [
    ['W / S  or  ↑ / ↓', 'throttle'],
    ['A / D  or  ← / →', 'bank & turn'],
    ['MOUSE', 'gentle bank & climb'],
    ['SHIFT', 'boost (burns fuel)'],
    ['SPACE', 'drop cargo'],
    ['P  ·  R', 'pause · restart'],
  ];
  controls.forEach(([keys, action], index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const x = 84 + column * 254;
    const y = 504 + row * 34;
    label(ctx, keys, x, y, { color: PALETTE.hud, font: '700 11px ui-monospace, Menlo, monospace' });
    label(ctx, action, x, y + 14, { color: PALETTE.hudDim, font: '500 10px "Segoe UI", Arial, sans-serif' });
  });

  ctx.save();
  ctx.globalAlpha = 0.62 + Math.sin(game.time * 2.4) * 0.28;
  label(ctx, 'PRESS ENTER OR CLICK TO FLY', CX, 664, {
    color: PALETTE.ink,
    font: '700 16px "Segoe UI", Arial, sans-serif',
    align: 'center',
  });
  ctx.restore();
  label(ctx, 'A complete offline canvas flight game · keyboard + mouse', CX, 690, {
    color: 'rgba(255, 231, 176, 0.4)',
    font: '500 10px "Segoe UI", Arial, sans-serif',
    align: 'center',
  });
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(4, 8, 15, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, CX - 190, 288, 380, 142, 0.82);
  label(ctx, 'PAUSED', CX, 346, { color: PALETTE.hud, font: '800 40px "Segoe UI", Arial, sans-serif', align: 'center' });
  label(ctx, 'P TO RESUME   ·   R TO RESTART', CX, 384, { color: PALETTE.hudDim, font: '600 12px "Segoe UI", Arial, sans-serif', align: 'center' });
}

export function drawLanded(ctx, game) {
  const landing = game.landing ?? { grade: 'B', speed: 100, sink: 300, center: 0, heading: 0 };
  const width = 540;
  const x = CX - width / 2;
  const y = 196;
  panel(ctx, x, y, width, 330, 0.84, 'rgba(255, 220, 160, 0.4)');
  label(ctx, 'HOME LANDING COMPLETE', CX, y + 34, { color: PALETTE.ring, font: '700 13px "Segoe UI", Arial, sans-serif', align: 'center' });
  ctx.save();
  ctx.font = '800 112px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = PALETTE.good;
  ctx.textAlign = 'center';
  ctx.fillText(landing.grade, x + 104, y + 158);
  ctx.restore();
  label(ctx, 'TOUCHDOWN GRADE', x + 104, y + 180, { color: PALETTE.hudDim, font: '600 9px "Segoe UI", Arial, sans-serif', align: 'center' });
  const rows = [
    ['TOUCHDOWN SPEED', `${Math.round(landing.speed)} kt`],
    ['SINK RATE', `${Math.round(landing.sink)} fpm`],
    ['CENTRELINE', `${Math.abs(landing.center).toFixed(1)} m ${landing.center < 0 ? 'L' : 'R'}`],
    ['RUNWAY ALIGNMENT', `${Math.abs(landing.heading).toFixed(0)}°`],
  ];
  rows.forEach(([name, data], index) => {
    label(ctx, name, x + 206, y + 74 + index * 32, { color: PALETTE.hudDim, font: '600 10px "Segoe UI", Arial, sans-serif' });
    label(ctx, data, x + width - 26, y + 74 + index * 32, { color: PALETTE.hud, font: '700 15px ui-monospace, Menlo, monospace', align: 'right' });
  });
  ctx.strokeStyle = 'rgba(255, 231, 176, 0.2)';
  ctx.beginPath();
  ctx.moveTo(x + 30, y + 222);
  ctx.lineTo(x + width - 30, y + 222);
  ctx.stroke();
  label(ctx, 'LANDING POINTS', x + 34, y + 252, { color: PALETTE.hudDim, font: '600 10px "Segoe UI", Arial, sans-serif' });
  label(ctx, `+${game.landingPoints ?? 0}`, x + 34, y + 280, { color: PALETTE.ring, font: '700 26px ui-monospace, Menlo, monospace' });
  label(ctx, 'ENTER / CLICK TO CONTINUE   ·   R TO RESTART', CX, y + 312, { color: PALETTE.hudDim, font: '600 11px "Segoe UI", Arial, sans-serif', align: 'center' });
}

export function drawWin(ctx, game) {
  const summary = game.summary ?? { grade: 'A', score: game.world.score, elapsed: game.world.elapsed, hull: game.plane.hull, fuel: game.plane.fuel, ringsCleared: 0, ringsMissed: 0 };
  ctx.fillStyle = 'rgba(4, 8, 15, 0.58)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const width = 600;
  const x = CX - width / 2;
  const y = 84;
  panel(ctx, x, y, width, 552, 0.86, 'rgba(255, 220, 160, 0.45)');
  label(ctx, 'SKYLEDGER COURIER · DAWN RUN', CX, y + 28, { color: PALETTE.ring, font: '700 10px ui-monospace, Menlo, monospace', align: 'center' });
  label(ctx, 'SORTIE COMPLETE', CX, y + 70, { color: PALETTE.ink, font: '800 34px "Segoe UI", Arial, sans-serif', align: 'center' });
  label(ctx, 'All three sorties flown and the courier home.', CX, y + 94, { color: PALETTE.hudDim, font: '500 12px "Segoe UI", Arial, sans-serif', align: 'center' });

  ctx.save();
  ctx.strokeStyle = 'rgba(147, 224, 141, 0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x + 132, y + 184, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.good;
  ctx.font = '800 86px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(summary.grade, x + 132, y + 216);
  ctx.restore();
  label(ctx, 'FINAL GRADE', x + 132, y + 262, { color: PALETTE.hudDim, font: '600 9px "Segoe UI", Arial, sans-serif', align: 'center' });

  label(ctx, 'SCORE', x + 242, y + 142, { color: PALETTE.hudDim, font: '600 10px "Segoe UI", Arial, sans-serif' });
  value(ctx, String(summary.score), x + 242, y + 188, 48, PALETTE.ring);
  const rows = [
    ['RINGS', `${summary.ringsCleared ?? 0} / 6`, `+${game.ringPoints ?? 0}`],
    ['CARGO DROP', game.world.cargoDropped ? 'DELIVERED' : 'LOST', `+${game.cargoPoints ?? 0}`],
    ['LANDING', game.landing?.grade ?? '—', `+${game.landingPoints ?? 0}`],
    ['TIME BONUS', `${Math.floor(summary.elapsed / 60)}m ${Math.floor(summary.elapsed % 60)}s`, `+${game.timePoints ?? 0}`],
  ];
  rows.forEach(([name, detail, points], index) => {
    const rowY = y + 286 + index * 34;
    label(ctx, name, x + 242, rowY, { color: PALETTE.hudDim, font: '600 10px "Segoe UI", Arial, sans-serif' });
    label(ctx, detail, x + 400, rowY, { color: PALETTE.hud, font: '600 11px ui-monospace, Menlo, monospace', align: 'right' });
    label(ctx, points, x + width - 42, rowY, { color: PALETTE.ring, font: '700 14px ui-monospace, Menlo, monospace', align: 'right' });
  });

  ctx.strokeStyle = 'rgba(255, 231, 176, 0.2)';
  ctx.beginPath();
  ctx.moveTo(x + 42, y + 432);
  ctx.lineTo(x + width - 42, y + 432);
  ctx.stroke();
  label(ctx, `HULL ${Math.round(summary.hull)}%`, x + 52, y + 460, { color: summary.hull < 50 ? PALETTE.warn : PALETTE.good, font: '700 12px ui-monospace, Menlo, monospace' });
  label(ctx, `FUEL ${Math.round(summary.fuel)}%`, x + 182, y + 460, { color: PALETTE.cool, font: '700 12px ui-monospace, Menlo, monospace' });
  label(ctx, `RINGS ${summary.ringsCleared ?? 0}/6 · MISSED ${summary.ringsMissed ?? 0}`, x + 312, y + 460, { color: PALETTE.hudDim, font: '600 11px ui-monospace, Menlo, monospace' });
  label(ctx, 'The ledger is balanced. The islands have their mail.', CX, y + 494, { color: PALETTE.hudDim, font: '500 11px "Segoe UI", Arial, sans-serif', align: 'center' });
  ctx.save();
  ctx.globalAlpha = 0.7 + Math.sin(game.time * 2.4) * 0.25;
  label(ctx, 'R — FLY THE RUN AGAIN   ·   ENTER — NEW RUN', CX, y + 526, { color: PALETTE.ink, font: '700 12px "Segoe UI", Arial, sans-serif', align: 'center' });
  ctx.restore();
}

export function drawCrash(ctx, game) {
  ctx.fillStyle = 'rgba(20, 6, 8, 0.52)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const width = 520;
  const x = CX - width / 2;
  const y = 218;
  panel(ctx, x, y, width, 300, 0.86, 'rgba(255, 107, 87, 0.45)');
  label(ctx, 'AIRFRAME LOST', CX, y + 58, { color: PALETTE.danger, font: '800 38px "Segoe UI", Arial, sans-serif', align: 'center' });
  label(ctx, game.crashCause || 'The run ends here.', CX, y + 92, { color: PALETTE.ink, font: '600 14px "Segoe UI", Arial, sans-serif', align: 'center' });
  label(ctx, 'FINAL SCORE', CX, y + 142, { color: PALETTE.hudDim, font: '600 10px "Segoe UI", Arial, sans-serif', align: 'center' });
  value(ctx, String(game.world.score), CX - 34, y + 186, 46, PALETTE.ring);
  label(ctx, `RINGS ${game.world.ringsCleared} / 6  ·  TIME ${Math.floor(game.world.elapsed / 60)}m ${Math.floor(game.world.elapsed % 60)}s  ·  HULL ${Math.round(game.plane.hull)}%`, CX, y + 220, {
    color: PALETTE.hudDim,
    font: '600 11px ui-monospace, Menlo, monospace',
    align: 'center',
  });
  ctx.save();
  ctx.globalAlpha = 0.7 + Math.sin(game.time * 2.6) * 0.25;
  label(ctx, 'R — RESTART THE RUN', CX, y + 268, { color: PALETTE.ink, font: '700 13px "Segoe UI", Arial, sans-serif', align: 'center' });
  ctx.restore();
}
