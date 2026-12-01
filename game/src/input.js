// GRAVITY FLIP — keyboard + mouse input.
// One job: turn raw events into the three game actions (flip, slow, restart)
// with same-frame edge detection.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    flipQueued: false,
    slowHeld: false,
    restartQueued: false,
    startQueued: false,
    anyKey: false,
  };

  function onKeyDown(event) {
    if (event.repeat) return;
    const code = event.code;
    keys.add(code);
    state.anyKey = true;
    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
      state.flipQueued = true;
      state.startQueued = true;
      event.preventDefault();
    }
    if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyS') {
      state.slowHeld = true;
    }
    if (code === 'KeyR' || code === 'Enter') state.restartQueued = true;
  }

  function onKeyUp(event) {
    keys.delete(event.code);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight' || event.code === 'KeyS') {
      state.slowHeld = false;
    }
  }

  function onPointerDown(event) {
    state.anyKey = true;
    if (event.button === 2) {
      state.slowHeld = true;
      return;
    }
    state.flipQueued = true;
    state.startQueued = true;
  }

  function onPointerUp(event) {
    if (event.button === 2) state.slowHeld = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    state,
    /** Edge-triggered flip: true once per press, then cleared. */
    consumeFlip() {
      const v = state.flipQueued;
      state.flipQueued = false;
      return v;
    },
    consumeRestart() {
      const v = state.restartQueued;
      state.restartQueued = false;
      return v;
    },
    consumeStart() {
      const v = state.startQueued;
      state.startQueued = false;
      return v;
    },
    get slowHeld() {
      return state.slowHeld;
    },
  };
}
