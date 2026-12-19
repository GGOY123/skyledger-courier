// Lit instruments and screens: ALT/SPD/HDG, compass tape, artificial horizon,
// throttle/fuel/hull gauges, mission banner, title and end screens.
// This file only reads the run; it never changes it.
import { MISSIONS, PALETTE, VIEW, clamp, formatClock, gradeFor, headingDegrees } from "./config.js";
import { CONTROLS_LINE } from "./input.js";
import { currentTarget, distanceTo, missionBanner } from "./world.js";

function panel(ctx, x, y, w, h, radius = 14) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.line; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fill(); ctx.stroke();
}
function label(ctx, text, x, y, size = 13, color = PALETTE.amberSoft, align = "left", weight = 700) {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px Arial`;
  ctx.textAlign = align; ctx.fillText(text, x, y);
}
export function drawHud(ctx, run, plane) {
  // Top instrument bar: altitude, speed, heading big enough for a thumbnail.
  const grad = ctx.createLinearGradient(0, 0, 0, 112);
  grad.addColorStop(0, "rgba(5,8,20,0.88)"); grad.addColorStop(1, "rgba(5,8,20,0)");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW.width, 112);
  const items = [
    ["ALT", String(Math.max(0, Math.round(plane.alt))), 34],
    ["SPD", String(Math.round(plane.speed)), 218],
    ["HDG", headingDegrees(plane.heading), 402],
  ];
  for (const [name, value, x] of items) {
    label(ctx, name, x, 34, 14, "rgba(255,227,163,0.75)");
    label(ctx, value, x, 78, 46, PALETTE.cream);
  }
  const mission = MISSIONS[run.mission];
  label(ctx, `MISSION ${run.mission + 1} / 3 · ${mission.title}`, 672, 38, 22, PALETTE.amberSoft, "center", 800);
  const target = currentTarget(run);
  label(ctx, `${missionBanner(run)} · ${Math.round(distanceTo(plane, target))} m AHEAD`,
    672, 66, 16, "rgba(255,243,214,0.85)", "center", 600);
  // Ring progress dots.
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = run.world.rings[i].passed ? PALETTE.green
      : run.world.rings[i].missed ? PALETTE.red : "rgba(255,255,255,0.35)";
    ctx.beginPath(); ctx.arc(590 + i * 20, 86, 4.5, 0, 7); ctx.fill();
  }
  label(ctx, "SCORE", 1246, 34, 14, "rgba(255,227,163,0.75)", "right");
  label(ctx, String(run.score), 1246, 78, 46, PALETTE.cream, "right");
  label(ctx, formatClock(run.time), 1246, 102, 15, "rgba(255,243,214,0.7)", "right", 600);
  drawCompass(ctx, plane);
  drawAttitude(ctx, plane);
  drawGauges(ctx, plane);
  label(ctx, CONTROLS_LINE, 640, 706, 13, "rgba(255,243,214,0.62)", "center", 600);
  if (run.message && run.time < run.messageUntil) {
    panel(ctx, 440, 150, 400, 46, 12);
    label(ctx, run.message, 640, 180, 20, PALETTE.amberSoft, "center", 800);
  }
  if (plane.stalled) {
    label(ctx, "STALL — NOSE DOWN, ADD THROTTLE", 640, 132, 22, PALETTE.red, "center", 800);
  } else if (plane.fuel < 18 && plane.airborne) {
    label(ctx, "LOW FUEL — HEAD HOME", 640, 132, 20, PALETTE.amber, "center", 800);
  }
}
function drawCompass(ctx, plane) {
  panel(ctx, 300, 112, 680, 34, 9);
  const deg = Number(headingDegrees(plane.heading));
  ctx.save(); ctx.beginPath(); ctx.rect(308, 114, 664, 30); ctx.clip();
  for (let d = -70; d <= 70; d += 10) {
    const value = ((deg + d) % 360 + 360) % 360;
    const x = 640 + d * 4.6;
    ctx.strokeStyle = "rgba(255,243,214,0.55)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, 132); ctx.lineTo(x, d % 30 === 0 ? 120 : 126); ctx.stroke();
    if (d % 30 === 0) {
      const name = { 0: "N", 90: "E", 180: "S", 270: "W" }[value] || String(value);
      label(ctx, name, x, 128, 13, PALETTE.cream, "center");
    }
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath(); ctx.moveTo(640, 146); ctx.lineTo(631, 158); ctx.lineTo(649, 158); ctx.fill();
}
function drawAttitude(ctx, plane) {
  panel(ctx, 22, 528, 218, 162);
  label(ctx, "ATTITUDE", 38, 554, 13, "rgba(255,227,163,0.8)");
  const cx = 92, cy = 622, r = 52;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-plane.bank);
  ctx.fillStyle = "#2d6ea8"; ctx.fillRect(-r, -r - plane.pitch * 60, r * 2, r + plane.pitch * 60);
  ctx.fillStyle = "#6d5136"; ctx.fillRect(-r, -plane.pitch * 60, r * 2, r * 2);
  ctx.strokeStyle = PALETTE.cream; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r, -plane.pitch * 60); ctx.lineTo(r, -plane.pitch * 60); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = PALETTE.line; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = PALETTE.amber; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(cx - 30, cy); ctx.lineTo(cx - 10, cy); ctx.lineTo(cx, cy + 8);
  ctx.lineTo(cx + 10, cy); ctx.lineTo(cx + 30, cy); ctx.stroke();
  label(ctx, "V/S", 160, 596, 13, "rgba(255,227,163,0.8)");
  label(ctx, String(Math.round(plane.verticalSpeed)), 160, 620, 20, PALETTE.cream);
  label(ctx, "FPM", 160, 640, 12, "rgba(255,243,214,0.65)");
  label(ctx, plane.stalled ? "STALL" : "CLEAN", 160, 664, 14,
    plane.stalled ? PALETTE.red : PALETTE.green);
  label(ctx, `HDG ${headingDegrees(plane.heading)}°`, 160, 684, 13, "rgba(255,243,214,0.75)");
}
function gauge(ctx, name, value, x, y, color) {
  label(ctx, name, x, y, 13, "rgba(255,227,163,0.85)");
  label(ctx, `${Math.round(value)}%`, x + 196, y, 14, color, "right");
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.beginPath(); ctx.roundRect(x, y + 7, 196, 11, 5); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y + 7, 196 * clamp(value / 100, 0, 1), 11, 5); ctx.fill();
}
function drawGauges(ctx, plane) {
  panel(ctx, 1004, 528, 254, 162);
  label(ctx, "ENGINE", 1022, 554, 13, "rgba(255,227,163,0.8)");
  gauge(ctx, "THROTTLE", plane.throttle * 100, 1022, 578, PALETTE.amber);
  gauge(ctx, "FUEL", plane.fuel, 1022, 614, plane.fuel < 18 ? PALETTE.red : PALETTE.teal);
  gauge(ctx, "HULL", plane.hull, 1022, 650, plane.hull < 40 ? PALETTE.red : PALETTE.green);
  label(ctx, `PROP ${Math.round(700 + plane.throttle * 1900)} RPM · ${plane.boost ? "BOOST" : "ENGINE NOMINAL"}`,
    1022, 684, 12, "rgba(255,243,214,0.7)");
}
export function drawTitle(ctx, run) {
  label(ctx, "DAWN ARCHIPELAGO · COURIER RUN 07", 64, 92, 17, PALETTE.amber, "left", 800);
  label(ctx, "SKYLEDGER", 60, 168, 86, PALETTE.cream, "left", 900);
  label(ctx, "COURIER", 60, 248, 86, PALETTE.amber, "left", 900);
  label(ctx, "A dawn mail run through the islands: six rings, one cargo drop,",
    64, 292, 20, "rgba(255,243,214,0.92)", "left", 600);
  label(ctx, "and the home strip before the fuel runs out.",
    64, 320, 20, "rgba(255,243,214,0.92)", "left", 600);
  MISSIONS.forEach((mission, i) => {
    const y = 92 + i * 118;
    panel(ctx, 902, y, 314, 102);
    ctx.fillStyle = i === 0 ? PALETTE.amber : "rgba(255,255,255,0.18)";
    ctx.beginPath(); ctx.arc(942, y + 34, 19, 0, 7); ctx.fill();
    label(ctx, String(i + 1), 942, y + 41, 20, PALETTE.ink, "center", 900);
    label(ctx, mission.title, 974, y + 42, 22, PALETTE.cream);
    label(ctx, mission.brief, 922, y + 76, 14, "rgba(255,243,214,0.78)", "left", 600);
  });
  panel(ctx, 60, 452, 540, 196);
  label(ctx, "FLIGHT CONTROLS", 84, 486, 16, PALETTE.amber);
  const rows = [
    ["W / S", "throttle", "A / D", "bank & turn"],
    ["MOUSE", "gentle bank & climb", "SHIFT", "boost (burns fuel)"],
    ["SPACE", "drop cargo", "E / Q", "climb / descend"],
    ["P · R", "pause · restart", "ENTER", "take off"],
  ];
  rows.forEach((row, i) => {
    const y = 520 + i * 32;
    label(ctx, row[0], 84, y, 16, PALETTE.cream);
    label(ctx, row[1], 170, y, 15, "rgba(255,243,214,0.75)", "left", 600);
    label(ctx, row[2], 356, y, 16, PALETTE.cream);
    label(ctx, row[3], 442, y, 15, "rgba(255,243,214,0.75)", "left", 600);
  });
  label(ctx, "PRESS ENTER OR CLICK TO FLY", 640, 682, 24, PALETTE.cream, "center", 800);
}
export function drawEnd(ctx, run, plane, crashed, reason) {
  ctx.fillStyle = "rgba(4,6,16,0.55)"; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 340, 82, 600, 556, 20);
  label(ctx, "SKYLEDGER COURIER · DAWN RUN", 640, 126, 15, PALETTE.amber, "center", 800);
  label(ctx, crashed ? "RUN LOST" : "SORTIE COMPLETE", 640, 172, 44, PALETTE.cream, "center", 900);
  label(ctx, crashed ? reason : "All three sorties flown and the courier home.",
    640, 202, 17, "rgba(255,243,214,0.85)", "center", 600);
  const grade = crashed ? "—" : gradeFor(run.score, plane.hull);
  ctx.strokeStyle = crashed ? PALETTE.red : PALETTE.green; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(478, 306, 72, 0, 7); ctx.stroke();
  label(ctx, grade, 478, 332, 76, crashed ? PALETTE.red : PALETTE.green, "center", 900);
  label(ctx, "FINAL GRADE", 478, 402, 13, "rgba(255,243,214,0.7)", "center");
  label(ctx, "SCORE", 590, 262, 14, "rgba(255,227,163,0.8)");
  label(ctx, String(run.score), 590, 316, 58, PALETTE.amber);
  const rows = [
    ["RINGS", `${run.ringsPassed} / 6`, `+${run.ringsPassed * 250}`],
    ["CARGO DROP", run.cargoHit ? "DELIVERED" : "MISSED", run.cargoHit ? "+650" : "+0"],
    ["LANDING", run.landing ? run.landing.grade : "—", run.landing ? `+${run.landing.points}` : "+0"],
    ["TIME", formatClock(run.time), ""],
  ];
  rows.forEach((row, i) => {
    const y = 438 + i * 36;
    label(ctx, row[0], 420, y, 15, "rgba(255,243,214,0.8)");
    label(ctx, row[1], 700, y, 16, PALETTE.cream, "center");
    label(ctx, row[2], 862, y, 16, PALETTE.amber, "right");
  });
  label(ctx, `HULL ${Math.round(plane.hull)}%`, 420, 596, 16, PALETTE.green);
  label(ctx, `FUEL ${Math.round(plane.fuel)}%`, 580, 596, 16, PALETTE.teal);
  label(ctx, "The ledger is balanced. The islands have their mail.", 640, 626, 15,
    "rgba(255,243,214,0.8)", "center", 600);
  label(ctx, "R — FLY THE RUN AGAIN · ENTER — NEW RUN", 640, 666, 17, PALETTE.cream, "center", 800);
}
export function drawPaused(ctx) {
  ctx.fillStyle = "rgba(4,6,16,0.45)"; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  label(ctx, "PAUSED", 640, 350, 52, PALETTE.cream, "center", 900);
  label(ctx, "P to resume · R to restart", 640, 392, 19, PALETTE.amberSoft, "center", 600);
}
