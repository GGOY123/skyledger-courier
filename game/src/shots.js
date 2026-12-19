// Deterministic ?shot= scenes: real reachable moments of a run, placed so
// screenshots show the game itself — cover, title, landing approach, win.
import { bearingTo, distanceTo } from "./world.js";

function placeBefore(plane, target, distance, alt, speed) {
  const bearing = bearingTo(plane, target);
  plane.x = target.x - Math.sin(bearing) * distance;
  plane.z = target.z - Math.cos(bearing) * distance;
  plane.heading = bearingTo(plane, target);
  plane.alt = alt; plane.speed = speed; plane.airborne = true;
  plane.throttle = 0.72; plane.bank = 0.12; plane.pitch = 0.04;
  plane.verticalSpeed = 0;
}
export function applyShot(state, name) {
  const { run, plane } = state;
  if (name === "cover") {
    run.mission = 0; run.ringIndex = 1; run.ringsPassed = 1;
    run.world.rings[0].passed = true; run.score = 250; run.time = 46;
    plane.fuel = 82; plane.hull = 92;
    placeBefore(plane, run.world.rings[1], 430, run.world.rings[1].alt - 40, 148);
    state.mode = "flying";
  } else if (name === "title") {
    plane.x = 0; plane.z = -420; plane.alt = 120; plane.speed = 96;
    plane.heading = 0; plane.throttle = 0.55; plane.airborne = true;
    state.mode = "title";
  } else if (name === "landing") {
    run.mission = 2; run.ringIndex = 6; run.ringsPassed = 6;
    run.world.rings.forEach((ring) => { ring.passed = true; });
    run.cargoDropped = true; run.cargoHit = true; run.score = 2150; run.time = 132;
    plane.fuel = 38; plane.hull = 88;
    plane.x = 8; plane.z = 420; plane.heading = Math.PI;
    plane.alt = 151; plane.speed = 98; plane.throttle = 0.3;
    plane.bank = 0; plane.pitch = -0.03; plane.airborne = true; plane.verticalSpeed = 0;
    state.mode = "flying";
  } else if (name === "win") {
    run.mission = 2; run.ringIndex = 6; run.ringsPassed = 6;
    run.world.rings.forEach((ring) => { ring.passed = true; });
    run.cargoDropped = true; run.cargoHit = true;
    run.landing = { grade: "A", points: 1200 };
    run.score = 3809; run.time = 146;
    plane.x = 0; plane.z = -80; plane.alt = 0; plane.speed = 0;
    plane.heading = Math.PI; plane.throttle = 0; plane.fuel = 31; plane.hull = 88;
    plane.airborne = false;
    state.mode = "win";
  }
  return state;
}
export function shotNames() { return ["cover", "title", "landing", "win"]; }
export { distanceTo };
// A shot frame is frozen: main.js skips simulation while one is active,
// so the captured render is exactly the placed moment.
export function isShotMode(search) {
  const params = new URLSearchParams(search);
  return shotNames().includes(params.get("shot"));
}
export function shotFromSearch(search) {
  const params = new URLSearchParams(search);
  return { shot: params.get("shot"), seed: params.get("seed") || "7" };
}
