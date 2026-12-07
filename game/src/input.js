// Pitch Legends — keyboard (and click-to-start) input.
// Each poll returns one frame's intent: a move vector, edge-triggered pass and
// shoot flags, and whether sprint is held. The autopilot in shots.js builds
// the same shape, so the world never knows who is driving.

const MOVE_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function createKeyboard() {
  const down = new Set();
  let passQueued = false;
  let shootQueued = false;
  let anyKey = false;

  function onKeyDown(event) {
    if (event.repeat) return;
    if (MOVE_KEYS[event.code] || event.code === 'Space') event.preventDefault();
    down.add(event.code);
    anyKey = true;
    if (event.code === 'KeyX') passQueued = true;
    if (event.code === 'Space' || event.code === 'KeyZ') shootQueued = true;
  }
  function onKeyUp(event) {
    down.delete(event.code);
  }

  return {
    attach() {
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
    },
    detach() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },
    /** True while any of these codes is held. */
    held(...codes) {
      return codes.some((code) => down.has(code));
    },
    /** True once after any key was pressed (used to leave the title screen). */
    consumeAnyKey() {
      const value = anyKey;
      anyKey = false;
      return value;
    },
    /** One frame's intent; pass/shoot are edges, consumed here. */
    poll() {
      let mx = 0;
      let my = 0;
      for (const code of down) {
        const dir = MOVE_KEYS[code];
        if (dir) {
          mx += dir[0];
          my += dir[1];
        }
      }
      const len = Math.hypot(mx, my);
      if (len > 0) {
        mx /= len;
        my /= len;
      }
      const intent = {
        mx,
        my,
        pass: passQueued,
        shoot: shootQueued,
        sprint: down.has('ShiftLeft') || down.has('ShiftRight'),
      };
      passQueued = false;
      shootQueued = false;
      return intent;
    },
  };
}

/** An empty intent: nobody is steering this frame. */
export function idleIntent() {
  return { mx: 0, my: 0, pass: false, shoot: false, sprint: false };
}
