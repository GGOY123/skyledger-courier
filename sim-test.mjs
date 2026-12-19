// Node simulation test for Skyledger Courier's pure helpers: flight envelope, stall,
// fuel burn, landing evaluation, ring classification and the three-mission progression.
// Run with: node sim-test.mjs

import assert from 'node:assert/strict';
import {
  applyDamage,
  createPlane,
  evaluateLanding,
  fuelBurnRate,
  landingScore,
  sinkFpm,
  stepFlight,
  stepRollout,
  targetSpeed,
  turnRate,
} from './game/src/flight.js';
import {
  classifyRingPass,
  createWorld,
  dropCheck,
  gradeRun,
  resetWorld,
  runwayInfo,
  stepWorld,
  surfaceAt,
  timeBonusFor,
} from './game/src/world.js';
import { AIRCRAFT, RUNWAY, SCORE } from './game/src/config.js';

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS  ${name}`);
}

check('speed envelope: boost > full throttle > idle; ground target climbs with throttle', () => {
  const idle = targetSpeed(0, false, true);
  const full = targetSpeed(1, false, true);
  const boost = targetSpeed(1, true, true);
  assert.equal(idle, AIRCRAFT.idleSpeed);
  assert.ok(full > idle && boost > full);
  assert.ok(boost <= AIRCRAFT.boostSpeed);
  assert.equal(targetSpeed(1, false, false), 108);
  assert.ok(targetSpeed(1, false, false) > AIRCRAFT.takeoffSpeed);
});

check('fuel burn rises with throttle and boost; empty engine stiffens speed target', () => {
  const idle = fuelBurnRate(0, false);
  const full = fuelBurnRate(1, false);
  const boost = fuelBurnRate(1, true);
  assert.ok(idle < full && full < boost);
  assert.ok(targetSpeed(1, false, true, false) < AIRCRAFT.stallSpeed + 5);
});

check('speed-dependent turn: same bank turns faster slow than fast, stall kills authority', () => {
  const slow = turnRate(90, 0.5);
  const fast = turnRate(220, 0.5);
  assert.ok(slow > fast && fast > 0);
  assert.ok(turnRate(120, -0.5) < 0);
  assert.ok(turnRate(120, 0.5, true) < turnRate(120, 0.5, false));
  assert.equal(turnRate(120, 0, false), 0);
});

check('full-throttle takeoff roll lifts off, climbs and burns fuel', () => {
  const world = createWorld('sim-takeoff');
  const plane = createPlane();
  let tookOff = false;
  let stalledDuringRoll = false;
  for (let tick = 0; tick < 600; tick += 1) {
    const events = stepFlight(
      plane,
      { throttle: 1, bank: 0, pitch: 0, mouseX: 0, mouseY: 0, boost: false },
      (x, z) => surfaceAt(world, x, z),
      1 / 60,
    );
    if (events.some((event) => event.type === 'takeoff')) tookOff = true;
    if (plane.stalled) stalledDuringRoll = true;
  }
  assert.ok(tookOff, 'aircraft should lift off within 10 s');
  assert.ok(!stalledDuringRoll, 'full throttle must not stall');
  assert.ok(plane.onGround === false);
  assert.ok(plane.y > 12, `expected climb above 12 m, got ${plane.y.toFixed(1)}`);
  assert.ok(plane.speed > AIRCRAFT.takeoffSpeed);
  assert.ok(plane.fuel < AIRCRAFT.fuelMax - 3, 'fuel should burn during 10 s at full throttle');
  assert.ok(plane.x >= -RUNWAY.halfWidth && plane.x <= RUNWAY.halfWidth);
});

check('stall warning drops the nose below stall speed and recovers with speed', () => {
  const world = createWorld('sim-stall');
  const plane = createPlane();
  Object.assign(plane, {
    x: 5000,
    z: 5000,
    y: 300,
    onGround: false,
    speed: 52,
    throttle: 0.1,
    fuel: 80,
    prevX: 5000,
    prevY: 300,
    prevZ: 5000,
  });
  let sawStall = false;
  let minimumPitch = 0;
  let minimumY = 300;
  for (let tick = 0; tick < 120; tick += 1) {
    const events = stepFlight(
      plane,
      { throttle: 0, bank: 0, pitch: 0, mouseX: 0, mouseY: 0, boost: false },
      (x, z) => surfaceAt(world, x, z),
      1 / 60,
    );
    if (events.some((event) => event.type === 'stall')) sawStall = true;
    minimumPitch = Math.min(minimumPitch, plane.pitch);
    minimumY = Math.min(minimumY, plane.y);
  }
  assert.ok(sawStall, 'stall event should fire');
  assert.ok(minimumPitch < -0.05, `stall should push nose down, got ${minimumPitch.toFixed(2)}`);
  assert.ok(minimumY < 300, 'stalled aircraft should lose altitude');
  assert.ok(plane.speed > AIRCRAFT.stallSpeed, 'nose drop plus power should rebuild speed');
});

check('landing evaluation: smooth vs hard vs crash, and grade points', () => {
  const smooth = evaluateLanding(95, 220, 3, 5);
  assert.equal(smooth.outcome, 'landed');
  assert.equal(smooth.grade, 'A');
  assert.equal(smooth.damage, 0);
  assert.equal(landingScore(smooth.grade), SCORE.landing + SCORE.grade.A);

  const wide = evaluateLanding(100, 200, 40, 0);
  assert.equal(wide.outcome, 'hard');
  assert.ok(wide.damage >= 25 && wide.grade === 'D');
  assert.equal(landingScore('D'), SCORE.landing + SCORE.grade.D);

  const steep = evaluateLanding(100, 900, 0, 0);
  assert.equal(steep.outcome, 'hard');
  assert.ok(steep.damage > 0);

  assert.equal(evaluateLanding(170, 200, 0, 0).outcome, 'crash');
  assert.equal(evaluateLanding(100, 1600, 0, 0).outcome, 'crash');
  assert.equal(evaluateLanding(30, 200, 0, 0).outcome, 'hard');
});

check('runway surface and alignment helpers', () => {
  const world = createWorld('sim-runway');
  const strip = surfaceAt(world, 0, 0);
  assert.equal(strip.kind, 'runway');
  assert.equal(strip.onRunway, true);
  assert.equal(strip.ground, RUNWAY.elevation);
  const sea = surfaceAt(world, 6000, 6000);
  assert.equal(sea.kind, 'sea');
  assert.equal(sea.onRunway, false);
  const info = runwayInfo({ x: 3, z: 120, yaw: Math.PI });
  assert.equal(info.onRunway, true);
  assert.equal(info.centerOffset, 3);
  assert.ok(Math.abs(info.headingErrorDeg) < 0.001);
  const crabbed = runwayInfo({ x: -6, z: 120, yaw: Math.PI * 0.8 });
  assert.ok(Math.abs(crabbed.headingErrorDeg) > 20);
});

check('ring pass classification: through, rim scrape, miss', () => {
  const world = createWorld('sim-rings');
  const ring = world.rings[0];
  const through = classifyRingPass(ring, { prevX: ring.x, prevY: ring.y, prevZ: ring.z - 5, x: ring.x, y: ring.y, z: ring.z + 5 });
  assert.equal(through.result, 'through');
  const scrape = classifyRingPass(ring, { prevX: ring.x, prevY: ring.y + ring.radius + 3, prevZ: ring.z - 5, x: ring.x, y: ring.y + ring.radius + 3, z: ring.z + 5 });
  assert.equal(scrape.result, 'scrape');
  const miss = classifyRingPass(ring, { prevX: ring.x, prevY: ring.y + ring.radius + 20, prevZ: ring.z - 5, x: ring.x, y: ring.y + ring.radius + 20, z: ring.z + 5 });
  assert.equal(miss.result, 'miss');
  assert.equal(classifyRingPass(ring, { prevX: ring.x, prevY: ring.y, prevZ: ring.z + 5, x: ring.x, y: ring.y, z: ring.z + 20 }), null);
});

check('ring scrape costs hull; missed ring gives no points', () => {
  const world = createWorld('sim-scrape');
  const ring = world.rings[0];
  const plane = { hull: 100, damageFlash: 0, shake: 0, prevX: ring.x, prevY: ring.y + ring.radius + 2, prevZ: ring.z - 5, x: ring.x, y: ring.y + ring.radius + 2, z: ring.z + 5 };
  stepWorld(world, plane, { drop: false }, 1 / 60);
  assert.equal(world.rings[0].state, 'scraped');
  assert.equal(world.ringsMissed, 1);
  assert.equal(world.ringsCleared, 0);
  assert.equal(world.score, 0);
  assert.equal(plane.hull, AIRCRAFT.hullMax - 12);
  assert.ok(plane.damageFlash > 0);
  applyDamage(plane, 500);
  assert.equal(plane.hull, 0);
});

check('mission progression: six rings -> cargo drop -> landing -> grade', () => {
  const world = createWorld('sim-missions');
  resetWorld(world);
  const plane = { hull: 100, damageFlash: 0, shake: 0 };
  for (const ring of world.rings) {
    Object.assign(plane, {
      prevX: ring.x,
      prevY: ring.y,
      prevZ: ring.z - 8,
      x: ring.x,
      y: ring.y,
      z: ring.z + 8,
    });
    const events = stepWorld(world, plane, { drop: false }, 1 / 60);
    assert.ok(events.some((event) => event.type === 'ring' && event.result === 'through'));
  }
  assert.equal(world.ringsCleared, 6);
  assert.equal(world.score, 6 * SCORE.ring);
  assert.equal(world.phase, 'cargo');

  // Away from the zone: drop is refused and the mission does not advance.
  Object.assign(plane, { prevX: 900, prevY: 60, prevZ: world.dropZone.z, x: 900, y: 60, z: world.dropZone.z });
  let events = stepWorld(world, plane, { drop: true }, 1 / 60);
  assert.equal(world.cargoDropped, false);
  assert.equal(world.phase, 'cargo');
  assert.ok(events.some((event) => event.type === 'message'));
  assert.match(world.message, /Not over the drop zone/);

  // Over the island but too high: refused.
  Object.assign(plane, { prevX: world.dropZone.x, prevY: world.dropZone.elevation + 300, prevZ: world.dropZone.z, x: world.dropZone.x, y: world.dropZone.elevation + 300, z: world.dropZone.z });
  assert.equal(dropCheck(world, plane).ok, false);
  stepWorld(world, plane, { drop: true }, 1 / 60);
  assert.equal(world.cargoDropped, false);
  assert.match(world.message, /Too high/);

  // Low over the marked island: released.
  Object.assign(plane, { prevY: world.dropZone.elevation + 50, y: world.dropZone.elevation + 50 });
  assert.equal(dropCheck(world, plane).ok, true);
  events = stepWorld(world, plane, { drop: true }, 1 / 60);
  assert.ok(events.some((event) => event.type === 'cargo' && event.result === 'dropped'));
  assert.equal(world.cargoDropped, true);
  assert.equal(world.phase, 'landing');
  assert.equal(world.score, 6 * SCORE.ring + SCORE.cargo);
  assert.ok(world.cargoFall && world.cargoFall.landed === false);

  const landing = evaluateLanding(96, 240, 4, 6);
  assert.equal(landing.outcome, 'landed');
  const timePoints = timeBonusFor(world.elapsed);
  const landingPoints = landingScore(landing.grade);
  world.score += landingPoints + timePoints;
  const finalGrade = gradeRun(world.score, plane.hull);
  assert.ok(['A', 'B'].includes(finalGrade));
  assert.equal(finalGrade, 'A');
  assert.ok(world.score >= SCORE.gradeThresholds.A);
  assert.ok(timeBonusFor(0) === SCORE.timeBase);
  assert.ok(timeBonusFor(1000) === 0);
});

check('grade thresholds respect score and hull', () => {
  assert.equal(gradeRun(3200, 90), 'A');
  assert.equal(gradeRun(3200, 30), 'B');
  assert.equal(gradeRun(2400, 80), 'B');
  assert.equal(gradeRun(1800, 80), 'C');
  assert.equal(gradeRun(900, 80), 'D');
});

check('seeded world generation is deterministic', () => {
  const a = createWorld('same-seed');
  const b = createWorld('same-seed');
  const c = createWorld('other-seed');
  assert.equal(a.rings.length, 6);
  assert.deepEqual(a.rings.map((ring) => [ring.x, ring.y, ring.z]), b.rings.map((ring) => [ring.x, ring.y, ring.z]));
  assert.deepEqual(a.islands.map((island) => island.id), b.islands.map((island) => island.id));
  assert.equal(a.clouds.length, b.clouds.length);
  assert.notDeepEqual(Array.from(a.ridges[0].heights.slice(0, 8)), Array.from(c.ridges[0].heights.slice(0, 8)));
});

check('landed aircraft rolls out to a stop inside the runway', () => {
  const world = createWorld('sim-rollout');
  const plane = createPlane();
  plane.onGround = true;
  plane.speed = 60;
  plane.y = RUNWAY.elevation;
  plane.x = 0;
  plane.z = 120;
  plane.yaw = Math.PI;
  const startZ = plane.z;
  for (let tick = 0; tick < 300; tick += 1) {
    stepRollout(plane, (x, z) => surfaceAt(world, x, z), 1 / 60);
  }
  assert.equal(plane.speed, 0);
  assert.ok(plane.z < startZ, 'southbound rollout should travel down the strip');
  assert.ok(plane.z >= RUNWAY.southZ + 12);
  assert.ok(Math.abs(plane.x) <= RUNWAY.halfWidth - 2);
  assert.equal(sinkFpm(plane), 0);
});


console.log(`\nAll ${passed} simulation checks passed.`);
