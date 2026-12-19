// Sky, sea, clouds, layered mountain ridges, islands, the home runway, the drop pad and
// the glowing rings, all projected into a chase camera. Canvas 2D only, no images.

import { AIRCRAFT, PALETTE, RINGS, RUNWAY, VIEW } from './config.js';
import { angleDifference, surfaceAt } from './world.js';

const CX = VIEW.width / 2;
const CY = VIEW.height / 2;
const FOCAL = CX / Math.tan(VIEW.fov / 2);
const NEAR = VIEW.near;

export function horizonAt(camera) {
  return CY + Math.tan(camera.pitch) * FOCAL;
}

export function createCamera(plane) {
  const camera = { x: 0, y: 0, z: 0, yaw: plane.yaw, pitch: 0, roll: 0, shake: 0 };
  snapCamera(camera, plane);
  return camera;
}

export function snapCamera(camera, plane) {
  camera.yaw = plane.yaw;
  camera.pitch = plane.pitch * 0.55 - 0.06;
  camera.roll = -plane.roll * 0.55;
  camera.x = plane.x - Math.sin(camera.yaw) * AIRCRAFT.cameraDistance;
  camera.y = plane.y + AIRCRAFT.cameraHeight;
  camera.z = plane.z - Math.cos(camera.yaw) * AIRCRAFT.cameraDistance;
  camera.shake = plane.shake ?? 0;
}

export function followCamera(camera, plane, dt) {
  const yawK = 1 - Math.exp(-AIRCRAFT.cameraLag * dt);
  const pitchK = 1 - Math.exp(-3.6 * dt);
  const rollK = 1 - Math.exp(-4.6 * dt);
  const positionK = 1 - Math.exp(-5.2 * dt);
  camera.yaw += angleDifference(plane.yaw, camera.yaw) * yawK;
  camera.pitch += (plane.pitch * 0.55 - 0.06 - camera.pitch) * pitchK;
  camera.roll += (-plane.roll * 0.55 - camera.roll) * rollK;
  const targetX = plane.x - Math.sin(camera.yaw) * AIRCRAFT.cameraDistance;
  const targetY = plane.y + AIRCRAFT.cameraHeight;
  const targetZ = plane.z - Math.cos(camera.yaw) * AIRCRAFT.cameraDistance;
  camera.x += (targetX - camera.x) * positionK;
  camera.y += (targetY - camera.y) * positionK;
  camera.z += (targetZ - camera.z) * positionK;
  camera.shake = plane.shake ?? 0;
}

function toCamera(camera, x, y, z) {
  const dx = x - camera.x;
  const dy = y - camera.y;
  const dz = z - camera.z;
  const sy = Math.sin(camera.yaw);
  const cy = Math.cos(camera.yaw);
  const sp = Math.sin(camera.pitch);
  const cp = Math.cos(camera.pitch);
  return {
    x: dx * cy + dz * -sy,
    y: dx * -sp * sy + dy * cp + dz * -sp * cy,
    z: dx * sy * cp + dy * sp + dz * cy * cp,
  };
}

function screenPoint(point) {
  return { x: CX + (point.x * FOCAL) / point.z, y: CY - (point.y * FOCAL) / point.z, z: point.z };
}

export function projectWorld(camera, x, y, z) {
  const point = toCamera(camera, x, y, z);
  if (point.z <= NEAR) return null;
  return screenPoint(point);
}

function clipNear(points) {
  const clipped = [];
  for (let index = 0; index < points.length; index += 1) {
    const a = points[index];
    const b = points[(index + 1) % points.length];
    const aIn = a.z >= NEAR;
    const bIn = b.z >= NEAR;
    if (aIn) clipped.push(a);
    if (aIn !== bIn) {
      const t = (NEAR - a.z) / (b.z - a.z);
      clipped.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: NEAR });
    }
  }
  return clipped;
}

function projectPolygon(camera, points) {
  const cameraPoints = points.map((point) => toCamera(camera, point[0], point[1], point[2]));
  return clipNear(cameraPoints).map(screenPoint);
}

export function rotateWithCamera(camera, x, y) {
  const cos = Math.cos(camera.roll);
  const sin = Math.sin(camera.roll);
  const dx = x - CX;
  const dy = y - CY;
  return { x: CX + dx * cos - dy * sin, y: CY + dx * sin + dy * cos };
}

function fillPolygon(ctx, points, fillStyle) {
  if (points.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let index = 1; index < points.length; index += 1) ctx.lineTo(points[index].x, points[index].y);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
}

function strokePolygon(ctx, points, strokeStyle, width = 1) {
  if (points.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let index = 1; index < points.length; index += 1) ctx.lineTo(points[index].x, points[index].y);
  ctx.closePath();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = width;
  ctx.stroke();
}

function drawSky(ctx) {
  const gradient = ctx.createLinearGradient(0, 0, 0, CY + 190);
  gradient.addColorStop(0, PALETTE.skyTop);
  gradient.addColorStop(0.3, PALETTE.skyUpper);
  gradient.addColorStop(0.58, PALETTE.skyMid);
  gradient.addColorStop(0.78, PALETTE.skyWarm);
  gradient.addColorStop(0.92, PALETTE.skyGlow);
  gradient.addColorStop(1, PALETTE.skyHorizon);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function directionPoint(camera, az, elev, distance = 9000) {
  return {
    x: camera.x + Math.sin(az) * Math.cos(elev) * distance,
    y: camera.y + Math.sin(elev) * distance,
    z: camera.z + Math.cos(az) * Math.cos(elev) * distance,
  };
}

function drawStars(ctx, world, camera) {
  for (const star of world.stars) {
    const point = directionPoint(camera, star.az, star.elev);
    const screen = projectWorld(camera, point.x, point.y, point.z);
    if (!screen || screen.x < -20 || screen.x > VIEW.width + 20) continue;
    ctx.globalAlpha = star.alpha * Math.max(0.2, Math.min(1, (screen.y + 20) / 260));
    ctx.fillStyle = PALETTE.star;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSun(ctx, world, camera, time) {
  const point = directionPoint(camera, world.sun.az, world.sun.elev, 12000);
  const screen = projectWorld(camera, point.x, point.y, point.z);
  if (!screen || screen.x < -500 || screen.x > VIEW.width + 500) return;
  const horizon = horizonAt(camera);
  const radius = 42;
  const glow = ctx.createRadialGradient(screen.x, screen.y, 6, screen.x, screen.y, 330);
  glow.addColorStop(0, 'rgba(255, 247, 220, 0.9)');
  glow.addColorStop(0.14, 'rgba(255, 208, 142, 0.42)');
  glow.addColorStop(0.48, 'rgba(255, 164, 112, 0.16)');
  glow.addColorStop(1, 'rgba(255, 150, 100, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(screen.x - 340, screen.y - 340, 680, 680);

  const disc = ctx.createRadialGradient(screen.x - 8, screen.y - 8, 2, screen.x, screen.y, radius);
  disc.addColorStop(0, PALETTE.sunCore);
  disc.addColorStop(0.55, PALETTE.sun);
  disc.addColorStop(1, 'rgba(255, 195, 116, 0.9)');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
  ctx.fill();

  const haze = ctx.createLinearGradient(0, horizon - 70, 0, horizon + 50);
  haze.addColorStop(0, 'rgba(255, 190, 130, 0)');
  haze.addColorStop(0.7, 'rgba(255, 190, 130, 0.12)');
  haze.addColorStop(1, 'rgba(255, 210, 160, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(-200, horizon - 70, VIEW.width + 400, 120);
  void time;
}

function drawClouds(ctx, world, camera, time) {
  for (const cloud of world.clouds) {
    const az = cloud.az + cloud.drift * time;
    const delta = angleDifference(az, camera.yaw);
    if (Math.abs(delta) > 1.25) continue;
    const point = directionPoint(camera, az, cloud.elev, 5200);
    const screen = projectWorld(camera, point.x, point.y, point.z);
    if (!screen) continue;
    const depth = Math.max(0.25, Math.cos(delta));
    const size = cloud.size * (0.55 + depth * 0.55);
    const alpha = (0.2 + depth * 0.55) * (0.7 + cloud.shade * 0.3);
    const x = screen.x;
    const y = screen.y;
    ctx.save();
    ctx.globalAlpha = alpha;
    const gradient = ctx.createLinearGradient(x, y - size * 0.4, x, y + size * 0.3);
    gradient.addColorStop(0, PALETTE.cloud);
    gradient.addColorStop(0.6, 'rgba(240, 200, 186, 0.85)');
    gradient.addColorStop(1, PALETTE.cloudWarm);
    ctx.fillStyle = gradient;
    const blobs = [
      [-0.6, 0.02, 0.5, 0.24],
      [-0.2, -0.12, 0.68, 0.34],
      [0.28, -0.05, 0.58, 0.3],
      [0.66, 0.05, 0.4, 0.2],
      [0.02, 0.12, 0.72, 0.2],
    ];
    for (const [ox, oy, w, h] of blobs) {
      ctx.beginPath();
      ctx.ellipse(x + ox * size, y + oy * size, size * w, size * h, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = alpha * 0.45;
    ctx.fillStyle = PALETTE.cloudShade;
    ctx.beginPath();
    ctx.ellipse(x + size * 0.1, y + size * 0.24, size * 0.75, size * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawRidges(ctx, world, camera) {
  const horizon = horizonAt(camera);
  for (const ridge of world.ridges) {
    const samples = ridge.heights.length;
    const top = [];
    for (let screenX = -320; screenX <= VIEW.width + 320; screenX += 7) {
      const angle = camera.yaw + Math.atan((screenX - CX) / FOCAL);
      const wrapped = ((angle / (Math.PI * 2)) % 1 + 1) % 1;
      const index = Math.min(samples - 1, Math.floor(wrapped * samples));
      const elevation = ridge.heights[index];
      top.push({ x: screenX, y: horizon - Math.tan(elevation) * FOCAL });
    }
    ctx.beginPath();
    ctx.moveTo(top[0].x, top[0].y);
    for (let index = 1; index < top.length; index += 1) ctx.lineTo(top[index].x, top[index].y);
    ctx.lineTo(VIEW.width + 320, horizon + 220);
    ctx.lineTo(-320, horizon + 220);
    ctx.closePath();
    ctx.fillStyle = ridge.color;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(top[0].x, top[0].y);
    for (let index = 1; index < top.length; index += 1) ctx.lineTo(top[index].x, top[index].y);
    ctx.strokeStyle = PALETTE.ridgeLit;
    ctx.globalAlpha = ridge.lit;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawSea(ctx, world, camera, time) {
  const horizon = horizonAt(camera);
  if (horizon > VIEW.height + 80) return;
  const gradient = ctx.createLinearGradient(0, horizon, 0, VIEW.height + 160);
  gradient.addColorStop(0, PALETTE.seaFar);
  gradient.addColorStop(0.06, '#a87d84');
  gradient.addColorStop(0.18, PALETTE.seaMid);
  gradient.addColorStop(0.55, '#19354f');
  gradient.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = gradient;
  ctx.fillRect(-320, horizon, VIEW.width + 640, VIEW.height + 400);

  const sunPoint = directionPoint(camera, world.sun.az, world.sun.elev, 12000);
  const sun = projectWorld(camera, sunPoint.x, sunPoint.y, sunPoint.z);
  const sunX = sun ? sun.x : CX;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rows = 26;
  for (let row = 0; row < rows; row += 1) {
    const t = row / rows;
    const y = horizon + Math.pow(t, 1.85) * (VIEW.height - horizon + 100);
    const drift = Math.sin(time * 0.6 + row * 1.7) * (10 + row * 5);
    const half = 40 + row * 26;
    const alpha = (0.16 + 0.3 * Math.cos(t * Math.PI * 0.9)) * (1 - t * 0.35);
    const shine = ctx.createLinearGradient(sunX - half, 0, sunX + half, 0);
    shine.addColorStop(0, 'rgba(255, 195, 130, 0)');
    shine.addColorStop(0.5, `rgba(255, 207, 150, ${alpha})`);
    shine.addColorStop(1, 'rgba(255, 195, 130, 0)');
    ctx.fillStyle = shine;
    ctx.beginPath();
    ctx.ellipse(sunX + drift, y, half * 0.62, Math.max(1.5, 2 + t * 6), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.save();
  for (let row = 0; row < 20; row += 1) {
    const t = row / 20;
    const y = horizon + Math.pow(t, 1.7) * (VIEW.height - horizon + 80);
    const alpha = 0.05 + t * 0.07;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = PALETTE.seaCool;
    ctx.lineWidth = 1 + t * 1.6;
    ctx.beginPath();
    for (let x = -40; x < VIEW.width + 40; x += 34 + row * 2) {
      const wobble = Math.sin(time * 0.8 + x * 0.012 + row * 2.1) * (2 + t * 8);
      ctx.moveTo(x, y + wobble);
      ctx.lineTo(x + 16 + row * 2, y + wobble);
    }
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(255, 214, 170, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-320, horizon);
  ctx.lineTo(VIEW.width + 320, horizon);
  ctx.stroke();
  void world;
}

function islandPoints(island, scale, y) {
  const points = [];
  const count = island.shape.length;
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * Math.PI * 2;
    const radius = island.radius * island.shape[index] * scale;
    points.push([island.x + Math.cos(angle) * radius, y, island.z + Math.sin(angle) * radius]);
  }
  return points;
}

function drawLight(ctx, camera, x, y, z, color, radius = 3) {
  const point = projectWorld(camera, x, y, z);
  if (!point) return;
  const size = Math.max(1.5, Math.min(6, radius * (FOCAL / point.z) * 0.08));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = size * 4;
  ctx.beginPath();
  ctx.arc(point.x, point.y, size, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRunway(ctx, world, camera, island, phase, time) {
  const x = RUNWAY.centerX;
  const elevation = RUNWAY.elevation + 0.16;
  const width = RUNWAY.halfWidth;
  const south = RUNWAY.southZ;
  const north = RUNWAY.northZ;
  const slab = projectPolygon(camera, [
    [x - width, elevation, south],
    [x + width, elevation, south],
    [x + width, elevation, north],
    [x - width, elevation, north],
  ]);
  if (slab.length < 3) return;
  fillPolygon(ctx, slab, PALETTE.runway);
  strokePolygon(ctx, slab, 'rgba(220, 210, 184, 0.3)', 1);

  for (let z = south + 34; z < north - 30; z += 72) {
    const dash = projectPolygon(camera, [
      [x - 1.1, elevation + 0.06, z],
      [x + 1.1, elevation + 0.06, z],
      [x + 1.1, elevation + 0.06, z + 34],
      [x - 1.1, elevation + 0.06, z + 34],
    ]);
    fillPolygon(ctx, dash, 'rgba(226, 220, 200, 0.72)');
  }
  for (const end of [south + 18, north - 44]) {
    for (let bar = 0; bar < 8; bar += 1) {
      const barX = x - width + 4 + bar * (width * 2 - 8) / 8;
      const threshold = projectPolygon(camera, [
        [barX, elevation + 0.08, end],
        [barX + 2.4, elevation + 0.08, end],
        [barX + 2.4, elevation + 0.08, end + 26],
        [barX, elevation + 0.08, end + 26],
      ]);
      fillPolygon(ctx, threshold, 'rgba(230, 224, 204, 0.85)');
    }
  }
  const lit = phase === 'landing';
  for (let z = south; z <= north; z += 80) {
    drawLight(ctx, camera, x - width - 1.6, elevation + 1.1, z, lit ? PALETTE.runwayLight : 'rgba(255, 210, 122, 0.5)', 1.5);
    drawLight(ctx, camera, x + width + 1.6, elevation + 1.1, z, lit ? PALETTE.runwayLight : 'rgba(255, 210, 122, 0.5)', 1.5);
  }
  for (let step = 0; step < 6; step += 1) {
    const z = north + 70 + step * 70;
    drawLight(ctx, camera, x - 9, elevation + 0.6, z, 'rgba(245, 244, 225, 0.85)', 1.6);
    drawLight(ctx, camera, x + 9, elevation + 0.6, z, 'rgba(245, 244, 225, 0.85)', 1.6);
  }
  for (let index = 0; index < 4; index += 1) {
    drawLight(ctx, camera, x - 44 + index * 7, elevation + 1.2, north - 20, index < 2 ? PALETTE.danger : PALETTE.ink, 1.4);
  }
  if (lit) {
    const pulse = 0.4 + Math.sin(time * 2.2) * 0.12;
    ctx.save();
    ctx.globalAlpha = pulse;
    strokePolygon(ctx, slab, PALETTE.warn, 2.2);
    ctx.restore();
  }
  void island;
  void world;
}

function drawHills(ctx, island, camera, time) {
  for (const hill of island.hills ?? []) {
    const baseY = island.elevation;
    const peakX = island.x + hill.dx;
    const peakZ = island.z + hill.dz;
    const peak = projectWorld(camera, peakX, baseY + hill.height, peakZ);
    if (!peak) continue;
    const ring = [];
    const count = 14;
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2;
      const point = projectWorld(
        camera,
        peakX + Math.cos(angle) * hill.radius,
        baseY,
        peakZ + Math.sin(angle) * hill.radius,
      );
      if (point) ring.push(point);
    }
    if (ring.length < 5) continue;
    for (let index = 0; index < ring.length; index += 1) {
      const next = ring[(index + 1) % ring.length];
      const light = 0.45 + 0.5 * Math.max(0, Math.cos((index / ring.length) * Math.PI * 2 - 0.7));
      ctx.beginPath();
      ctx.moveTo(peak.x, peak.y);
      ctx.lineTo(ring[index].x, ring[index].y);
      ctx.lineTo(next.x, next.y);
      ctx.closePath();
      ctx.fillStyle = light > 0.72 ? PALETTE.landLight : light > 0.52 ? PALETTE.land : PALETTE.landShade;
      ctx.globalAlpha = 0.92;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (hill.height > 110) {
      const capY = baseY + hill.height * 0.84;
      const cap = projectWorld(camera, peakX, capY, peakZ);
      if (cap) {
        ctx.beginPath();
        ctx.moveTo(peak.x, peak.y);
        ctx.lineTo(cap.x - 12, cap.y + 4);
        ctx.lineTo(cap.x + 14, cap.y + 5);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255, 235, 210, 0.72)';
        ctx.fill();
      }
    }
    void time;
  }
}

function drawHouses(ctx, island, camera) {
  for (const house of island.houses ?? []) {
    const base = surfaceAt({ islands: [island] }, house.x, house.z).ground;
    const corners = [
      projectWorld(camera, house.x - house.w / 2, base, house.z - house.d / 2),
      projectWorld(camera, house.x + house.w / 2, base, house.z - house.d / 2),
      projectWorld(camera, house.x + house.w / 2, base, house.z + house.d / 2),
      projectWorld(camera, house.x - house.w / 2, base, house.z + house.d / 2),
      projectWorld(camera, house.x - house.w / 2, base + house.h, house.z - house.d / 2),
      projectWorld(camera, house.x + house.w / 2, base + house.h, house.z - house.d / 2),
      projectWorld(camera, house.x + house.w / 2, base + house.h, house.z + house.d / 2),
      projectWorld(camera, house.x - house.w / 2, base + house.h, house.z + house.d / 2),
    ];
    if (corners.some((point) => !point)) continue;
    fillPolygon(ctx, [corners[4], corners[5], corners[6], corners[7]], '#d6c6a5');
    fillPolygon(ctx, [corners[0], corners[1], corners[5], corners[4]], '#b9a98c');
    fillPolygon(ctx, [corners[3], corners[2], corners[6], corners[7]], '#8d816c');
    ctx.beginPath();
    ctx.moveTo(corners[4].x, corners[4].y);
    ctx.lineTo(corners[5].x, corners[5].y);
    ctx.lineTo(corners[7].x, corners[7].y);
    ctx.lineTo(corners[6].x, corners[6].y);
    ctx.closePath();
    ctx.fillStyle = '#7b5a4c';
    ctx.fill();
    const window = projectWorld(camera, house.x, base + house.h * 0.55, house.z + house.d / 2 + 0.4);
    if (window) {
      ctx.fillStyle = 'rgba(255, 205, 120, 0.95)';
      ctx.fillRect(window.x - 1.4, window.y - 1.4, 2.8, 2.8);
    }
  }
}

function drawLighthouse(ctx, island, camera, time) {
  const light = island.lighthouse;
  if (!light) return;
  const base = surfaceAt({ islands: [island] }, light.x, light.z).ground;
  const bottom = projectWorld(camera, light.x, base, light.z);
  const top = projectWorld(camera, light.x, base + light.height, light.z);
  if (!bottom || !top) return;
  const height = Math.max(4, bottom.y - top.y);
  const width = Math.max(2, height * 0.14);
  ctx.beginPath();
  ctx.moveTo(bottom.x - width, bottom.y);
  ctx.lineTo(bottom.x + width, bottom.y);
  ctx.lineTo(top.x + width * 0.55, top.y);
  ctx.lineTo(top.x - width * 0.55, top.y);
  ctx.closePath();
  ctx.fillStyle = '#e8ddc8';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = PALETTE.planeAccent;
  for (let band = 0; band < 3; band += 1) {
    ctx.fillRect(top.x - width * 2, top.y + height * (0.16 + band * 0.26), width * 4, height * 0.12);
  }
  ctx.restore();
  ctx.fillStyle = '#fff2bd';
  ctx.beginPath();
  ctx.arc(top.x, top.y - 2, Math.max(2, width * 0.7), 0, Math.PI * 2);
  ctx.fill();
  const sweep = time * 0.9;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = '#ffe3a0';
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(top.x + Math.cos(sweep) * 90, top.y - 18 + Math.sin(sweep) * 10);
  ctx.lineTo(top.x + Math.cos(sweep + 0.25) * 90, top.y - 6 + Math.sin(sweep + 0.25) * 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawTrees(ctx, world, island, camera) {
  for (const tree of island.trees ?? []) {
    const point = projectWorld(camera, tree.x, surfaceAt(world, tree.x, tree.z).ground, tree.z);
    if (!point || point.z > 3200) continue;
    const size = Math.max(1.2, (9 * tree.size * FOCAL) / point.z);
    if (size < 1.5) continue;
    const tone = tree.tone > 0.5 ? PALETTE.landDark : PALETTE.landShade;
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.moveTo(point.x, point.y - size);
    ctx.lineTo(point.x - size * 0.3, point.y);
    ctx.lineTo(point.x + size * 0.3, point.y);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(point.x, point.y - size * 1.35);
    ctx.lineTo(point.x - size * 0.22, point.y - size * 0.38);
    ctx.lineTo(point.x + size * 0.22, point.y - size * 0.38);
    ctx.closePath();
    ctx.fill();
  }
}

function drawPad(ctx, world, camera, time) {
  const pad = world.dropZone;
  const y = pad.elevation + 0.5;
  const ring = [];
  for (let index = 0; index < 30; index += 1) {
    const angle = (index / 30) * Math.PI * 2;
    const point = projectWorld(camera, pad.x + Math.cos(angle) * 58, y, pad.z + Math.sin(angle) * 58);
    if (point) ring.push(point);
  }
  if (ring.length > 3) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55 + Math.sin(time * 2.4) * 0.15;
    ctx.strokeStyle = PALETTE.pad;
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 9]);
    ctx.beginPath();
    ctx.moveTo(ring[0].x, ring[0].y);
    for (let index = 1; index < ring.length; index += 1) ctx.lineTo(ring[index].x, ring[index].y);
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  const crate = projectWorld(camera, pad.x, y + 5, pad.z);
  if (crate) {
    const scale = Math.max(2, FOCAL / crate.z);
    const box = Math.max(4, 7 * scale);
    ctx.fillStyle = PALETTE.crate;
    ctx.strokeStyle = PALETTE.warn;
    ctx.lineWidth = 1.4;
    ctx.fillRect(crate.x - box / 2, crate.y - box, box, box);
    ctx.strokeRect(crate.x - box / 2, crate.y - box, box, box);
    ctx.beginPath();
    ctx.moveTo(crate.x - box / 2, crate.y - box);
    ctx.lineTo(crate.x + box / 2, crate.y);
    ctx.moveTo(crate.x + box / 2, crate.y - box);
    ctx.lineTo(crate.x - box / 2, crate.y);
    ctx.stroke();
  }
  if (world.phase === 'cargo') {
    const beamTop = projectWorld(camera, pad.x, pad.elevation + 700, pad.z);
    const beamBase = projectWorld(camera, pad.x, pad.elevation + 2, pad.z);
    if (beamTop && beamBase) {
      const beam = ctx.createLinearGradient(0, beamTop.y, 0, beamBase.y);
      beam.addColorStop(0, 'rgba(255, 180, 72, 0)');
      beam.addColorStop(1, 'rgba(255, 180, 72, 0.2)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = beam;
      ctx.fillRect(beamBase.x - 12, beamTop.y, 24, beamBase.y - beamTop.y);
      ctx.restore();
    }
  }
  void world;
}

function drawIsland(ctx, world, camera, island, phase, time) {
  const distance = Math.hypot(island.x - camera.x, island.z - camera.z);
  if (distance > 9500) return;
  const surf = projectPolygon(camera, islandPoints(island, 1.12, island.elevation + 0.1));
  if (surf.length > 2) {
    fillPolygon(ctx, surf, 'rgba(238, 242, 220, 0.28)');
    strokePolygon(ctx, surf, PALETTE.foam, 1.1);
  }
  const beach = projectPolygon(camera, islandPoints(island, 1.035, island.elevation + 0.5));
  fillPolygon(ctx, beach, PALETTE.sand);
  const grass = projectPolygon(camera, islandPoints(island, 0.99, island.elevation + 0.75));
  fillPolygon(ctx, grass, PALETTE.land);
  if (grass.length > 3) {
    const lit = projectPolygon(camera, islandPoints(island, 0.72, island.elevation + 1.2));
    fillPolygon(ctx, lit, 'rgba(130, 164, 95, 0.38)');
  }
  drawHills(ctx, island, camera, time);
  drawTrees(ctx, world, island, camera);
  drawHouses(ctx, island, camera);
  drawLighthouse(ctx, island, camera, time);
  if (island.kind === 'home') drawRunway(ctx, world, camera, island, phase, time);
  if (island.kind === 'drop') drawPad(ctx, world, camera, time);
}

function drawIslands(ctx, world, camera, phase, time) {
  const sorted = [...world.islands].sort((a, b) => {
    const da = Math.hypot(a.x - camera.x, a.z - camera.z);
    const db = Math.hypot(b.x - camera.x, b.z - camera.z);
    return db - da;
  });
  for (const island of sorted) drawIsland(ctx, world, camera, island, phase, time);
}

function ringScreenPoints(ring, radius, camera) {
  const points = [];
  for (let index = 0; index < 44; index += 1) {
    const angle = (index / 44) * Math.PI * 2;
    const point = projectWorld(
      camera,
      ring.x + Math.cos(angle) * radius,
      ring.y + Math.sin(angle) * radius,
      ring.z,
    );
    if (point) points.push(point);
  }
  return points;
}

function drawTag(ctx, x, y, title, subtitle) {
  ctx.save();
  ctx.font = '600 13px "Segoe UI", "Helvetica Neue", Arial, sans-serif';
  const width = Math.max(ctx.measureText(title).width, ctx.measureText(subtitle).width) + 22;
  ctx.fillStyle = 'rgba(9, 14, 24, 0.68)';
  ctx.strokeStyle = 'rgba(255, 193, 77, 0.45)';
  ctx.lineWidth = 1;
  const left = x - width / 2;
  const top = y - 40;
  ctx.beginPath();
  ctx.roundRect(left, top, width, 36, 6);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ring;
  ctx.font = '700 12px "Segoe UI", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText(title, x, top + 15);
  ctx.fillStyle = 'rgba(255, 240, 205, 0.75)';
  ctx.font = '600 11px ui-monospace, Menlo, monospace';
  ctx.fillText(subtitle, x, top + 29);
  ctx.restore();
}

function drawRings(ctx, world, camera, plane, time) {
  for (const ring of world.rings) {
    const isCurrent = ring.index === world.ringIndex && ring.state === 'pending';
    if (ring.state !== 'pending' && ring.flash <= 0) continue;
    const pulse = ring.state === 'pending' ? 1 + Math.sin(time * 2.1 + ring.index) * 0.035 : 1 + (1 - ring.flash) * 0.35;
    const radius = ring.radius * pulse;
    const points = ringScreenPoints(ring, radius, camera);
    if (points.length < 6) continue;
    const depth = Math.hypot(ring.x - camera.x, ring.y - camera.y, ring.z - camera.z);
    const scale = FOCAL / Math.max(20, depth);
    const baseAlpha = ring.state === 'pending' ? (isCurrent ? 1 : 0.36) : ring.flash * 0.8;
    const color = ring.state === 'cleared' ? PALETTE.good : ring.state === 'scraped' ? PALETTE.danger : PALETTE.ring;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = baseAlpha * 0.18;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(5, scale * 6);
    ctx.shadowColor = color;
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let index = 1; index < points.length; index += 1) ctx.lineTo(points[index].x, points[index].y);
    ctx.closePath();
    ctx.stroke();
    ctx.globalAlpha = baseAlpha;
    ctx.lineWidth = Math.max(2.5, scale * 1.9);
    ctx.strokeStyle = color;
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.globalAlpha = baseAlpha * 0.9;
    ctx.lineWidth = Math.max(1, scale * 0.55);
    ctx.strokeStyle = PALETTE.ringHot;
    ctx.shadowBlur = 4;
    ctx.stroke();
    ctx.restore();

    if (ring.state === 'pending' && isCurrent) {
      for (let tick = 0; tick < 8; tick += 1) {
        const angle = (tick / 8) * Math.PI * 2;
        const inner = projectWorld(camera, ring.x + Math.cos(angle) * ring.radius * 0.92, ring.y + Math.sin(angle) * ring.radius * 0.92, ring.z);
        const outer = projectWorld(camera, ring.x + Math.cos(angle) * ring.radius * 1.04, ring.y + Math.sin(angle) * ring.radius * 1.04, ring.z);
        if (!inner || !outer) continue;
        ctx.strokeStyle = PALETTE.ringHot;
        ctx.globalAlpha = 0.8;
        ctx.lineWidth = Math.max(1, scale * 0.32);
        ctx.beginPath();
        ctx.moveTo(inner.x, inner.y);
        ctx.lineTo(outer.x, outer.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      const label = projectWorld(camera, ring.x, ring.y + ring.radius * 1.3, ring.z);
      if (label) {
        const distance = Math.round(Math.hypot(ring.x - plane.x, ring.y - plane.y, ring.z - plane.z));
        drawTag(ctx, label.x, label.y, `RING ${ring.index + 1} / ${world.rings.length}`, `${distance} m AHEAD`);
      }
    }
  }
}

function drawCargoFall(ctx, world, camera) {
  const fall = world.cargoFall;
  if (!fall) return;
  const crate = projectWorld(camera, fall.x, fall.y, fall.z);
  if (!crate) return;
  const scale = Math.max(1.5, FOCAL / crate.z);
  const size = Math.max(3, 6 * scale);
  if (!fall.landed) {
    const canopyY = crate.y - size * 3.2;
    ctx.strokeStyle = 'rgba(255, 240, 210, 0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(crate.x - size * 0.4, crate.y - size);
    ctx.lineTo(crate.x - size * 1.8, canopyY + size);
    ctx.moveTo(crate.x + size * 0.4, crate.y - size);
    ctx.lineTo(crate.x + size * 1.8, canopyY + size);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 208, 142, 0.85)';
    ctx.beginPath();
    ctx.ellipse(crate.x, canopyY, size * 2.2, size * 0.8, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.crate;
  ctx.strokeStyle = PALETTE.warn;
  ctx.lineWidth = 1.2;
  ctx.fillRect(crate.x - size / 2, crate.y - size, size, size);
  ctx.strokeRect(crate.x - size / 2, crate.y - size, size, size);
}

export function drawWorld(ctx, world, plane, camera, time) {
  drawSky(ctx);
  drawStars(ctx, world, camera);
  ctx.save();
  const shakeX = Math.sin(time * 83) * camera.shake * 5 + Math.sin(time * 31) * camera.shake * 2;
  const shakeY = Math.cos(time * 71) * camera.shake * 4;
  ctx.translate(CX + shakeX, CY + shakeY);
  ctx.rotate(camera.roll);
  ctx.translate(-CX, -CY);
  drawSun(ctx, world, camera, time);
  drawClouds(ctx, world, camera, time);
  drawRidges(ctx, world, camera);
  drawSea(ctx, world, camera, time);
  drawIslands(ctx, world, camera, world.phase, time);
  drawRings(ctx, world, camera, plane, time);
  drawCargoFall(ctx, world, camera);
  ctx.restore();
  void RINGS;
}
