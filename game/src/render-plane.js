// The courier aircraft: detailed rear chase view — fuselage, dihedral wings
// with navigation lights, tail, propeller blur, fixed gear, damage smoke.
import { PALETTE, VIEW, clamp } from "./config.js";

export function drawPlane(ctx, plane, time) {
  const cx = VIEW.width / 2 - plane.bank * 46;
  const cy = 492 + Math.sin(time * 2.1) * 4 - plane.pitch * 60;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.72);
  const s = 1.06;
  ctx.scale(s, s);
  if (plane.hull < 55) drawSmoke(ctx, time);
  drawWing(ctx, -1); drawWing(ctx, 1);
  drawTail(ctx);
  drawFuselage(ctx, plane);
  drawPropeller(ctx, plane, time);
  drawGear(ctx);
  ctx.restore();
  if (plane.boost) drawBoostTrails(ctx, cx, cy, plane.bank);
}
function drawWing(ctx, side) {
  const grad = ctx.createLinearGradient(0, -8, side * 205, 34);
  grad.addColorStop(0, "#f7f1df"); grad.addColorStop(1, "#b9c4cf");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(side * 18, -6);
  ctx.lineTo(side * 198, 22); ctx.lineTo(side * 210, 38);
  ctx.lineTo(side * 24, 34); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(40,50,70,0.35)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#d8574a";
  ctx.fillRect(side > 0 ? 158 : -196, 24, 38, 6);
  // Navigation light: red left, green right, both lit.
  ctx.save();
  ctx.shadowBlur = 18; ctx.shadowColor = side < 0 ? "#ff5040" : "#4dff88";
  ctx.fillStyle = side < 0 ? "#ff6a5a" : "#6dff9d";
  ctx.beginPath(); ctx.arc(side * 206, 31, 6, 0, 7); ctx.fill();
  ctx.restore();
}
function drawTail(ctx) {
  ctx.fillStyle = "#e8e0ca";
  ctx.beginPath();
  ctx.moveTo(-58, 104); ctx.lineTo(58, 104); ctx.lineTo(44, 122); ctx.lineTo(-44, 122);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#d8574a";
  ctx.beginPath();
  ctx.moveTo(-7, 62); ctx.lineTo(7, 62); ctx.lineTo(11, 118); ctx.lineTo(-11, 118);
  ctx.closePath(); ctx.fill();
}
function drawFuselage(ctx, plane) {
  const grad = ctx.createLinearGradient(-34, 0, 34, 0);
  grad.addColorStop(0, "#aeb9c4"); grad.addColorStop(0.42, "#fff8e8");
  grad.addColorStop(0.72, "#e6dcc4"); grad.addColorStop(1, "#93a2b0");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -138);
  ctx.bezierCurveTo(30, -112, 36, -52, 30, 28);
  ctx.bezierCurveTo(26, 82, 14, 122, 0, 132);
  ctx.bezierCurveTo(-14, 122, -26, 82, -30, 28);
  ctx.bezierCurveTo(-36, -52, -30, -112, 0, -138);
  ctx.fill();
  ctx.strokeStyle = "rgba(40,50,70,0.3)"; ctx.lineWidth = 2; ctx.stroke();
  // Canopy glass with a dawn reflection.
  const glass = ctx.createRadialGradient(-7, -82, 4, 0, -70, 42);
  glass.addColorStop(0, "#bdeaff"); glass.addColorStop(0.55, "#4d93c4"); glass.addColorStop(1, "#1d4d73");
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -70, 21, 34, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "#26354a"; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath(); ctx.ellipse(-7, -84, 6, 13, -0.4, 0, 7); ctx.fill();
  // Courier stripes down the spine.
  ctx.strokeStyle = "#d8574a"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-19, -18); ctx.quadraticCurveTo(-22, 58, -10, 112); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(19, -18); ctx.quadraticCurveTo(22, 58, 10, 112); ctx.stroke();
  ctx.fillStyle = PALETTE.ink; ctx.font = "800 13px Arial"; ctx.textAlign = "center";
  ctx.fillText("07", 0, 44);
  if (plane.stalled) {
    ctx.fillStyle = PALETTE.red; ctx.font = "800 16px Arial";
    ctx.fillText("STALL", 0, -152);
  }
}
function drawPropeller(ctx, plane, time) {
  const spin = plane.throttle > 0.04 || plane.speed > 20;
  ctx.save(); ctx.translate(0, -140);
  if (spin) {
    ctx.fillStyle = "rgba(230,238,245,0.28)";
    ctx.beginPath(); ctx.ellipse(0, 0, 62, 13, Math.sin(time * 31) * 0.22, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, 62, 13, Math.sin(time * 31) * 0.22, 0, 7); ctx.stroke();
  }
  ctx.fillStyle = "#39465c";
  ctx.beginPath(); ctx.arc(0, 0, 10, 0, 7); ctx.fill();
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, 7); ctx.fill();
  ctx.restore();
}
function drawGear(ctx) {
  ctx.strokeStyle = "#39465c"; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-24, 48); ctx.lineTo(-48, 92); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(24, 48); ctx.lineTo(48, 92); ctx.stroke();
  ctx.fillStyle = "#161c28";
  ctx.beginPath(); ctx.arc(-52, 100, 15, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(52, 100, 15, 0, 7); ctx.fill();
  ctx.fillStyle = "#8b98a6";
  ctx.beginPath(); ctx.arc(-52, 100, 6, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(52, 100, 6, 0, 7); ctx.fill();
}
function drawSmoke(ctx, time) {
  for (let i = 0; i < 7; i++) {
    const t = (time * 0.7 + i / 7) % 1;
    ctx.fillStyle = `rgba(70,72,84,${0.34 * (1 - t)})`;
    ctx.beginPath();
    ctx.arc(Math.sin(i * 3.1 + time) * 16, 96 + t * 120, 9 + t * 26, 0, 7);
    ctx.fill();
  }
}
function drawBoostTrails(ctx, cx, cy, bank) {
  ctx.strokeStyle = "rgba(127,231,220,0.55)"; ctx.lineWidth = 4; ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * 205 - bank * 30, cy + 34);
    ctx.quadraticCurveTo(cx + side * 250, cy + 105, cx + side * 215, cy + 185);
    ctx.stroke();
  }
}
export function planeScreenY(plane) { return clamp(492 - plane.pitch * 60, 380, 580); }
