// Keyboard and mouse, gathered in one place. The game asks what is held and what was
// pressed since the last frame; nothing else listens to the DOM.

/** Attach listeners to a canvas and hand back the input state. */
export function createControls(canvas) {
  const state = {
    held: new Set(),
    pressed: [],
    mouse: { x: 0, y: 0, left: false, right: false },
    clicks: [],
    releases: [],
    wheel: 0,
    firstGesture: false,
  };

  const code = (event) => event.code || event.key;

  window.addEventListener('keydown', (event) => {
    const key = code(event);
    if (!state.held.has(key)) state.pressed.push(key);
    state.held.add(key);
    state.firstGesture = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(key)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    state.held.delete(code(event));
  });
  window.addEventListener('blur', () => {
    state.held.clear();
  });

  const setMouse = (event) => {
    const rect = canvas.getBoundingClientRect();
    state.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    state.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
  };
  canvas.addEventListener('mousemove', setMouse);
  canvas.addEventListener('mousedown', (event) => {
    setMouse(event);
    state.firstGesture = true;
    if (event.button === 0) {
      state.mouse.left = true;
      state.clicks.push({ x: state.mouse.x, y: state.mouse.y, button: 0 });
    } else if (event.button === 2) {
      state.mouse.right = true;
      state.clicks.push({ x: state.mouse.x, y: state.mouse.y, button: 2 });
    }
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) {
      state.mouse.left = false;
      state.releases.push({ x: state.mouse.x, y: state.mouse.y, button: 0 });
    }
    if (event.button === 2) state.mouse.right = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('wheel', (event) => {
    state.wheel += Math.sign(event.deltaY);
    event.preventDefault();
  }, { passive: false });

  return state;
}

/** True while a key is held. */
export function isHeld(controls, ...keys) {
  return keys.some((key) => controls.held.has(key));
}

/** True when a key went down since the last frame. */
export function wasPressed(controls, ...keys) {
  return keys.some((key) => controls.pressed.includes(key));
}

/** The digit 1-9 pressed this frame, or 0. */
export function pressedDigit(controls) {
  for (let digit = 1; digit <= 9; digit++) {
    if (controls.pressed.includes(`Digit${digit}`) || controls.pressed.includes(String(digit))) return digit;
  }
  return 0;
}

/** Clear the per-frame queues; called once at the end of every frame. */
export function endFrame(controls) {
  controls.pressed.length = 0;
  controls.clicks.length = 0;
  controls.releases.length = 0;
  controls.wheel = 0;
}
