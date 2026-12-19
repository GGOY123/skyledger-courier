// Deterministic ?shot= scenes. Each one resets the same seeded world and places the courier
// in a real reachable moment of a run, so the frame is what the game itself renders:
//   cover   — mid Ring Run, next amber ring ahead, all instruments lit
//   title   — attract flyover behind the title card
//   landing — final approach to the home strip with the landing readout
//   win     — rollout at home behind the completion ledger
// A fixed time and frozen simulation keep the same seed byte-stable.

import { AIRCRAFT, RUNWAY, SCORE } from './config.js';
import { createPlane } from './flight.js';
import { snapCamera } from './render-sky.js';
import { enterPhase, gradeRun, resetWorld, timeBonusFor } from './world.js';

function placePlane(game, overrides) {
  const plane = createPlane();
  Object.assign(plane, overrides);
  plane.prevX = plane.x;
  plane.prevY = plane.y;
  plane.prevZ = plane.z;
  plane.prop = overrides.prop ?? 1.4;
  plane.onGround = overrides.onGround ?? false;
  plane.engineOn = true;
  plane.boost = false;
  plane.stalled = false;
  rampMarks(plane);
  game.plane = plane;
  snapCamera(game.camera, plane);
  game.camera.shake = 0;
  game.shot = true;
  game.paused = false;
  game.landing = null;
  game.landingPoints = 0;
  game.ringPoints = 0;
  game.cargoPoints = 0;
  game.timePoints = 0;
  game.summary = null;
  game.crashCause = '';
  game.crashTimer = 0;
  game.landedTimer = 0;
}

function rampMarks(plane) {
  if (plane.onGround && plane.speed < 30) plane.gearDown = true;
}

function clearAllRings(world) {
  for (const ring of world.rings) {
    ring.state = 'cleared';
    ring.flash = 0;
  }
  world.ringIndex = world.rings.length;
  world.ringsCleared = world.rings.length;
}

export function stageShot(game, name) {
  const shot = ['cover', 'title', 'landing', 'win', 'crash'].includes(name) ? name : 'cover';
  resetWorld(game.world);
  const world = game.world;

  if (shot === 'cover') {
    placePlane(game, {
      x: 26,
      y: 96,
      z: 760,
      yaw: 0.03,
      pitch: 0.025,
      roll: 0.17,
      speed: 148,
      throttle: 0.72,
      fuel: 82,
      hull: 92,
    });
    world.ringIndex = 1;
    world.rings[0].state = 'cleared';
    world.ringsCleared = 1;
    world.score = SCORE.ring;
    world.elapsed = 46.8;
    game.state = 'flying';
    game.time = 46.8;
    game.toast = null;
    return { name: shot, state: 'flying' };
  }

  if (shot === 'title') {
    placePlane(game, {
      x: -10,
      y: 84,
      z: 170,
      yaw: 0.01,
      pitch: 0.02,
      roll: 0.045,
      speed: 150,
      throttle: 0.68,
      fuel: 86,
      hull: 100,
    });
    world.rings[0].flash = 0;
    game.state = 'title';
    game.time = 8.4;
    return { name: shot, state: 'title' };
  }

  if (shot === 'landing') {
    clearAllRings(world);
    world.cargoDropped = true;
    world.cargoFall = { x: 60, y: 10, z: 3380, t: 1, landed: true };
    enterPhase(world, 'landing', true);
    world.score = 2150;
    world.elapsed = 132.4;
    placePlane(game, {
      x: -8,
      y: 46,
      z: 980,
      yaw: Math.PI,
      pitch: -0.045,
      roll: -0.03,
      speed: 98,
      throttle: 0.3,
      fuel: 38,
      hull: 88,
    });
    game.ringPoints = 1500;
    game.cargoPoints = 650;
    game.state = 'flying';
    game.time = 132.4;
    return { name: shot, state: 'flying' };
  }

  if (shot === 'win') {
    clearAllRings(world);
    world.cargoDropped = true;
    world.cargoFall = { x: 60, y: 10, z: 3380, t: 1, landed: true };
    enterPhase(world, 'done', true);
    const elapsed = 146.9;
    const landing = { outcome: 'landed', grade: 'A', speed: 97, sink: 220, center: 3.2, heading: 6 };
    const ringPoints = world.rings.length * SCORE.ring;
    const cargoPoints = SCORE.cargo;
    const landingPoints = SCORE.landing + SCORE.grade[landing.grade];
    const timePoints = timeBonusFor(elapsed);
    world.score = ringPoints + cargoPoints + landingPoints + timePoints;
    world.elapsed = elapsed;
    placePlane(game, {
      x: 0,
      y: RUNWAY.elevation,
      z: 210,
      yaw: Math.PI,
      pitch: 0,
      roll: 0,
      speed: 14,
      throttle: 0,
      fuel: 31,
      hull: 88,
      onGround: true,
    });
    game.landing = landing;
    game.ringPoints = ringPoints;
    game.cargoPoints = cargoPoints;
    game.landingPoints = landingPoints;
    game.timePoints = timePoints;
    game.summary = {
      grade: gradeRun(world.score, game.plane.hull),
      score: world.score,
      elapsed,
      hull: game.plane.hull,
      fuel: game.plane.fuel,
      ringsCleared: world.ringsCleared,
      ringsMissed: world.ringsMissed,
    };
    game.state = 'win';
    game.time = 151.2;
    return { name: shot, state: 'win' };
  }

  clearAllRings(world);
  world.ringIndex = 2;
  world.ringsCleared = 2;
  for (const ring of world.rings.slice(2)) ring.state = 'pending';
  world.score = 1250;
  world.elapsed = 88.6;
  placePlane(game, {
    x: 140,
    y: 1.6,
    z: 1480,
    yaw: 0.34,
    pitch: -0.08,
    roll: 0.35,
    speed: 92,
    throttle: 0.5,
    fuel: 61,
    hull: 0,
  });
  game.crashCause = 'Ditched in the sea after a ring-rim strike';
  game.state = 'crashed';
  game.time = 88.6;
  void AIRCRAFT;
  return { name: shot, state: 'crashed' };
}
