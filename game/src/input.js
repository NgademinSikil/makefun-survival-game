// EMBERWOOD — keyboard and mouse.
// One clear job: turn raw key and pointer events into the game's verbs
// (move, swing, build, eat) and remember the pointer for aiming.

export function createInput(canvas) {
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    clicked: false, // set for one frame when the mouse is pressed
    pressedKeys: new Set(), // keys pressed this frame (edge-triggered)
  };

  const keyMap = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };

  window.addEventListener('keydown', (e) => {
    const dir = keyMap[e.code];
    if (dir) {
      input[dir] = true;
      e.preventDefault();
    }
    if (!e.repeat) input.pressedKeys.add(e.code);
    if (e.code === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    const dir = keyMap[e.code];
    if (dir) input[dir] = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    input.mouseDown = true;
    input.clicked = true;
    e.preventDefault();
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  // Keep the page from scrolling when the game has the focus.
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}

// Call at the end of each frame: one-frame edges clear themselves.
export function endFrame(input) {
  input.clicked = false;
  input.pressedKeys.clear();
}

export function justPressed(input, code) {
  return input.pressedKeys.has(code);
}
