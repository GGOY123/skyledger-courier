// Headless checks for Skyledger Courier's pure helpers.
// Run with: node sim-test.mjs
import assert from "node:assert/strict";
import { createPlane, evaluateLanding, fuelBurnRate, stepFlight, targetSpeed, turnRate } from "./game/src/flight.js";
import { advanceRing, classifyRingPass, createRun, createWorld, dropCheck } from "./game/src/world.js";

let passed = 0;
function check(name, fn) { fn(); passed++; console.log(`PASS  ${name}`); }

check("speed envelope: boost > full throttle > idle", () => {
  assert.ok(targetSpeed(1, true, 100) > targetSpeed(1, false, 100));
  assert.ok(targetSpeed(1, false, 100) > targetSpeed(0, false, 100));
  assert.ok(targetSpeed(1, false, 0) < 70);
});
check("fuel burn rises with throttle and boost", () => {
  assert.ok(fuelBurnRate(1, true) > fuelBurnRate(1, false));
  assert.ok(fuelBurnRate(1, false) > fuelBurnRate(0, false));
});
check("same bank turns faster slow than fast; stall kills authority", () => {
  assert.ok(turnRate(0.6, 80, false) > turnRate(0.6, 200, false));
  assert.ok(turnRate(0.6, 80, true) < turnRate(0.6, 200, false));
});
check("full-throttle takeoff roll lifts off and climbs", () => {
  const plane = createPlane();
  plane.throttle = 1;
  for (let i = 0; i < 900; i++) stepFlight(plane, { bank: 0, pitch: 0.6 }, 1 / 60);
  assert.ok(plane.airborne && plane.alt > 40 && plane.fuel < 100);
});
check("stall warning below stall speed", () => {
  const plane = createPlane();
  plane.airborne = true; plane.alt = 400; plane.speed = 50; plane.throttle = 0;
  stepFlight(plane, { bank: 0, pitch: 0.5 }, 1 / 60);
  assert.ok(plane.stalled && plane.verticalSpeed < 0);
});
check("landing evaluation: smooth A, hard C, crash", () => {
  assert.equal(evaluateLanding(98, -200, 8).grade, "A");
  assert.equal(evaluateLanding(140, -900, 60).grade, "C");
  assert.equal(evaluateLanding(190, -300, 0).grade, "CRASH");
});
check("ring classification: through, scrape, miss", () => {
  assert.equal(classifyRingPass(10, 5, 95), "through");
  assert.equal(classifyRingPass(80, 30, 95), "scrape");
  assert.equal(classifyRingPass(200, 0, 95), "miss");
});
check("mission progression: six rings -> cargo -> landing", () => {
  const run = createRun("7");
  for (let i = 0; i < 6; i++) advanceRing(run, "through");
  assert.equal(run.mission, 1);
  assert.equal(run.ringsPassed, 6);
  const plane = createPlane();
  plane.x = run.world.dropZone.x; plane.z = run.world.dropZone.z; plane.alt = 400;
  assert.ok(dropCheck(run, plane));
  assert.equal(run.mission, 2);
  assert.ok(run.score >= 6 * 250 + 650);
});
check("seeded world generation is deterministic", () => {
  const a = createWorld("7"), b = createWorld("7");
  assert.deepEqual(a.rings, b.rings);
  assert.equal(a.islands.length, b.islands.length);
});
console.log(`\nAll ${passed} simulation checks passed.`);
