// Xbox and other controllers, arcade sticks and joysticks.
//
// Browsers give most controllers the same "standard" layout, whatever the
// brand. Anything they don't recognise is read as a plain joystick: the first
// two axes and the hat move, button 1 (the trigger) drops, button 2 is the view.
const STANDARD = { drop: [0, 7], view: [3], mute: [9] }; // A or right trigger, Y, Menu
const JOYSTICK = { drop: [0], view: [1], mute: [] };
const DPAD = { up: 12, down: 13, left: 14, right: 15 };

const DEAD_ZONE = 0.2; // worn sticks don't rest exactly in the middle

const isDown = (button) => !!button && (button.pressed || button.value > 0.5);

// 0 inside the dead zone, then rising smoothly to 1 at the edge.
function stick(x = 0, y = 0) {
  const length = Math.hypot(x, y);
  if (length < DEAD_ZONE) return { right: 0, forward: 0 };
  const scale = Math.min(1, (length - DEAD_ZONE) / (1 - DEAD_ZONE)) / length;
  return { right: x * scale, forward: -y * scale };
}

// Browsers squeeze a joystick's hat into axis 9: -1 is up, then clockwise in
// steps of 2/7. Any value between the steps means it is not being pushed.
function hat(value = 0) {
  const step = (value + 1) * 3.5;
  const nearest = Math.round(step);
  if (nearest < 0 || nearest > 7 || Math.abs(step - nearest) > 0.1) return { right: 0, forward: 0 };
  const angle = (nearest * Math.PI) / 4;
  return { right: Math.round(Math.sin(angle)), forward: Math.round(Math.cos(angle)) };
}

function readPad({ mapping, axes, buttons }) {
  const standard = mapping === 'standard';
  const on = (direction) => (isDown(buttons[DPAD[direction]]) ? 1 : 0);
  const moves = standard
    ? [
        stick(axes[0], axes[1]),
        stick(axes[2], axes[3]),
        { right: on('right') - on('left'), forward: on('up') - on('down') },
      ]
    : [stick(axes[0], axes[1]), hat(axes[9])];
  const layout = standard ? STANDARD : JOYSTICK;
  const held = Object.keys(layout).filter((action) => layout[action].some((i) => isDown(buttons[i])));
  return { moves, held };
}

const furthest = (moves) =>
  moves.reduce((a, b) => (Math.hypot(b.right, b.forward) > Math.hypot(a.right, a.forward) ? b : a), {
    right: 0,
    forward: 0,
  });

/** The help line for a controller, using the names printed on its buttons. */
export function describePad({ id, mapping }) {
  if (mapping !== 'standard') return 'Stick to move · Button 1 to drop · Button 2 to change view';
  let [drop, view, mute] = ['A', 'Y', 'Menu'];
  if (/054c|playstation|dualshock|dualsense/i.test(id)) [drop, view, mute] = ['✕', '△', 'Options'];
  else if (/057e|nintendo|joy-con/i.test(id)) [drop, view, mute] = ['B', 'X', '+']; // same places, other letters
  return `Stick or D-pad to move · ${drop} to drop · ${view} to change view · ${mute} to mute`;
}

/**
 * Turns snapshots from navigator.getGamepads() into moves and button presses.
 * Every connected controller works, and they act as one: Steam and similar
 * tools can show a single controller twice, which must not press twice.
 */
export function createPadReader() {
  const waking = new Map(); // controller -> buttons held since it appeared
  let before = new Set();

  return function read(pads) {
    const connected = [...pads].filter((pad) => pad?.connected);
    for (const index of waking.keys()) {
      if (!connected.some((pad) => pad.index === index)) waking.delete(index);
    }
    const moves = [];
    const now = new Set();
    for (const pad of connected) {
      const { moves: padMoves, held } = readPad(pad);
      // Browsers hide a controller until a button is pressed. That press only
      // wakes it up, and doesn't drop the claw.
      const ignored = waking.has(pad.index) ? waking.get(pad.index).filter((a) => held.includes(a)) : held;
      waking.set(pad.index, ignored);
      moves.push(...padMoves);
      held.filter((action) => !ignored.includes(action)).forEach((action) => now.add(action));
    }
    const pressed = [...now].filter((action) => !before.has(action));
    before = now;
    return { ...furthest(moves), pressed, pad: connected[0] ?? null };
  };
}

// A button press is sent on as its keyboard shortcut, so everything that
// listens for keys (the game, the mute button, the win reveal) follows it.
const KEYS = {
  drop: { code: 'Space', key: ' ' },
  view: { code: 'KeyC', key: 'c' },
  mute: { code: 'KeyM', key: 'm' },
};

/** Call the result once per frame. Returns where the stick points. */
export function createGamepad({ onChange }) {
  const still = { right: 0, forward: 0 };
  const read = createPadReader();
  let shown = null;

  return function poll() {
    let pads = [];
    try {
      pads = navigator.getGamepads?.() ?? [];
    } catch {
      // Controllers are blocked on this page. The other controls still work.
    }
    const { right, forward, pressed, pad } = read(pads);
    const id = pad && `${pad.index} ${pad.id}`;
    if (id !== shown) {
      shown = id;
      onChange(pad);
    }
    // Like the keyboard, a controller only plays in the window in front.
    if (!document.hasFocus()) return still;
    for (const action of pressed) {
      for (const type of ['keydown', 'keyup']) {
        document.body.dispatchEvent(new KeyboardEvent(type, { ...KEYS[action], bubbles: true, cancelable: true }));
      }
    }
    // The win reveal covers the game, so the claw waits.
    return document.querySelector('[aria-modal="true"]') ? still : { right, forward };
  };
}
