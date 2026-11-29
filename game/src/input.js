// Keyboard and mouse input for both players on one keyboard. Held keys give a
// direction; attack presses are stamped with the frame they happened on and kept
// for a few frames (the input buffer), so a press a moment early still comes out
// the instant the fighter can act. The AI writes the same shape of input object,
// which keeps human and computer fighters on identical rules.
import { INPUT_BUFFER_FRAMES } from './config.js';

export const ACTION_PAUSE = 1;
export const ACTION_CONFIRM = 2;
export const ACTION_MUTE = 4;

const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  light: 'KeyF', heavy: 'KeyG', special: 'KeyH',
};
const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  light: 'Comma', heavy: 'Period', special: 'Slash',
};
const PAUSE_KEYS = new Set(['Escape', 'KeyP']);
const CONFIRM_KEYS = new Set(['Space', 'Enter']);
const MUTE_KEYS = new Set(['KeyM']);

/** One player's per-frame input: held directions plus buffered attack presses. */
export function emptyInput() {
  return {
    left: false, right: false, jump: false, block: false,
    jumpAt: -Infinity, lightAt: -Infinity, heavyAt: -Infinity, specialAt: -Infinity,
  };
}

/** True when a buffered press is still fresh enough to act on. */
export function pressFresh(pressFrame, frame) {
  return frame - pressFrame <= INPUT_BUFFER_FRAMES;
}

export function createInput(canvas) {
  const p1 = emptyInput();
  const p2 = emptyInput();
  let actions = 0;
  let frame = 0;
  let click = null;

  function bind(keys, pad) {
    return {
      down(code) {
        if (code === keys.left) pad.left = true;
        else if (code === keys.right) pad.right = true;
        else if (code === keys.jump) { pad.jump = true; pad.jumpAt = frame; }
        else if (code === keys.block) pad.block = true;
        else if (code === keys.light) pad.lightAt = frame;
        else if (code === keys.heavy) pad.heavyAt = frame;
        else if (code === keys.special) pad.specialAt = frame;
        else return false;
        return true;
      },
      up(code) {
        if (code === keys.left) pad.left = false;
        else if (code === keys.right) pad.right = false;
        else if (code === keys.jump) pad.jump = false;
        else if (code === keys.block) pad.block = false;
        else return false;
        return true;
      },
      release() {
        pad.left = false; pad.right = false; pad.jump = false; pad.block = false;
      },
    };
  }
  const binds = [bind(P1_KEYS, p1), bind(P2_KEYS, p2)];

  window.addEventListener('keydown', (event) => {
    let used = binds[0].down(event.code) || binds[1].down(event.code);
    if (!event.repeat) {
      if (PAUSE_KEYS.has(event.code)) { actions |= ACTION_PAUSE; used = true; }
      else if (CONFIRM_KEYS.has(event.code)) { actions |= ACTION_CONFIRM; used = true; }
      else if (MUTE_KEYS.has(event.code)) { actions |= ACTION_MUTE; used = true; }
    }
    if (used) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    binds[0].up(event.code);
    binds[1].up(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything.
  window.addEventListener('blur', () => {
    binds[0].release();
    binds[1].release();
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: ((event.clientX - rect.left) / rect.width) * 960,
      y: ((event.clientY - rect.top) / rect.height) * 540,
    };
  });

  return {
    p1,
    p2,
    /** Advance the input clock by one simulation frame. */
    tick() { frame += 1; },
    get frame() { return frame; },
    /** One-shot menu actions since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last mouse click in logical 960x540 coordinates, taken once. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
