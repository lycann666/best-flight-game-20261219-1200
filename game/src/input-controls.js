// Keyboard and mouse flight controls.
// One job: turn keys and drags into pitch / roll / throttle axes and
// one-shot toggles (gear, flaps, pause, help, mute, restart).

import { clamp } from './config.js';

export function createInput(canvas) {
  const keys = new Set();
  const pressedOnce = new Set();
  let drag = null; // {x, y} while the mouse steers the aircraft
  let clickPoint = null;

  const GAME_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];

  window.addEventListener('keydown', (event) => {
    if (GAME_KEYS.includes(event.code)) event.preventDefault();
    if (!event.repeat) pressedOnce.add(event.code);
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    drag = { startX: x, startY: y, x, y, moved: false };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const rect = canvas.getBoundingClientRect();
    drag.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    drag.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    if (Math.hypot(drag.x - drag.startX, drag.y - drag.startY) > 7) drag.moved = true;
  });
  canvas.addEventListener('pointerup', () => {
    if (drag && !drag.moved) clickPoint = { x: drag.x, y: drag.y };
    drag = null;
  });

  const down = (...codes) => codes.some((c) => keys.has(c));

  return {
    // Continuous axes for the flight model, keyboard or mouse drag.
    axes() {
      let pitch = (down('ArrowUp', 'KeyI') ? 1 : 0) - (down('ArrowDown', 'KeyK') ? 1 : 0);
      let roll = (down('ArrowRight', 'KeyD') ? 1 : 0) - (down('ArrowLeft', 'KeyA') ? 1 : 0);
      if (drag && drag.moved) {
        roll = clamp((drag.x - drag.startX) / 150, -1, 1);
        pitch = clamp((drag.startY - drag.y) / 130, -1, 1);
      }
      return {
        pitchAxis: pitch,
        rollAxis: roll,
        throttleAxis: (down('KeyW', 'ShiftLeft', 'ShiftRight') ? 1 : 0)
          - (down('KeyS', 'ControlLeft', 'ControlRight') ? 1 : 0),
        brakes: down('KeyB', 'Space'),
      };
    },
    // True once per physical press, for toggles.
    consumePress(code) {
      if (!pressedOnce.has(code)) return false;
      pressedOnce.delete(code);
      return true;
    },
    consumeClick() {
      const point = clickPoint;
      clickPoint = null;
      return point;
    },
    anyKeyPressed() {
      return pressedOnce.size > 0;
    },
  };
}

export const CONTROL_HELP = [
  ['W / S', 'Throttle up / down'],
  ['↑ ↓ or drag', 'Pitch — climb / descend'],
  ['← →  A / D', 'Bank and turn'],
  ['G', 'Landing gear'],
  ['F', 'Flaps (slow, floaty)'],
  ['B / Space', 'Wheel brakes'],
  ['P', 'Pause'],
  ['H', 'Help overlay'],
  ['M', 'Mute sound'],
  ['R', 'Restart sortie'],
];
