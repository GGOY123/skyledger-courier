// The archipelago and mission state: islands, six rings, drop zone, home runway.
// Renderer only reads this; main.js advances missions through the helpers below.
import { MISSIONS, SCORE, clamp, wrapAngle } from "./config.js";
import { makeRandom, range, ridgePoints } from "./random.js";

export function createWorld(seed) {
  const random = makeRandom(seed);
  const islands = [];
  for (let i = 0; i < 14; i++) {
    islands.push({
      x: range(random, -5200, 5200), z: range(random, -1200, 9000),
      radius: range(random, 420, 1150), peak: range(random, 90, 320),
      trees: Math.floor(range(random, 5, 16)), seed: random(),
    });
  }
  islands.push({ x: 0, z: 0, radius: 1500, peak: 150, trees: 18, seed: 0.4, home: true });
  islands.push({ x: 1500, z: 6400, radius: 950, peak: 210, trees: 12, seed: 0.8, drop: true });
  const rings = [];
  let x = 0, z = 700;
  for (let i = 0; i < 6; i++) {
    x += range(random, -650, 850); z += range(random, 850, 1250);
    rings.push({ x, z, alt: range(random, 260, 520), radius: 95, passed: false, missed: false });
  }
  // Foreground islands flanking the ring route, so terrain reads at a glance.
  for (const ring of rings) {
    islands.push({ x: ring.x - 780, z: ring.z + 260, radius: 720, peak: 260, trees: 14, seed: ring.x * 0.001 });
    islands.push({ x: ring.x + 860, z: ring.z - 180, radius: 620, peak: 220, trees: 11, seed: ring.z * 0.001 });
  }
  return {
    seed, islands, rings,
    runway: { x: 0, z: 0, heading: Math.PI, length: 1500, width: 90 },
    dropZone: { x: 1500, z: 6400, radius: 260 },
    clouds: Array.from({ length: 26 }, () => ({
      x: range(random, -6000, 6000), z: range(random, -500, 9500),
      alt: range(random, 650, 1100), scale: range(random, 0.7, 1.9),
    })),
    ridgeFar: ridgePoints(random, 42, 0.25, 1),
    ridgeNear: ridgePoints(random, 36, 0.15, 0.8),
  };
}
export function createRun(seed) {
  return {
    world: createWorld(seed), mission: 0, ringIndex: 0, ringsPassed: 0,
    cargoDropped: false, cargoHit: false, score: 0, time: 0,
    message: "", messageUntil: 0, landing: null,
  };
}
export function currentTarget(run) {
  if (run.mission === 0) return run.world.rings[run.ringIndex] || run.world.dropZone;
  if (run.mission === 1) return run.world.dropZone;
  return run.world.runway;
}
export function distanceTo(plane, target) {
  return Math.hypot(target.x - plane.x, target.z - plane.z);
}
export function bearingTo(plane, target) {
  return Math.atan2(target.x - plane.x, target.z - plane.z);
}
export function relativeBearing(plane, target) {
  return wrapAngle(bearingTo(plane, target) - plane.heading);
}
// Ring pass: through the middle scores, a rim scrape costs hull, a miss moves on.
export function classifyRingPass(offset, altGap, radius) {
  const miss = Math.hypot(offset, altGap);
  if (miss <= radius * 0.72) return "through";
  if (miss <= radius * 1.05) return "scrape";
  return "miss";
}
export function advanceRing(run, result) {
  const ring = run.world.rings[run.ringIndex];
  if (!ring) return run;
  if (result === "through") { ring.passed = true; run.ringsPassed++; run.score += SCORE.ring; }
  if (result === "scrape") { ring.passed = true; run.ringsPassed++; run.score += SCORE.ring - 90; }
  if (result === "miss") ring.missed = true;
  run.ringIndex++;
  if (run.ringIndex >= run.world.rings.length) run.mission = 1;
  return run;
}
export function dropCheck(run, plane) {
  const dist = distanceTo(plane, run.world.dropZone);
  const hit = dist <= run.world.dropZone.radius && plane.alt <= 900;
  run.cargoDropped = true; run.cargoHit = hit;
  if (hit) run.score += SCORE.cargo;
  run.mission = 2;
  return hit;
}
export function missionBanner(run) {
  const mission = MISSIONS[run.mission];
  if (run.mission === 0) return `RING ${Math.min(run.ringIndex + 1, 6)} OF 6`;
  if (run.mission === 1) return "DROP ZONE MARKED";
  return "RUNWAY AHEAD · UNDER 125 KT";
}
export function surfaceHeightAt(world, x, z) {
  let height = 0;
  for (const island of world.islands) {
    const dist = Math.hypot(x - island.x, z - island.z);
    if (dist < island.radius) {
      height = Math.max(height, island.peak * (1 - dist / island.radius));
    }
  }
  return clamp(height, 0, 340);
}
