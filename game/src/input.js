// Keyboard and mouse input, mapped to actions rather than raw keys. Held actions are read
// every frame; take() consumes a press edge once, so pause/restart/drop never fire twice.
// Mouse movement is a gentle analogue bank and pitch, centred when the pointer leaves.

const ACTIONS = {
  throttleUp: ['w', 'arrowup'],
  throttleDown: ['s', 'arrowdown'],
  bankLeft: ['a', 'arrowleft'],
  bankRight: ['d', 'arrowright'],
  pitchUp: ['i'],
  pitchDown: ['k'],
  boost: ['shift'],
  drop: [' '],
  pause: ['p'],
  restart: ['r'],
  confirm: ['enter', 'pointer'],
};

const PREVENT = new Set(['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ']);

export function createInput(canvas) {
  const down = new Set();
  const pressed = new Set();
  let mouseX = 0;
  let mouseY = 0;
  let inside = false;

  const onKeyDown = (event) => {
    const key = event.key.toLowerCase();
    if (PREVENT.has(key)) event.preventDefault();
    if (!event.repeat) pressed.add(key);
    down.add(key);
  };
  const onKeyUp = (event) => {
    down.delete(event.key.toLowerCase());
  };
  const onPointerMove = (event) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    mouseX = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
    mouseY = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
    inside = true;
  };
  const onPointerLeave = () => {
    mouseX = 0;
    mouseY = 0;
    inside = false;
  };
  const onPointerDown = () => {
    pressed.add('pointer');
  };
  const onBlur = () => {
    down.clear();
    mouseX = 0;
    mouseY = 0;
    inside = false;
  };

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('pointerdown', onPointerDown);

  const held = (action) => (ACTIONS[action] ?? []).some((key) => down.has(key));
  const take = (action) => {
    let found = false;
    for (const key of ACTIONS[action] ?? []) {
      if (pressed.has(key)) {
        pressed.delete(key);
        found = true;
      }
    }
    return found;
  };

  return {
    held,
    take,
    mouse: () => ({ x: inside ? mouseX : 0, y: inside ? mouseY : 0 }),
    throttle: () => (held('throttleUp') ? 1 : 0) - (held('throttleDown') ? 1 : 0),
    bank: () => (held('bankRight') ? 1 : 0) - (held('bankLeft') ? 1 : 0),
    keyboardPitch: () => (held('pitchUp') ? 1 : 0) - (held('pitchDown') ? 1 : 0),
    endFrame: () => pressed.clear(),
  };
}
