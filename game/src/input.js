// Keyboard + mouse input mapped to actions. Held actions read every frame;
// take() consumes a press edge once so pause/drop/restart never fire twice.
const KEY_ACTIONS = {
  KeyW: "throttleUp", ArrowUp: "throttleUp", KeyS: "throttleDown", ArrowDown: "throttleDown",
  KeyA: "bankLeft", ArrowLeft: "bankLeft", KeyD: "bankRight", ArrowRight: "bankRight",
  ShiftLeft: "boost", ShiftRight: "boost", Space: "drop",
  KeyE: "climb", KeyQ: "descend",
  KeyP: "pause", KeyR: "restart", Enter: "start",
};
export function createInput(canvas) {
  const held = new Set(), pressed = new Set();
  const mouse = { x: 0, y: 0, active: false };
  window.addEventListener("keydown", (event) => {
    const action = KEY_ACTIONS[event.code];
    if (!action) return;
    if (["Space", "ArrowUp", "ArrowDown"].includes(event.code)) event.preventDefault();
    if (!held.has(action)) pressed.add(action);
    held.add(action);
  });
  window.addEventListener("keyup", (event) => {
    const action = KEY_ACTIONS[event.code];
    if (action) held.delete(action);
  });
  canvas.addEventListener("pointermove", (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    mouse.active = true;
  });
  canvas.addEventListener("pointerleave", () => { mouse.active = false; mouse.x = 0; mouse.y = 0; });
  canvas.addEventListener("pointerdown", () => pressed.add("start"));
  return {
    held: (action) => held.has(action),
    take(action) { const hit = pressed.has(action); pressed.delete(action); return hit; },
    mouse,
    clearEdges() { pressed.clear(); },
  };
}
// Analogue steer from keys + mouse, each axis in [-1, 1].
export function steerAxes(input) {
  let bank = (input.held("bankRight") ? 1 : 0) - (input.held("bankLeft") ? 1 : 0);
  let pitch = (input.held("throttleUp") ? 0 : 0); // pitch shares W/S via throttle below
  if (input.mouse.active) {
    bank += Math.max(-1, Math.min(1, input.mouse.x * 1.4));
    pitch += Math.max(-1, Math.min(1, -input.mouse.y * 1.1));
  }
  return { bank: Math.max(-1, Math.min(1, bank)), pitch: Math.max(-1, Math.min(1, pitch)) };
}
export const CONTROLS_LINE =
  "W/S THROTTLE · A/D BANK & TURN · MOUSE GENTLE STEER · SHIFT BOOST · SPACE DROP · P PAUSE · R RESTART";
