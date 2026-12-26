// Keyboard, on-screen buttons and controllers. `right` and `forward` go from
// -1 to 1 as the player sees them on screen.
import { createGamepad, describePad } from './gamepad.js';

const KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function createInput({ onDrop, onView }) {
  const held = new Map(); // what is pressed -> direction
  const typing = (e) => e.target.closest?.('input, textarea, select, [contenteditable]');

  addEventListener('keydown', (e) => {
    if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (KEYS[e.code]) {
      held.set(e.code, KEYS[e.code]);
      e.preventDefault();
    } else if (e.code === 'Space' && !e.target.closest?.('button, a')) {
      e.preventDefault();
      if (!e.repeat) onDrop();
    } else if (e.code === 'KeyC' && !e.repeat) {
      onView();
    }
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => held.clear());

  for (const button of document.querySelectorAll('[data-move]')) {
    const release = (e) => {
      held.delete(e.pointerId);
      button.classList.remove('held');
    };
    button.addEventListener('pointerdown', (e) => {
      button.setPointerCapture(e.pointerId);
      held.set(e.pointerId, button.dataset.move);
      button.classList.add('held');
    });
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  const click = (id, action) => {
    const button = document.getElementById(id);
    button.addEventListener('click', () => {
      action();
      button.blur(); // so Space drops the claw instead of pressing it again
    });
  };
  click('drop', onDrop);
  click('view', onView);

  const help = document.getElementById('help');
  const keyboardHelp = help.textContent;
  const pollGamepad = createGamepad({
    onChange: (pad) => (help.textContent = pad ? describePad(pad) : keyboardHelp),
  });

  return {
    /** Call once per frame. */
    read() {
      const on = (d) => ([...held.values()].includes(d) ? 1 : 0);
      const pad = pollGamepad();
      const clamp = (v) => Math.max(-1, Math.min(1, v));
      return {
        right: clamp(on('right') - on('left') + pad.right),
        forward: clamp(on('up') - on('down') + pad.forward),
      };
    },
  };
}
