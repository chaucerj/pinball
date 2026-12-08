// Keyboard and mouse input mapped to plain state the game loop reads:
// left/right flipper holds, plunger charge hold, and one-shot actions
// (start, pause, mute). Mouse: hold the left or right half of the canvas
// for that flipper, hold the plunger corner to charge.

export const ACT = { START: 1, PAUSE: 2, MUTE: 4 };

export function createInput(canvas) {
  const state = {
    left: false, right: false, plunger: false,
    actions: 0, mouseX: -1, mouseDown: false,
  };
  const down = new Set();

  function syncKeys() {
    state.left = down.has('ArrowLeft') || down.has('KeyZ');
    state.right = down.has('ArrowRight') || down.has('Slash');
    state.plunger = down.has('ArrowDown') || down.has('KeyS');
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    down.add(e.code);
    if (e.code === 'Enter' || e.code === 'Space') state.actions |= ACT.START;
    if (e.code === 'KeyP') state.actions |= ACT.PAUSE;
    if (e.code === 'KeyM') state.actions |= ACT.MUTE;
    syncKeys();
  });
  window.addEventListener('keyup', (e) => {
    down.delete(e.code);
    syncKeys();
  });

  function mousePos(e) {
    const rect = canvas.getBoundingClientRect();
    return ((e.clientX - rect.left) / rect.width) * canvas.width;
  }
  canvas.addEventListener('pointerdown', (e) => {
    state.mouseDown = true;
    state.mouseX = mousePos(e);
    state.actions |= ACT.START;
    applyMouse();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!state.mouseDown) return;
    state.mouseX = mousePos(e);
    applyMouse();
  });
  window.addEventListener('pointerup', () => {
    state.mouseDown = false;
    state.left = state.right = state.plunger = false;
    syncKeys();
  });

  function applyMouse() {
    if (!state.mouseDown) return;
    // The shooter-lane strip on the table charges the plunger.
    if (state.mouseX > 860 && state.mouseX < 905) {
      state.plunger = true;
      return;
    }
    state.left = state.mouseX < 640;
    state.right = state.mouseX >= 640;
  }

  return {
    state,
    takeActions() {
      const a = state.actions;
      state.actions = 0;
      return a;
    },
  };
}
