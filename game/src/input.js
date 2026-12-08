// Keyboard and mouse, read once per frame. Movement is a held state; shooting,
// passing, pausing, restarting, muting and confirming are edges: each is true
// for exactly the one frame after the press, then main.js clears it.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';

const MOVE_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const keys = new Set();
  const edges = new Set();
  const mouse = { x: 0, y: 0, movedAt: 0, click: null };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space') edges.add('shoot');
    if (event.code === 'KeyP' || event.code === 'Escape') edges.add(ACTION_PAUSE);
    if (event.code === 'KeyR') edges.add(ACTION_RESTART);
    if (event.code === 'KeyM') edges.add(ACTION_MUTE);
    if (event.code === 'Enter') edges.add(ACTION_CONFIRM);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPoint(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.movedAt = performance.now();
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = canvasPoint(event);
    mouse.click = p;
    edges.add('pass');
  });

  return {
    // Held movement, normalised, from WASD or the arrow keys.
    axis() {
      let x = 0;
      let y = 0;
      for (const code of keys) {
        const d = MOVE_KEYS[code];
        if (d === undefined) continue;
        x += d[0];
        y += d[1];
      }
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    sprint() {
      return keys.has('ShiftLeft') || keys.has('ShiftRight');
    },
    // Where the mouse is pointing, in canvas pixels, and how fresh that is.
    aim() {
      return { x: mouse.x, y: mouse.y, fresh: performance.now() - mouse.movedAt < 2500 };
    },
    takeEdge(name) {
      if (!edges.has(name)) return false;
      edges.delete(name);
      return true;
    },
    takePass() {
      if (!edges.has('pass')) return null;
      edges.delete('pass');
      const target = mouse.click;
      mouse.click = null;
      return target;
    },
    clearEdges() {
      edges.clear();
      mouse.click = null;
    },
  };
}
