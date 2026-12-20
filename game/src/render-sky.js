// Sky, sea, ridges, islands, runway, drop pad and glowing rings, projected
// into a chase camera. Canvas 2D only — every pixel drawn, no image assets.
import { PALETTE, VIEW, clamp, wrapAngle } from "./config.js";
import { bearingTo, distanceTo, relativeBearing } from "./world.js";

// Project a world point: screen x from relative bearing, y from altitude gap.
export function project(plane, target, alt = 0) {
  const dist = Math.max(distanceTo(plane, target), 1);
  const rel = relativeBearing(plane, target);
  const x = VIEW.width / 2 + Math.tan(clamp(rel, -1.2, 1.2)) * 760;
  const y = VIEW.horizon + clamp((plane.alt - alt) * 0.55, -260, 320)
    + clamp(26000 / dist, 0, 190) * 0.35;
  return { x, y, dist, rel, scale: clamp(52000 / dist, 8, 620), visible: Math.abs(rel) < 1.25 };
}
function gradient(ctx, stops, height = VIEW.height) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  return grad;
}
export function drawSky(ctx, plane, time) {
  ctx.fillStyle = gradient(ctx, [[0, PALETTE.skyTop], [0.42, PALETTE.skyMid], [0.62, PALETTE.skyLow], [1, PALETTE.seaDeep]]);
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Dawn sun, low right, with a soft halo.
  const sunX = 1060 - Math.sin(plane.heading) * 120, sunY = 205;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  halo.addColorStop(0, "rgba(255,230,170,0.95)");
  halo.addColorStop(0.25, "rgba(255,190,110,0.45)");
  halo.addColorStop(1, "rgba(255,170,90,0)");
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(sunX, sunY, 190, 0, 7); ctx.fill();
  ctx.fillStyle = "#ffe9b8"; ctx.beginPath(); ctx.arc(sunX, sunY, 42, 0, 7); ctx.fill();
  // Sea below the horizon with dawn light stripes that drift with heading.
  ctx.fillStyle = gradient(ctx, [[0, "#7a5a86"], [0.25, PALETTE.seaLight], [1, PALETTE.seaDeep]], VIEW.height);
  ctx.fillRect(0, VIEW.horizon, VIEW.width, VIEW.height - VIEW.horizon);
  ctx.strokeStyle = "rgba(255,205,140,0.35)"; ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const y = VIEW.horizon + 14 + i * i * 0.62;
    const drift = ((i * 173 + time * 22 - plane.heading * 300) % 420) - 210;
    ctx.beginPath();
    ctx.moveTo(sunX - 150 + drift * 0.3, y);
    ctx.lineTo(sunX + 150 + drift * 0.3, y);
    ctx.stroke();
  }
}
function drawRidge(ctx, points, baseY, amp, color, heading) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, baseY);
  const shift = ((heading * 220) % 90 + 90) % 90;
  points.forEach((value, i) => {
    ctx.lineTo((i / (points.length - 1)) * (VIEW.width + 180) - 90 - shift, baseY - value * amp);
  });
  ctx.lineTo(VIEW.width, baseY); ctx.closePath(); ctx.fill();
}
export function drawRidges(ctx, world, plane) {
  drawRidge(ctx, world.ridgeFar, VIEW.horizon + 6, 168, "rgba(48,40,88,0.88)", plane.heading);
  drawRidge(ctx, world.ridgeNear, VIEW.horizon + 26, 128, "rgba(24,58,52,0.94)", plane.heading * 1.6);
}
function drawIsland(ctx, plane, island) {
  const p = project(plane, island, 0);
  if (!p.visible || p.dist > 9000) return;
  const w = clamp((island.radius * 1500) / p.dist, 36, 1180);
  const h = clamp((island.peak * 980) / p.dist, 10, 320);
  ctx.fillStyle = PALETTE.sand;
  ctx.beginPath(); ctx.ellipse(p.x, p.y + h * 0.32, w * 0.56, h * 0.2, 0, 0, 7); ctx.fill();
  ctx.fillStyle = island.home ? PALETTE.island : PALETTE.islandDark;
  ctx.beginPath();
  ctx.moveTo(p.x - w / 2, p.y + h * 0.3);
  ctx.quadraticCurveTo(p.x - w * 0.18, p.y - h, p.x + w * 0.08, p.y - h * 0.72);
  ctx.quadraticCurveTo(p.x + w * 0.34, p.y - h * 0.3, p.x + w / 2, p.y + h * 0.3);
  ctx.closePath(); ctx.fill();
  // Trees and houses read as a lived-in island at thumbnail size.
  ctx.fillStyle = "#173d28";
  for (let i = 0; i < island.trees; i++) {
    const tx = p.x + Math.sin(island.seed * 40 + i * 2.7) * w * 0.34;
    const ty = p.y + h * 0.16 - Math.abs(Math.cos(i * 1.9)) * h * 0.34;
    const s = clamp(w * 0.028, 2, 17);
    ctx.beginPath(); ctx.moveTo(tx, ty - s * 1.8); ctx.lineTo(tx - s * 0.6, ty); ctx.lineTo(tx + s * 0.6, ty); ctx.fill();
  }
  if (island.home) drawRunway(ctx, plane, p, w);
  if (island.drop) drawDropPad(ctx, p, w);
}
function drawRunway(ctx, plane, p, islandWidth) {
  const w = clamp(islandWidth * 0.2, 16, 190), len = clamp(islandWidth * 0.62, 40, 430);
  const cx = p.x, top = p.y - len * 0.42, bottom = p.y + len * 0.4;
  ctx.fillStyle = "#232733";
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.32, top); ctx.lineTo(cx + w * 0.32, top);
  ctx.lineTo(cx + w, bottom); ctx.lineTo(cx - w, bottom); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = PALETTE.cream; ctx.lineWidth = Math.max(1.5, w * 0.045);
  ctx.setLineDash([len * 0.09, len * 0.07]);
  ctx.beginPath(); ctx.moveTo(cx, top + 6); ctx.lineTo(cx, bottom - 8); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = PALETTE.amber;
  for (let i = 0; i < 7; i++) {
    const t = i / 6, y = top + (bottom - top) * t, spread = w * (0.36 + t * 0.62);
    ctx.beginPath(); ctx.arc(cx - spread, y, 2.6, 0, 7); ctx.arc(cx + spread, y, 2.6, 0, 7); ctx.fill();
  }
  // Lighthouse beside the strip.
  const lx = cx + w * 1.7, ly = p.y + 8;
  ctx.fillStyle = "#f4ead2"; ctx.fillRect(lx - 5, ly - 54, 10, 54);
  ctx.fillStyle = "#c94f42"; ctx.fillRect(lx - 5, ly - 42, 10, 9); ctx.fillRect(lx - 5, ly - 24, 10, 9);
  ctx.fillStyle = PALETTE.amberSoft; ctx.beginPath(); ctx.arc(lx, ly - 60, 7, 0, 7); ctx.fill();
}
function drawDropPad(ctx, p, islandWidth) {
  const r = clamp(islandWidth * 0.17, 12, 130);
  ctx.strokeStyle = PALETTE.teal; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 8, r, r * 0.34, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = PALETTE.teal;
  ctx.font = `700 ${clamp(r * 0.5, 11, 42)}px Arial`; ctx.textAlign = "center";
  ctx.fillText("DROP", p.x, p.y + 14);
}
export function drawIslands(ctx, world, plane) {
  const sorted = [...world.islands].sort((a, b) => distanceTo(plane, b) - distanceTo(plane, a));
  for (const island of sorted) drawIsland(ctx, plane, island);
}
export function drawClouds(ctx, world, plane) {
  for (const cloud of world.clouds) {
    const p = project(plane, cloud, cloud.alt);
    if (!p.visible || p.dist > 8500) continue;
    const s = clamp((cloud.scale * 15000) / p.dist, 18, 300);
    ctx.fillStyle = "rgba(255,226,196,0.5)";
    for (const [dx, dy, r] of [[-0.8, 0.12, 0.55], [0, -0.16, 0.8], [0.85, 0.1, 0.6], [0.3, 0.22, 0.7]]) {
      ctx.beginPath(); ctx.ellipse(p.x + dx * s, p.y + dy * s, r * s, r * s * 0.42, 0, 0, 7); ctx.fill();
    }
  }
}
export function drawRings(ctx, world, plane, activeIndex, time) {
  world.rings.forEach((ring, i) => {
    if (ring.passed || ring.missed) return;
    const p = project(plane, ring, ring.alt);
    if (!p.visible) return;
    const r = clamp((ring.radius * 1050) / p.dist, 9, 235);
    const active = i === activeIndex;
    ctx.save();
    ctx.shadowColor = PALETTE.amber; ctx.shadowBlur = active ? 26 : 10;
    ctx.strokeStyle = active ? PALETTE.amberSoft : "rgba(255,200,87,0.72)";
    ctx.lineWidth = active ? clamp(r * 0.075, 3, 15) : clamp(r * 0.05, 2, 8);
    ctx.beginPath(); ctx.arc(p.x, p.y, r * (1 + Math.sin(time * 3 + i) * 0.015), 0, 7); ctx.stroke();
    ctx.restore();
    if (active && p.y - r > 170) {
      ctx.fillStyle = PALETTE.cream; ctx.font = "700 17px Arial"; ctx.textAlign = "center";
      ctx.fillText(`${Math.round(p.dist)} m`, p.x, p.y - r - 14);
    }
  });
}
export function drawTargetMarker(ctx, plane, target, label) {
  const p = project(plane, target, target.alt || 0);
  const x = clamp(p.x, 70, VIEW.width - 70), y = clamp(p.y, 130, VIEW.height - 150);
  ctx.strokeStyle = PALETTE.teal; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x, y - 16); ctx.lineTo(x + 12, y); ctx.lineTo(x, y + 16); ctx.lineTo(x - 12, y);
  ctx.closePath(); ctx.stroke();
  ctx.fillStyle = PALETTE.cream; ctx.font = "700 15px Arial"; ctx.textAlign = "center";
  ctx.fillText(label, x, y - 26);
  return p;
}
export { bearingTo, wrapAngle };
