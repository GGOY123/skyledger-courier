// Skyledger Courier: one run of three sorties over the dawn archipelago. This module owns
// the canvas, the fixed-size render loop, input dispatch and the title / flying / landed /
// crashed / win state machine. All simulation rules live in flight.js and world.js.

import { SCORE, SEED_DEFAULT, VIEW } from './config.js';
import { createInput } from './input.js';
import {
  applyDamage,
  createPlane,
  evaluateLanding,
  landingScore,
  resetPlane,
  stepFlight,
  stepRollout,
} from './flight.js';
import {
  createWorld,
  enterPhase,
  gradeRun,
  resetWorld,
  runwayInfo,
  say,
  stepWorld,
  surfaceAt,
  timeBonusFor,
} from './world.js';
import { createCamera, drawWorld, followCamera, snapCamera } from './render-sky.js';
import { drawAircraft } from './render-plane.js';
import { drawCrash, drawHUD, drawLanded, drawPause, drawTitle, drawWin } from './hud.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
const statusLine = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seed = params.get('seed') || SEED_DEFAULT;
const shotName = params.get('shot');
const input = createInput(canvas);
let pixelScale = 1;

const game = {
  state: 'title',
  paused: false,
  time: 0,
  world: createWorld(seed),
  plane: createPlane(),
  camera: null,
  shot: false,
  frozen: false,
  landing: null,
  summary: null,
  crashCause: '',
  crashTimer: 0,
  landedTimer: 0,
  ringPoints: 0,
  cargoPoints: 0,
  landingPoints: 0,
  timePoints: 0,
};
game.camera = createCamera(game.plane);

function setStatus(text) {
  if (statusLine) statusLine.textContent = text;
}

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  pixelScale = dpr;
  const width = Math.round(VIEW.width * dpr);
  const height = Math.round(VIEW.height * dpr);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.max(1, Math.floor(VIEW.width * scale))}px`;
  canvas.style.height = `${Math.max(1, Math.floor(VIEW.height * scale))}px`;
}

function resetRun() {
  resetWorld(game.world);
  resetPlane(game.plane);
  snapCamera(game.camera, game.plane);
  game.camera.shake = 0;
  game.state = 'title';
  game.paused = false;
  game.landing = null;
  game.summary = null;
  game.crashCause = '';
  game.crashTimer = 0;
  game.landedTimer = 0;
  game.ringPoints = 0;
  game.cargoPoints = 0;
  game.landingPoints = 0;
  game.timePoints = 0;
}

function startRun() {
  resetRun();
  game.state = 'flying';
  game.time = 0;
  say(game.world, 'THROTTLE UP — HOLD W OR ↑ TO TAKE OFF', 'info', 6);
  setStatus('Flying. W or Up throttle, A D bank, mouse steer, Shift boost, Space drop cargo, P pause, R restart.');
}

function crashGame(cause) {
  if (game.state === 'crashed') return;
  game.state = 'crashed';
  game.crashCause = cause;
  game.crashTimer = 0;
  game.paused = false;
  game.plane.engineOn = false;
  game.plane.throttle = 0;
  game.plane.boost = false;
  game.world.messageTime = 0;
  setStatus(`Airframe lost: ${cause}. Press R to restart.`);
}

function completeLanding(result, event) {
  const { plane, world } = game;
  const info = runwayInfo(plane);
  const landingPoints = landingScore(result.grade);
  const timePoints = timeBonusFor(world.elapsed);
  world.score += landingPoints + timePoints;
  enterPhase(world, 'done', true);
  world.messageTime = 0;
  game.landing = {
    outcome: result.outcome,
    grade: result.grade,
    speed: plane.speed,
    sink: event.sinkFpm,
    center: info.centerOffset,
    heading: info.headingErrorDeg,
    points: landingPoints,
  };
  game.landingPoints = landingPoints;
  game.timePoints = timePoints;
  game.summary = {
    grade: gradeRun(world.score, plane.hull),
    score: world.score,
    elapsed: world.elapsed,
    hull: plane.hull,
    fuel: plane.fuel,
    ringsCleared: world.ringsCleared,
    ringsMissed: world.ringsMissed,
  };
  game.state = 'landed';
  game.landedTimer = 0;
  plane.throttle = 0;
  say(world, '', 'info', 0);
  setStatus(`Landed, grade ${result.grade}. Press Enter to continue.`);
}

function handleTouchdown(event) {
  const { plane, world } = game;
  const info = runwayInfo(plane);
  const result = evaluateLanding(plane.speed, event.sinkFpm, info.centerOffset, info.headingErrorDeg);
  if (event.onRunway) {
    if (world.phase === 'landing') {
      if (result.outcome === 'crash') {
        crashGame(result.cause);
        return;
      }
      if (result.outcome === 'hard') {
        applyDamage(plane, result.damage);
        if (plane.hull <= 0) {
          crashGame('Hard landing — airframe failed');
          return;
        }
      }
      completeLanding(result, event);
      return;
    }
    if (result.outcome === 'crash') {
      crashGame(result.cause);
      return;
    }
    if (result.outcome === 'hard') {
      applyDamage(plane, result.damage);
      if (plane.hull <= 0) {
        crashGame('Hard landing — airframe failed');
        return;
      }
    }
    say(world, `TOUCH AND GO — ${result.grade} TOUCHDOWN · CLIMB AND CONTINUE`, 'warn', 4.5);
    return;
  }
  let cause = 'Terrain impact';
  if (event.stalled) cause = 'Stall — ground impact';
  else if (event.surface === 'sea') cause = plane.fuelOut ? 'Out of fuel — ditched in the sea' : 'Ditched in the sea';
  else if (plane.fuelOut) cause = 'Out of fuel — forced landing';
  else if (event.surface === 'drop') cause = 'Crashed on the drop island';
  crashGame(cause);
}

function handleWorldEvents(events) {
  const { world } = game;
  for (const event of events) {
    if (event.type === 'ring' && event.result === 'through') game.ringPoints += event.points;
    if (event.type === 'cargo' && event.result === 'dropped') game.cargoPoints += event.points;
    if (event.type === 'phase') {
      if (event.phase === 'cargo') setStatus('Ring Run complete. Cargo Drop next: press Space over the marked island drop zone.');
      if (event.phase === 'landing') setStatus('Cargo away. Home Landing next: land on the home runway under 125 knots.');
    }
  }
  void world;
}

function handleFlightEvent(event) {
  const { plane, world } = game;
  if (event.type === 'takeoff') {
    if (world.phase === 'rings' && world.ringIndex === 0) say(world, 'AIRBORNE — FOLLOW THE AMBER RINGS', 'good', 4);
    return;
  }
  if (event.type === 'stall') {
    say(world, 'STALL — NOSE DOWN, ADD THROTTLE', 'danger', 3);
    return;
  }
  if (event.type === 'engine-out') {
    say(world, 'ENGINE OUT — GLIDE FOR THE RUNWAY', 'danger', 5);
    return;
  }
  if (event.type === 'touchdown') handleTouchdown(event);
  void plane;
}

function updateFlying(dt) {
  const steps = Math.max(1, Math.ceil(dt / (1 / 60)));
  const step = dt / steps;
  for (let index = 0; index < steps && game.state === 'flying'; index += 1) {
    const controls = {
      throttle: input.throttle(),
      bank: input.bank(),
      pitch: input.keyboardPitch(),
      mouseX: input.mouse().x,
      mouseY: input.mouse().y,
      boost: input.held('boost'),
    };
    const drop = index === 0 ? input.take('drop') : false;
    const flightEvents = stepFlight(game.plane, controls, (x, z) => surfaceAt(game.world, x, z), step);
    const worldEvents = stepWorld(game.world, game.plane, { drop }, step);
    handleWorldEvents(worldEvents);
    if (game.state !== 'flying') break;
    for (const event of flightEvents) {
      handleFlightEvent(event);
      if (game.state !== 'flying') break;
    }
    if (game.state !== 'flying') break;
    if (game.plane.hull <= 0) {
      crashGame('Airframe destroyed — hull gave way');
      break;
    }
    if (game.world.cargoFall?.landed && game.world.phase === 'landing') {
      // The falling crate is scenery; nothing to score until the wheels are down.
    }
    followCamera(game.camera, game.plane, step);
  }
}

function updateLanded(dt) {
  game.landedTimer += dt;
  stepRollout(game.plane, (x, z) => surfaceAt(game.world, x, z), dt);
  followCamera(game.camera, game.plane, dt);
  if (game.landedTimer > 4.2) finishLanded();
}

function finishLanded() {
  if (game.state !== 'landed') return;
  game.state = 'win';
  if (!game.summary) {
    game.summary = {
      grade: gradeRun(game.world.score, game.plane.hull),
      score: game.world.score,
      elapsed: game.world.elapsed,
      hull: game.plane.hull,
      fuel: game.plane.fuel,
      ringsCleared: game.world.ringsCleared,
      ringsMissed: game.world.ringsMissed,
    };
  }
  setStatus(`Run complete. Grade ${game.summary.grade}, score ${game.summary.score}. Press R to fly again.`);
}

function handleGlobalInput() {
  if (input.take('restart')) {
    if (game.state === 'title') resetRun();
    else startRun();
    return;
  }
  if (game.state === 'title') {
    if (input.take('confirm')) startRun();
    return;
  }
  if (game.state === 'flying') {
    if (input.take('pause')) game.paused = !game.paused;
    return;
  }
  if (game.state === 'landed') {
    if (input.take('confirm')) finishLanded();
    return;
  }
  if (game.state === 'win' || game.state === 'crashed') {
    if (input.take('confirm')) startRun();
  }
}

function render() {
  ctx.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawWorld(ctx, game.world, game.plane, game.camera, game.time);
  drawAircraft(ctx, game.world, game.plane, game.camera, game.time);

  if (game.state === 'title') {
    drawTitle(ctx, game);
  } else if (game.state === 'flying') {
    drawHUD(ctx, game);
    if (game.paused) drawPause(ctx);
  } else if (game.state === 'landed') {
    drawLanded(ctx, game);
  } else if (game.state === 'crashed') {
    drawCrash(ctx, game);
  } else if (game.state === 'win') {
    drawWin(ctx, game);
  }
}

function boot() {
  fitCanvas();
  window.addEventListener('resize', fitCanvas);
  if (shotName) {
    const result = stageShot(game, shotName);
    game.frozen = true;
    game.shot = true;
    game.time = game.time;
    setStatus(`Deterministic ${result.name} shot at ${result.state}.`);
  }
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (game.frozen) {
      render();
      input.endFrame();
      requestAnimationFrame(frame);
      return;
    }
    game.time += dt;
    handleGlobalInput();
    if (game.state === 'flying' && !game.paused) updateFlying(dt);
    else if (game.state === 'landed') updateLanded(dt);
    else if (game.state === 'crashed') game.crashTimer += dt;
    else if (game.state === 'title') followCamera(game.camera, game.plane, dt);
    render();
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
void SCORE;
