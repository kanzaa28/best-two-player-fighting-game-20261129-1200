// input.js — keyboard for both fighters plus mouse clicks on the menu.
// One shared state object: held keys (polled each frame) and pressed edges
// (consumed once per frame). No polling of the DOM from anywhere else.

import { CONTROLS } from './config.js';

const held = new Set();
const pressed = new Set();
const clicks = [];
let anyKeyHandler = null;

export const input = {
  held,
  pressed,
  clicks,
  /** True while the code is held down (either keyboard code or alias). */
  isHeld(code) { return held.has(code); },
  /** True only on the frame the key went down; call once per frame per key. */
  wasPressed(code) {
    if (pressed.has(code)) { pressed.add(`__used:${code}`); return true; }
    return false;
  },
  /** Clear the edge set at the end of each frame. */
  endFrame() { pressed.clear(); },
  onAnyKey(handler) { anyKeyHandler = handler; },
};

function keyDown(event) {
  if (event.repeat) return;
  held.add(event.code);
  pressed.add(event.code);
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  if (anyKeyHandler) anyKeyHandler(event.code);
}

function keyUp(event) { held.delete(event.code); }

export function installInput(canvas) {
  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('blur', () => { held.clear(); pressed.clear(); });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    clicks.push({ x, y });
  });
}

/** Read P1's current movement + attack intent from the held/pressed sets. */
export function readFighterInput(player) {
  const c = CONTROLS[player];
  const intent = {
    left: held.has(c.left), right: held.has(c.right),
    jump: pressed.has(c.jump), block: held.has(c.block),
    light: pressed.has(c.light), heavy: pressed.has(c.heavy),
    special: pressed.has(c.special), spin: pressed.has(c.spin), dash: pressed.has(c.dash),
    down: held.has(player === 'p1' ? 'KeyS' : 'ArrowDown'),
    up: held.has(player === 'p1' ? 'KeyW' : 'ArrowUp'),
  };
  return intent;
}

/** Consume a menu key edge (Enter, digits, R, P, M, H, Escape). */
export function menuPressed(code) { return pressed.has(code); }
