// The archipelago and the run's mission state. Islands, rings, runway, drop zone and the
// three sorties live here; the renderer only reads them. Pure helpers (classifyRingPass,
// dropCheck, surfaceAt, gradeRun) are exported for the simulation test.

import { DROP_ZONE, MISSIONS, PALETTE, RINGS, RUNWAY, SCORE } from './config.js';
import { createRandom, ridgeLine } from './random.js';
import { applyDamage } from './flight.js';

const RING_PATH = [
  { x: 0, y: 88 },
  { x: 58, y: 106 },
  { x: -34, y: 94 },
  { x: 72, y: 120 },
  { x: -22, y: 100 },
  { x: 44, y: 112 },
];

export const PHASES = ['rings', 'cargo', 'landing', 'done'];

function islandHeight(island, dx, dz) {
  let height = 0;
  for (const hill of island.hills ?? []) {
    const distance = Math.hypot(dx - hill.dx, dz - hill.dz);
    if (distance < hill.radius) height = Math.max(height, hill.height * (1 - distance / hill.radius));
  }
  if (island.kind === 'home' && Math.abs(dx) < 95 && Math.abs(dz) < 700) height = 0;
  return height;
}

function makeShape(random, points = 16) {
  return Array.from({ length: points }, () => random.range(0.82, 1.14));
}

function makeTrees(random, island, count, avoidPad = false) {
  const trees = [];
  for (let index = 0; index < count; index += 1) {
    const angle = random.range(0, Math.PI * 2);
    const distance = Math.sqrt(random.next()) * island.radius * 0.78;
    const x = island.x + Math.cos(angle) * distance;
    const z = island.z + Math.sin(angle) * distance;
    const dx = x - island.x;
    const dz = z - island.z;
    if (island.kind === 'home' && Math.abs(dx) < 80 && Math.abs(dz) < 650) continue;
    if (avoidPad && Math.hypot(x - DROP_ZONE.x, z - DROP_ZONE.z) < 150) continue;
    trees.push({ x, z, size: random.range(0.7, 1.5), tone: random.next() });
  }
  return trees;
}

function buildIslands(random) {
  const home = {
    id: 'home',
    kind: 'home',
    x: 0,
    z: -40,
    radius: 900,
    elevation: 4,
    shape: makeShape(random),
    hills: [
      { dx: -350, dz: -80, radius: 240, height: 54 },
      { dx: 380, dz: 150, radius: 190, height: 36 },
    ],
    houses: [
      { x: 150, z: 468, w: 18, h: 12, d: 26 },
      { x: 196, z: 438, w: 15, h: 10, d: 22 },
      { x: 168, z: 396, w: 22, h: 14, d: 30 },
      { x: 224, z: 486, w: 13, h: 9, d: 18 },
      { x: -178, z: -520, w: 20, h: 12, d: 28 },
      { x: -142, z: -566, w: 15, h: 10, d: 22 },
    ],
    lighthouse: { x: 642, z: 246, height: 42 },
    pad: null,
  };
  home.trees = makeTrees(random, home, 34);

  const drop = {
    id: 'drop',
    kind: 'drop',
    x: DROP_ZONE.x,
    z: DROP_ZONE.z,
    radius: 320,
    elevation: 7,
    shape: makeShape(random),
    hills: [
      { dx: -150, dz: 120, radius: 150, height: 30 },
      { dx: 190, dz: -110, radius: 130, height: 22 },
    ],
    houses: [{ x: DROP_ZONE.x - 130, z: DROP_ZONE.z - 60, w: 16, h: 11, d: 22 }],
    lighthouse: null,
    pad: { x: DROP_ZONE.x, z: DROP_ZONE.z, radius: 58, elevation: 7 },
  };
  drop.trees = makeTrees(random, drop, 16, true);

  const decor = [
    { id: 'west-shelf', x: -1350, z: 900, radius: 470, elevation: 3, hills: [{ dx: 110, dz: -50, radius: 300, height: 150 }] },
    { id: 'east-shelf', x: 1160, z: 1440, radius: 420, elevation: 2.5, hills: [{ dx: -90, dz: 40, radius: 250, height: 82 }] },
    { id: 'north-gate', x: -960, z: 2180, radius: 360, elevation: 4, hills: [{ dx: 0, dz: 0, radius: 230, height: 104 }] },
    { id: 'east-run', x: 900, z: 2520, radius: 310, elevation: 3, hills: [{ dx: 60, dz: 20, radius: 190, height: 48 }] },
    { id: 'drop-approach', x: -650, z: 3020, radius: 280, elevation: 2.5, hills: [{ dx: 0, dz: 0, radius: 180, height: 44 }] },
    { id: 'far-peak', x: 1980, z: 3980, radius: 620, elevation: 3, hills: [{ dx: -80, dz: 40, radius: 420, height: 290 }] },
    { id: 'west-far', x: -2050, z: 3760, radius: 540, elevation: 2.5, hills: [{ dx: 80, dz: -80, radius: 360, height: 190 }] },
    { id: 'south-home', x: -780, z: -1480, radius: 520, elevation: 3, hills: [{ dx: 0, dz: 0, radius: 300, height: 120 }] },
    { id: 'south-east', x: 1250, z: -1250, radius: 340, elevation: 2.5, hills: [{ dx: 0, dz: 0, radius: 200, height: 60 }] },
  ].map((island) => ({ ...island, kind: 'island', shape: makeShape(random), houses: [], lighthouse: null, pad: null }));

  for (const island of decor) island.trees = makeTrees(random, island, 10);

  return [home, drop, ...decor];
}

function buildRings() {
  return RING_PATH.map((point, index) => ({
    index,
    x: point.x,
    y: point.y,
    z: RINGS.firstZ + index * RINGS.spacing,
    radius: RINGS.radius,
    state: 'pending',
    flash: 0,
  }));
}

export function createWorld(seed) {
  const random = createRandom(seed);
  const clouds = Array.from({ length: 18 }, (_, index) => ({
    az: index < 11 ? random.range(-1.35, 1.35) : random.range(-Math.PI, Math.PI),
    elev: random.range(0.055, 0.34),
    size: random.range(70, 230),
    shade: random.range(0.25, 0.75),
    drift: random.range(-0.004, 0.004),
    seed: random.range(0, 100),
  }));
  const stars = Array.from({ length: 54 }, () => ({
    az: random.range(-Math.PI, Math.PI),
    elev: random.range(0.3, 0.95),
    size: random.range(0.6, 1.7),
    alpha: random.range(0.18, 0.62),
  }));
  const ridges = [
    { heights: ridgeLine(random, 360, 0.006, 0.032), color: PALETTE.ridgeFar, lit: 0.35, haze: 0.32 },
    { heights: ridgeLine(random, 360, 0.005, 0.06), color: PALETTE.ridgeMid, lit: 0.5, haze: 0.2 },
    { heights: ridgeLine(random, 360, 0.004, 0.034), color: PALETTE.ridgeNear, lit: 0.65, haze: 0.1 },
  ];

  const world = {
    seed,
    sun: { az: 0.38, elev: 0.048 },
    islands: buildIslands(random),
    rings: buildRings(),
    clouds,
    stars,
    ridges,
    dropZone: {
      x: DROP_ZONE.x,
      z: DROP_ZONE.z,
      radius: DROP_ZONE.radius,
      maxHeight: DROP_ZONE.maxHeight,
      elevation: 7,
    },
    runway: { ...RUNWAY },
    phase: 'rings',
    missionIndex: 0,
    ringIndex: 0,
    ringsCleared: 0,
    ringsMissed: 0,
    cargoDropped: false,
    cargoFall: null,
    score: 0,
    elapsed: 0,
    message: '',
    messageKind: 'info',
    messageTime: 0,
  };
  resetWorld(world);
  return world;
}

export function resetWorld(world) {
  world.phase = 'rings';
  world.missionIndex = 0;
  world.ringIndex = 0;
  world.ringsCleared = 0;
  world.ringsMissed = 0;
  world.cargoDropped = false;
  world.cargoFall = null;
  world.score = 0;
  world.elapsed = 0;
  world.message = '';
  world.messageKind = 'info';
  world.messageTime = 0;
  for (const ring of world.rings) {
    ring.state = 'pending';
    ring.flash = 0;
  }
  return world;
}

export function say(world, text, kind = 'info', seconds = 4.5) {
  world.message = text;
  world.messageKind = kind;
  world.messageTime = seconds;
}

export function enterPhase(world, phase, quiet = false) {
  world.phase = phase;
  world.missionIndex = Math.max(0, PHASES.indexOf(phase));
  if (quiet) return;
  if (phase === 'cargo') say(world, 'RING RUN COMPLETE — CARGO DROP NEXT', 'good', 5);
  if (phase === 'landing') say(world, 'CARGO AWAY — HOME LANDING', 'good', 5);
}

export function missionForPhase(phase) {
  return MISSIONS.find((mission) => mission.id === phase) ?? MISSIONS[0];
}

export function classifyRingPass(ring, plane) {
  if (!(plane.prevZ < ring.z && plane.z >= ring.z)) return null;
  const span = plane.z - plane.prevZ;
  if (Math.abs(span) < 1e-6) return null;
  const t = (ring.z - plane.prevZ) / span;
  const x = plane.prevX + (plane.x - plane.prevX) * t;
  const y = plane.prevY + (plane.y - plane.prevY) * t;
  const distance = Math.hypot(x - ring.x, y - ring.y);
  const result = distance <= ring.radius ? 'through' : distance <= ring.radius + RINGS.rim ? 'scrape' : 'miss';
  return { result, distance, x, y };
}

export function dropCheck(world, plane) {
  const distance = Math.hypot(plane.x - world.dropZone.x, plane.z - world.dropZone.z);
  const height = plane.y - world.dropZone.elevation;
  if (distance > world.dropZone.radius) {
    return { ok: false, distance, height, reason: `Not over the drop zone — ${Math.round(distance)} m off` };
  }
  if (height > world.dropZone.maxHeight) {
    return { ok: false, distance, height, reason: `Too high — descend below ${Math.round(world.dropZone.maxHeight * 3.28)} ft` };
  }
  return { ok: true, distance, height, reason: '' };
}

export function surfaceAt(world, x, z) {
  const onRunway =
    Math.abs(x - RUNWAY.centerX) <= RUNWAY.halfWidth && z >= RUNWAY.southZ && z <= RUNWAY.northZ;
  if (onRunway) {
    return { ground: RUNWAY.elevation, kind: 'runway', onRunway: true, runwayHeading: RUNWAY.heading, island: world.islands[0] };
  }
  let best = { ground: 0, kind: 'sea', onRunway: false, runwayHeading: RUNWAY.heading, island: null };
  for (const island of world.islands) {
    const dx = x - island.x;
    const dz = z - island.z;
    if (dx * dx + dz * dz > island.radius * island.radius) continue;
    const ground = island.elevation + islandHeight(island, dx, dz);
    if (ground > best.ground) {
      best = { ground, kind: island.kind === 'home' ? 'home' : island.kind === 'drop' ? 'drop' : 'island', onRunway: false, runwayHeading: RUNWAY.heading, island };
    }
  }
  return best;
}

export function runwayInfo(plane) {
  const centerOffset = plane.x - RUNWAY.centerX;
  const onRunway =
    Math.abs(centerOffset) <= RUNWAY.halfWidth && plane.z >= RUNWAY.southZ && plane.z <= RUNWAY.northZ;
  const northbound = Math.abs(angleDifference(plane.yaw, 0)) <= Math.abs(angleDifference(plane.yaw, Math.PI));
  const aligned = northbound ? 0 : Math.PI;
  const headingErrorDeg = (angleDifference(plane.yaw, aligned) * 180) / Math.PI;
  const thresholdZ = northbound ? RUNWAY.southZ : RUNWAY.northZ;
  return {
    onRunway,
    centerOffset,
    headingErrorDeg,
    thresholdZ,
    distance: Math.hypot(centerOffset, plane.z - thresholdZ),
  };
}

export function currentTarget(world, plane) {
  if (world.phase === 'done') return null;
  if (world.phase === 'rings') {
    const ring = world.rings[world.ringIndex] ?? world.rings[world.rings.length - 1];
    return {
      kind: 'ring',
      label: `RING ${ring.index + 1}`,
      x: ring.x,
      y: ring.y,
      z: ring.z,
      distance: Math.hypot(ring.x - plane.x, ring.y - plane.y, ring.z - plane.z),
      bearing: bearingTo(plane, ring),
    };
  }
  if (world.phase === 'cargo') {
    const target = { x: world.dropZone.x, y: world.dropZone.elevation + 20, z: world.dropZone.z };
    return {
      kind: 'cargo',
      label: 'DROP ZONE',
      ...target,
      distance: Math.hypot(target.x - plane.x, target.y - plane.y, target.z - plane.z),
      bearing: bearingTo(plane, target),
    };
  }
  const info = runwayInfo(plane);
  const target = { x: RUNWAY.centerX, y: RUNWAY.elevation + 2, z: info.thresholdZ };
  return {
    kind: 'runway',
    label: 'RUNWAY 07',
    ...target,
    distance: Math.hypot(target.x - plane.x, target.z - plane.z),
    bearing: bearingTo(plane, target),
    onRunway: info.onRunway,
  };
}

export function bearingTo(plane, target) {
  const angle = Math.atan2(target.x - plane.x, target.z - plane.z);
  return (angleDifference(angle, plane.yaw) * 180) / Math.PI;
}

export function angleDifference(a, b) {
  let difference = a - b;
  while (difference > Math.PI) difference -= Math.PI * 2;
  while (difference < -Math.PI) difference += Math.PI * 2;
  return difference;
}

export function timeBonusFor(elapsed) {
  return Math.max(0, Math.round(SCORE.timeBase - elapsed * SCORE.timePerSecond));
}

export function gradeRun(score, hull) {
  const thresholds = SCORE.gradeThresholds;
  let grade = score >= thresholds.A ? 'A' : score >= thresholds.B ? 'B' : score >= thresholds.C ? 'C' : 'D';
  if (hull < 35 && grade === 'A') grade = 'B';
  if (hull < 20 && grade === 'B') grade = 'C';
  return grade;
}

/** Advance the three-sortie run. Returns events for the main loop to score and announce. */
export function stepWorld(world, plane, actions, dt) {
  const events = [];
  if (world.phase === 'done') return events;
  world.elapsed += dt;
  world.messageTime = Math.max(0, world.messageTime - dt);
  for (const ring of world.rings) ring.flash = Math.max(0, ring.flash - dt * 2.2);

  if (world.cargoFall && !world.cargoFall.landed) {
    const fall = world.cargoFall;
    fall.t += dt;
    fall.y = Math.max(world.dropZone.elevation + 1.2, fall.y - (4 + fall.t * 8) * dt);
    if (fall.y <= world.dropZone.elevation + 1.3) fall.landed = true;
  }

  if (world.phase === 'rings') {
    const ring = world.rings[world.ringIndex];
    if (ring && ring.state === 'pending') {
      const pass = classifyRingPass(ring, plane);
      if (pass) {
        ring.flash = 1;
        world.ringIndex += 1;
        if (pass.result === 'through') {
          ring.state = 'cleared';
          world.ringsCleared += 1;
          world.score += SCORE.ring;
          say(world, `RING ${ring.index + 1} CLEARED  +${SCORE.ring}`, 'good');
          events.push({ type: 'ring', result: 'through', ring, points: SCORE.ring, distance: pass.distance });
        } else if (pass.result === 'scrape') {
          ring.state = 'scraped';
          world.ringsMissed += 1;
          applyDamage(plane, RINGS.scrapeDamage);
          say(world, `RIM STRIKE — HULL −${RINGS.scrapeDamage}`, 'danger');
          events.push({ type: 'ring', result: 'scrape', ring, points: 0, distance: pass.distance });
        } else {
          ring.state = 'missed';
          world.ringsMissed += 1;
          say(world, `RING ${ring.index + 1} MISSED`, 'warn');
          events.push({ type: 'ring', result: 'miss', ring, points: 0, distance: pass.distance });
        }
      }
    }
    if (world.ringIndex >= world.rings.length) {
      enterPhase(world, 'cargo');
      events.push({ type: 'phase', phase: 'cargo' });
    }
  } else if (world.phase === 'cargo') {
    if (actions.drop) {
      const check = dropCheck(world, plane);
      if (check.ok) {
        world.cargoDropped = true;
        world.score += SCORE.cargo;
        world.cargoFall = { x: plane.x, y: plane.y, z: plane.z, t: 0, landed: false };
        events.push({ type: 'cargo', result: 'dropped', points: SCORE.cargo, check });
        enterPhase(world, 'landing');
        events.push({ type: 'phase', phase: 'landing' });
      } else {
        say(world, check.reason, 'warn');
        events.push({ type: 'message', text: check.reason });
      }
    }
  }

  return events;
}
