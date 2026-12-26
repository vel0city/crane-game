// The easy or hard choice: a button, its shortcut H, and remembering it. At a
// LAN party the host chooses for everyone, so the button is locked.
import { DIFFICULTIES } from './config.js';

const STORE = 'crane-difficulty';
const valid = (value) => (DIFFICULTIES.includes(value) ? value : null);

export function createDifficulty(button) {
  let chosen = null;
  try {
    chosen = valid(localStorage.getItem(STORE));
  } catch {
    // Storage can be blocked. The choice then lasts until the page closes.
  }
  chosen ??= DIFFICULTIES[0];

  const hosted = () => valid(window.craneParty?.difficulty);
  const current = () => hosted() ?? chosen;
  const render = () => {
    button.textContent = current() === 'hard' ? 'Hard mode' : 'Easy mode';
    button.disabled = Boolean(hosted());
    button.title = hosted() ? 'The host picks this for the party' : 'Switch between easy and hard (H)';
  };
  const toggle = () => {
    if (hosted()) return;
    chosen = chosen === 'hard' ? 'easy' : 'hard';
    try {
      localStorage.setItem(STORE, chosen);
    } catch {
      // As above.
    }
    render();
  };

  button.addEventListener('click', () => {
    toggle();
    button.blur(); // so Space drops the claw instead of pressing it again
  });
  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyH' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!e.target.closest?.('input, textarea, select, [contenteditable]')) toggle();
  });
  addEventListener('crane:party', render);
  render();
  return { current };
}
