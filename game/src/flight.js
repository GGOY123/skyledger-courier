// The flight model: throttle, bank, pitch, speed-dependent turn, stall, fuel and hull.
// Pure helpers (targetSpeed, fuelBurnRate, turnRate, evaluateLanding) are exported so the
// simulation test can check the envelope without a browser.

import { AIRCRAFT, RUNWAY, SCORE } from './config.js';

const KNOTS_TO_MS = 0.514444;
const MS_TO_FPM = 196.8504;

export function createPlane() {
  return {
    x: RUNWAY.centerX,
    y: RUNWAY.elevation,
    z: RUNWAY.startZ,
    prevX: RUNWAY.centerX,
    prevY: RUNWAY.elevation,
    prevZ: RUNWAY.startZ,
    yaw: RUNWAY.heading,
    pitch: 0,
    roll: 0,
    speed: 0,
    verticalSpeed: 0,
    throttle: 0,
    fuel: AIRCRAFT.fuelMax,
    hull: AIRCRAFT.hullMax,
    engineOn: true,
    fuelOut: false,
    boost: false,
    onGround: true,
    stalled: false,
    stallTimer: 0,
    climbAssist: 0,
    gearDown: true,
    damageFlash: 0,
    shake: 0,
    prop: 0,
  };
}

export function resetPlane(plane) {
  Object.assign(plane, createPlane());
  return plane;
}

export function speedMs(plane) {
  return plane.speed * KNOTS_TO_MS;
}

export function altitudeFt(plane) {
  return Math.max(0, plane.y) * 3.28084;
}

export function sinkFpm(plane) {
  return Math.max(0, -plane.verticalSpeed * MS_TO_FPM);
}

/** Airspeed the engine is pulling toward at this throttle and boost. */
export function targetSpeed(throttle, boost, airborne, engineOn = true) {
  if (!airborne) return throttle * 108;
  if (!engineOn) return 66;
  return AIRCRAFT.idleSpeed + throttle * (AIRCRAFT.maxSpeed - AIRCRAFT.idleSpeed) + (boost ? AIRCRAFT.boostSpeed - AIRCRAFT.maxSpeed : 0);
}

/** Percent of fuel burned each second. Boost is the expensive part of a sortie. */
export function fuelBurnRate(throttle, boost) {
  return AIRCRAFT.burnIdle + throttle * AIRCRAFT.burnThrottle + (boost ? AIRCRAFT.burnBoost : 0);
}

/** A coordinated turn: more bank turns faster, more speed turns wider (less rate). */
export function turnRate(speedKt, bank, stalled = false) {
  const metresPerSecond = Math.max(24, speedKt * KNOTS_TO_MS);
  const rate = (AIRCRAFT.turnGain * 9.81 * Math.tan(bank)) / metresPerSecond;
  return Math.max(-AIRCRAFT.maxTurnRate, Math.min(AIRCRAFT.maxTurnRate, rate)) * (stalled ? 0.25 : 1);
}

export function applyDamage(plane, amount) {
  plane.hull = Math.max(0, plane.hull - amount);
  plane.damageFlash = 1;
  plane.shake = Math.min(1.6, plane.shake + amount / 32);
}

/** Landing score and grade from the numbers a pilot can actually control. */
export function evaluateLanding(speedKt, sink, centerOffset, headingErrorDeg) {
  const absSink = Math.max(0, sink);
  const absCenter = Math.abs(centerOffset);
  const absHeading = Math.abs(headingErrorDeg);
  if (speedKt > 155 || absSink > 1400) {
    return {
      outcome: 'crash',
      grade: 'F',
      damage: 100,
      cause: speedKt > 155 ? 'Hard landing — too fast' : 'Hard landing — too steep',
      score: 0,
    };
  }
  const within =
    speedKt >= 45 &&
    speedKt <= AIRCRAFT.maxLandingSpeed &&
    absSink <= 760 &&
    absCenter <= RUNWAY.halfWidth - 2 &&
    absHeading <= 30;
  const quality =
    100 -
    Math.max(0, speedKt - 95) * 1.1 -
    Math.max(0, absSink - 180) * 0.07 -
    absCenter * 1.4 -
    absHeading * 0.8;
  const grade = quality >= 86 ? 'A' : quality >= 72 ? 'B' : quality >= 56 ? 'C' : 'D';
  if (within) {
    return { outcome: 'landed', grade, damage: 0, cause: '', score: quality };
  }
  const damage = Math.max(
    25,
    Math.min(
      80,
      30 +
        Math.max(0, speedKt - AIRCRAFT.maxLandingSpeed) * 1.4 +
        Math.max(0, absSink - 760) * 0.03 +
        Math.max(0, absCenter - (RUNWAY.halfWidth - 2)) * 1.2 +
        Math.max(0, absHeading - 30) * 0.8,
    ),
  );
  return { outcome: 'hard', grade: 'D', damage, cause: 'Hard landing — outside the envelope', score: quality };
}

export function landingScore(grade) {
  return SCORE.landing + (SCORE.grade[grade] ?? SCORE.grade.D);
}

/** One simulation tick. Returns a short list of things the run needs to react to. */
export function stepFlight(plane, controls, surfaceAt, dt) {
  const events = [];
  plane.prevX = plane.x;
  plane.prevY = plane.y;
  plane.prevZ = plane.z;

  const throttleInput = Math.max(-1, Math.min(1, controls.throttle ?? 0));
  plane.throttle = Math.max(0, Math.min(1, plane.throttle + throttleInput * AIRCRAFT.throttleRate * dt));
  if (plane.fuel <= 0 && plane.engineOn) {
    plane.engineOn = false;
    plane.fuelOut = true;
    events.push({ type: 'engine-out' });
  }

  const wantsBoost = Boolean(controls.boost) && plane.engineOn && plane.fuel > 0.4 && !plane.onGround && plane.throttle > 0.2;
  plane.boost = wantsBoost;

  const surface = surfaceAt(plane.x, plane.z);
  const ground = surface.ground;
  const agl = Math.max(0, plane.y - ground);

  if (plane.onGround) {
    plane.pitch = 0;
    plane.roll *= Math.max(0, 1 - dt * 6);
    plane.yaw = surface.runwayHeading ?? plane.yaw;
    plane.y = ground;
    plane.verticalSpeed = 0;
    const target = targetSpeed(plane.throttle, false, false);
    plane.speed += (target - plane.speed) * Math.min(1, AIRCRAFT.groundResponse * dt);
    if (plane.throttle > 0.45 && plane.speed >= AIRCRAFT.takeoffSpeed) {
      plane.onGround = false;
      plane.climbAssist = 3.6;
      plane.pitch = 0.1;
      plane.y += 0.3;
      events.push({ type: 'takeoff' });
    }
  } else {
    const boost = plane.boost;
    const target = targetSpeed(plane.throttle, boost, true, plane.engineOn);
    plane.speed += (target - plane.speed) * Math.min(1, AIRCRAFT.speedResponse * dt);
    plane.speed += -Math.sin(plane.pitch) * AIRCRAFT.climbBleed * dt;

    const mouseX = Math.max(-1, Math.min(1, controls.mouseX ?? 0));
    const mouseY = Math.max(-1, Math.min(1, controls.mouseY ?? 0));
    const deadX = Math.abs(mouseX) < 0.06 ? 0 : mouseX;
    const deadY = Math.abs(mouseY) < 0.06 ? 0 : mouseY;
    let pitchTarget = -deadY * AIRCRAFT.mousePitch + (controls.pitch ?? 0) * 0.24;
    let rollTarget = (controls.bank ?? 0) * AIRCRAFT.bankMax + deadX * AIRCRAFT.mouseBank;

    if (plane.climbAssist > 0 && agl < 150) pitchTarget = Math.max(pitchTarget, 0.1);
    plane.climbAssist = Math.max(0, plane.climbAssist - dt);

    if (!plane.engineOn) pitchTarget = Math.min(pitchTarget, -0.035);
    if (plane.stalled) {
      pitchTarget = -0.34;
      rollTarget *= 0.4;
    }

    const authority = Math.max(0.42, Math.min(1, plane.speed / AIRCRAFT.approachSpeed));
    const maxPitch = 0.42 * authority;
    pitchTarget = Math.max(-0.55, Math.min(maxPitch, pitchTarget));
    plane.pitch += (pitchTarget - plane.pitch) * Math.min(1, AIRCRAFT.pitchRate * dt * authority);
    plane.roll += (rollTarget - plane.roll) * Math.min(1, AIRCRAFT.rollRate * dt);
    plane.roll = Math.max(-0.72, Math.min(0.72, plane.roll));

    plane.yaw += turnRate(plane.speed, plane.roll, plane.stalled) * dt;

    const metres = speedMs(plane);
    plane.x += Math.sin(plane.yaw) * Math.cos(plane.pitch) * metres * dt;
    plane.z += Math.cos(plane.yaw) * Math.cos(plane.pitch) * metres * dt;
    plane.y += Math.sin(plane.pitch) * metres * dt;

    const wasStalled = plane.stalled;
    const stallThreshold = wasStalled ? AIRCRAFT.stallSpeed + 7 : AIRCRAFT.stallSpeed;
    plane.stalled = plane.speed < stallThreshold;
    if (plane.stalled && !wasStalled) events.push({ type: 'stall' });
    if (!plane.stalled && wasStalled) events.push({ type: 'stall-end' });
    plane.stallTimer = plane.stalled ? plane.stallTimer + dt : 0;

    if (plane.y > 1600) {
      plane.y = 1600;
      plane.pitch = Math.min(plane.pitch, 0);
    }
  }

  if (plane.onGround) {
    plane.y = ground;
    const metres = speedMs(plane);
    plane.x += Math.sin(plane.yaw) * metres * dt;
    plane.z += Math.cos(plane.yaw) * metres * dt;
  }

  plane.verticalSpeed = (plane.y - plane.prevY) / Math.max(dt, 1e-4);

  if (plane.engineOn) {
    const burn = fuelBurnRate(plane.throttle, plane.boost);
    plane.fuel = Math.max(0, plane.fuel - burn * dt);
    if (plane.fuel <= 0) {
      plane.engineOn = false;
      plane.fuelOut = true;
      events.push({ type: 'engine-out' });
    }
  }

  const finalSurface = surfaceAt(plane.x, plane.z);
  const finalGround = finalSurface.ground;
  if (!plane.onGround && plane.y <= finalGround + 0.25) {
    const touchdownSink = sinkFpm(plane);
    plane.y = finalGround;
    plane.onGround = true;
    plane.pitch = 0;
    plane.roll = 0;
    plane.verticalSpeed = 0;
    plane.speed *= 0.97;
    events.push({
      type: 'touchdown',
      surface: finalSurface.kind,
      onRunway: Boolean(finalSurface.onRunway),
      sinkFpm: touchdownSink,
      stalled: plane.stalled,
      ground: finalGround,
    });
  }

  plane.prop = (plane.prop + dt * (0.4 + plane.throttle * 26 + (plane.boost ? 9 : 0))) % (Math.PI * 2);
  plane.damageFlash = Math.max(0, plane.damageFlash - dt * 2.4);
  plane.shake = Math.max(0, plane.shake - dt * 2.2);
  plane.gearDown = plane.onGround || agl < 45;
  return events;
}

/** After a good touchdown the aircraft rolls out and stops; no physics needed. */
export function stepRollout(plane, surfaceAt, dt) {
  plane.throttle = 0;
  plane.speed = Math.max(0, plane.speed - 22 * dt);
  plane.pitch = 0;
  plane.roll = 0;
  plane.boost = false;
  plane.onGround = true;
  const surface = surfaceAt(plane.x, plane.z);
  plane.y = surface.ground;
  const metres = speedMs(plane);
  plane.x += Math.sin(plane.yaw) * metres * dt;
  plane.z += Math.cos(plane.yaw) * metres * dt;
  plane.x = Math.max(-RUNWAY.halfWidth + 2, Math.min(RUNWAY.halfWidth - 2, plane.x));
  plane.z = Math.max(RUNWAY.southZ + 12, Math.min(RUNWAY.northZ - 12, plane.z));
  plane.prevX = plane.x;
  plane.prevZ = plane.z;
  plane.verticalSpeed = 0;
  plane.damageFlash = Math.max(0, plane.damageFlash - dt * 2.4);
  plane.shake = Math.max(0, plane.shake - dt * 2.2);
  plane.prop = (plane.prop + dt * (1 + plane.speed / 10)) % (Math.PI * 2);
}
