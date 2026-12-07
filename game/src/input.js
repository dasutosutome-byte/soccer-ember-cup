// Keyboard and mouse, read by the match loop. Keys are tracked as held sets so
// movement is smooth; presses (shoot, pass, pause, start) are edge-triggered
// and consumed once by the loop, so holding Space does not fire every frame.

export const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  shoot: ['Space'],
  pass: ['KeyX'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  switchPlayer: ['Tab', 'KeyQ'],
  pause: ['KeyP', 'Escape'],
  start: ['Enter'],
  restart: ['KeyR'],
};

/** Build a fresh input state and wire it to the canvas. Returns the state. */
export function createInput(canvas) {
  const input = {
    held: new Set(),
    pressed: new Set(),
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
  };

  const codeOf = (event) => event.code;

  window.addEventListener('keydown', (event) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(event.code);
    input.held.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    input.held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.held.clear();
  });

  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };
  canvas.addEventListener('mousemove', (event) => {
    const p = toCanvas(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toCanvas(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.clicked = true;
    input.mouse.clickX = p.x;
    input.mouse.clickY = p.y;
  });

  return input;
}

/** True while any of the action's keys is held down. */
export function isHeld(input, action) {
  return KEYS[action].some((code) => input.held.has(code));
}

/** True once, on the frame the key went down; consumes the press. */
export function wasPressed(input, action) {
  for (const code of KEYS[action]) {
    if (input.pressed.has(code)) {
      input.pressed.delete(code);
      return true;
    }
  }
  return false;
}

/** The movement vector from the held arrow/WASD keys, normalised. */
export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (isHeld(input, 'left')) x -= 1;
  if (isHeld(input, 'right')) x += 1;
  if (isHeld(input, 'up')) y -= 1;
  if (isHeld(input, 'down')) y += 1;
  if (x !== 0 && y !== 0) {
    const inv = 1 / Math.hypot(x, y);
    x *= inv;
    y *= inv;
  }
  return { x, y };
}

/** Clear one-frame presses at the end of a loop tick. */
export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}
