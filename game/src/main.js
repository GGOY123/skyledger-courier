// Skyledger Courier: one run of three sorties over the dawn archipelago.
// This module owns the canvas, loop, input dispatch and state machine;
// simulation rules live in flight.js and world.js, drawing in render-*.js/hud.js.
import { VIEW, clamp } from "./config.js";
import { createPlane, damage, evaluateLanding, stepFlight } from "./flight.js";
import { createInput, steerAxes } from "./input.js";
import { drawClouds, drawIslands, drawRidges, drawRings, drawSky, drawTargetMarker } from "./render-sky.js";
import { drawPlane } from "./render-plane.js";
import { drawEnd, drawHud, drawPaused, drawTitle } from "./hud.js";
import { applyShot, shotFromSearch } from "./shots.js";
import {
  advanceRing, classifyRingPass, createRun, currentTarget, distanceTo,
  dropCheck, surfaceHeightAt,
} from "./world.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusLine = document.getElementById("status");
const input = createInput(canvas);
const { shot, seed } = shotFromSearch(window.location.search);

function newState() {
  return { run: createRun(seed), plane: createPlane(), mode: "title", crashReason: "", paused: false };
}
let state = newState();
if (shot) applyShot(state, shot);

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener("resize", fitCanvas);
fitCanvas();
canvas.focus();

function say(run, message) {
  run.message = message;
  run.messageUntil = run.time + 2.6;
  statusLine.textContent = message;
}
function startRun() {
  const fresh = newState();
  fresh.mode = "flying";
  fresh.plane.throttle = 0.35;
  state = fresh;
  say(state.run, "THROTTLE UP — ROTATE AT 78 KT");
}
function crash(reason) {
  state.mode = "crashed";
  state.crashReason = reason;
  statusLine.textContent = reason;
}
function updateMissions(dt) {
  const { run, plane } = state;
  if (!plane.airborne) return;
  if (run.mission === 0) {
    const ring = run.world.rings[run.ringIndex];
    if (ring && distanceTo(plane, ring) < 130) {
      const offset = Math.hypot(plane.x - ring.x, plane.z - ring.z);
      const result = classifyRingPass(offset * 0.55, plane.alt - ring.alt, ring.radius);
      if (result === "scrape") { damage(plane, 8); say(run, "RIM SCRAPE — HULL -8"); }
      else if (result === "through") say(run, `RING ${run.ringIndex + 1} CLEAN +250`);
      else say(run, "RING MISSED");
      advanceRing(run, result);
      if (run.mission === 1) say(run, "CARGO DROP — SPACE OVER THE MARKED ISLAND");
    }
  } else if (run.mission === 1 && input.take("drop")) {
    const hit = dropCheck(run, plane);
    say(run, hit ? "CARGO DELIVERED +650 — HEAD HOME" : "CARGO MISSED THE PAD — HEAD HOME");
  } else if (run.mission === 2) {
    const runway = run.world.runway;
    const nearStrip = Math.abs(plane.x - runway.x) < 130 && Math.abs(plane.z - runway.z) < 760;
    if (plane.alt <= 4 && nearStrip) {
      const landing = evaluateLanding(plane.speed, plane.verticalSpeed, plane.x - runway.x);
      run.landing = landing;
      if (landing.grade === "CRASH") { crash("Hard arrival on the home strip."); return; }
      run.score += landing.points + Math.max(0, 520 - Math.floor(run.time * 2));
      plane.airborne = false; plane.speed = 0; plane.alt = 0;
      state.mode = "win";
      statusLine.textContent = `Sortie complete. Grade ${landing.grade}, score ${run.score}.`;
    }
  }
  // Terrain and sea are unforgiving below the surface line.
  const ground = surfaceHeightAt(run.world, plane.x, plane.z);
  const overHomeStrip = Math.abs(plane.x) < 130 && Math.abs(plane.z) < 760;
  if (plane.alt <= Math.max(2, ground * 0.55) && !overHomeStrip && run.time > 4) {
    if (plane.speed > 90 || ground > 60) { crash("You flew into the island."); return; }
    crash("Ditched in the dawn sea.");
    return;
  }
  if (plane.hull <= 0) crash("Hull gone — the courier breaks up.");
  if (plane.fuel <= 0 && plane.alt < 30) crash("Fuel dry short of the strip.");
  void dt;
}
function update(dt) {
  const { run, plane } = state;
  if (input.take("restart")) { startRun(); return; }
  if (state.mode === "title" || state.mode === "win" || state.mode === "crashed") {
    if (input.take("start")) startRun();
    return;
  }
  if (input.take("pause")) state.paused = !state.paused;
  if (state.paused) return;
  run.time += dt;
  const axes = steerAxes(input);
  const climb = (input.held("climb") ? 1 : 0) - (input.held("descend") ? 1 : 0);
  stepFlight(plane, {
    throttleUp: input.held("throttleUp"),
    throttleDown: input.held("throttleDown"),
    boost: input.held("boost"),
    bank: axes.bank,
    pitch: clamp(axes.pitch + climb, -1, 1),
  }, dt);
  updateMissions(dt);
}
function draw(time) {
  const { run, plane } = state;
  drawSky(ctx, plane, time);
  drawRidges(ctx, run.world, plane);
  drawIslands(ctx, run.world, plane);
  drawClouds(ctx, run.world, plane);
  if (state.mode !== "title") {
    drawRings(ctx, run.world, plane, run.mission === 0 ? run.ringIndex : -1, time);
    if (run.mission > 0 && state.mode === "flying") {
      drawTargetMarker(ctx, plane, currentTarget(run),
        run.mission === 1 ? "DROP" : "HOME");
    }
  } else {
    drawRings(ctx, run.world, plane, 0, time);
  }
  drawPlane(ctx, plane, time);
  if (state.mode === "title") drawTitle(ctx, run);
  else if (state.mode === "win") drawEnd(ctx, run, plane, false, "");
  else if (state.mode === "crashed") drawEnd(ctx, run, plane, true, state.crashReason);
  else {
    drawHud(ctx, run, plane);
    if (state.paused) drawPaused(ctx);
  }
}
let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!shot) update(dt);
  draw(now / 1000);
  input.clearEdges();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
