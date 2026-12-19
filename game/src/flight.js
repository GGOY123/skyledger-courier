// Flight model: throttle, bank, pitch, speed-dependent turn, stall, fuel, hull.
// Pure helpers are exported so sim-test.mjs can check the envelope headlessly.
import { PLANE, clamp, lerp } from "./config.js";

export function createPlane() {
  return {
    x: 0, z: -900, alt: 0, heading: 0, speed: 0, throttle: 0,
    bank: 0, pitch: 0, verticalSpeed: 0, fuel: PLANE.startFuel,
    hull: PLANE.startHull, airborne: false, stalled: false, boost: false,
  };
}
export function targetSpeed(throttle, boost, fuel) {
  if (fuel <= 0) return 55;
  const base = lerp(48, PLANE.maxSpeed, throttle);
  return boost ? Math.min(PLANE.boostSpeed, base + 55) : base;
}
export function fuelBurnRate(throttle, boost) {
  return PLANE.fuelBurn * (0.25 + throttle) + (boost ? PLANE.boostBurn : 0);
}
// Same bank turns faster slow than fast; a stall kills turn authority.
export function turnRate(bank, speed, stalled) {
  if (stalled) return bank * 0.05;
  return bank * clamp(120 / Math.max(speed, 40), 0.45, 1.5) * 0.55;
}
export function evaluateLanding(speed, sinkFpm, offset) {
  if (speed > 165 || sinkFpm < -1400 || Math.abs(offset) > 90) return { grade: "CRASH", points: 0 };
  if (speed <= 112 && sinkFpm >= -420 && Math.abs(offset) <= 22) return { grade: "A", points: 1200 };
  if (speed <= 128 && sinkFpm >= -750 && Math.abs(offset) <= 45) return { grade: "B", points: 800 };
  return { grade: "C", points: 450 };
}
export function stepFlight(plane, controls, dt) {
  if (controls.throttleUp) plane.throttle = clamp(plane.throttle + dt * 0.55, 0, 1);
  if (controls.throttleDown) plane.throttle = clamp(plane.throttle - dt * 0.65, 0, 1);
  plane.boost = Boolean(controls.boost && plane.fuel > 0 && plane.airborne);
  const goal = targetSpeed(plane.throttle, plane.boost, plane.fuel);
  plane.speed += clamp(goal - plane.speed, -38 * dt, 26 * dt);
  plane.fuel = Math.max(0, plane.fuel - fuelBurnRate(plane.throttle, plane.boost) * dt);
  const bankGoal = controls.bank * PLANE.maxBank;
  plane.bank += clamp(bankGoal - plane.bank, -2.4 * dt, 2.4 * dt);
  const pitchGoal = controls.pitch * PLANE.maxPitch;
  plane.pitch += clamp(pitchGoal - plane.pitch, -1.8 * dt, 1.8 * dt);
  plane.stalled = plane.airborne && plane.speed < PLANE.stallSpeed;
  if (plane.stalled) plane.pitch = Math.max(plane.pitch - dt * 0.8, -0.45);
  plane.heading += turnRate(plane.bank, plane.speed, plane.stalled) * dt;
  const forward = plane.speed * 0.514; // knots -> m/s-ish world units
  plane.x += Math.sin(plane.heading) * forward * dt;
  plane.z += Math.cos(plane.heading) * forward * dt;
  if (!plane.airborne && plane.speed >= PLANE.takeoffSpeed && plane.pitch > -0.05) {
    plane.airborne = true;
  }
  if (plane.airborne) {
    plane.verticalSpeed = Math.sin(plane.pitch) * plane.speed * 9.5
      - (plane.stalled ? 900 : 0) - Math.max(0, 70 - plane.speed) * 6;
    plane.alt = Math.max(0, plane.alt + (plane.verticalSpeed / 60) * dt * 3.28);
  } else {
    plane.verticalSpeed = 0;
    plane.alt = 0;
  }
  return plane;
}
export function damage(plane, amount) {
  plane.hull = Math.max(0, plane.hull - amount);
  return plane.hull;
}
