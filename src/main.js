import RAPIER from '@dimforge/rapier3d-compat';
import { PRIZES } from './content/prizes.js';
import './content/sound.js';
import { createDifficulty } from './difficulty.js';
import { createInput } from './input.js';
import { STEP, Simulation } from './sim/Simulation.js';
import './trophies/winReveal.js';
import { GameView } from './view/GameView.js';

await RAPIER.init();

const $ = (id) => document.getElementById(id);
const sim = new Simulation(RAPIER, PRIZES, { seed: Date.now() });
const difficulty = createDifficulty($('difficulty'));
const view = new GameView($('game'), sim);

// LAN party mode sets window.craneParty. Without it the game is solo.
const canPlay = () => window.craneParty?.canPlay ?? true;

let dropRequested = false;
const input = createInput({
  onDrop: () => {
    if (sim.phase === 'ready' && canPlay()) dropRequested = true;
  },
  onView: () => view.nextView(),
});

const score = { prizes: 0, points: 0, tries: 0 };
let wonThisTry = false;
let messageTimer;
function say(text) {
  $('message').textContent = text;
  $('message').classList.add('show');
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => $('message').classList.remove('show'), 2600);
}
const nameOf = (id) => PRIZES.find((p) => p.id === id)?.name ?? 'prize';

function updateHud() {
  for (const key in score) $(key).textContent = score[key];
  $('drop').disabled = sim.phase !== 'ready' || !canPlay();
}

// Every simulation event is also fired on window as `crane:<type>`, which is
// how sound, the scoreboard and other add-ons follow the game.
function handle({ type, ...detail }) {
  if (type === 'win') {
    score.prizes++;
    score.points += detail.points;
    wonThisTry = true;
    view.scenery.celebrate();
    say(`You won: ${detail.trophyName}!`);
  } else if (type === 'slip') {
    say(`The ${nameOf(detail.trophyId)} slipped!`);
  } else if (type === 'attempt') {
    score.tries++;
    if (!wonThisTry) say('No prize this time. Try again!');
    wonThisTry = false;
  }
  dispatchEvent(new CustomEvent(`crane:${type}`, { detail }));
}

let last = performance.now();
let owed = 0;
function frame(now) {
  // A change made during a grab waits until it is over.
  if (sim.phase === 'ready') sim.difficulty = difficulty.current();
  const dt = Math.min((now - last) / 1000, 0.1); // a hidden tab doesn't catch up
  last = now;
  owed += dt;
  while (owed >= STEP) {
    owed -= STEP;
    const { right, forward } = input.read();
    view.remember();
    sim.step({ ...view.toCabinet(right, forward), drop: dropRequested });
    dropRequested = false;
    sim.takeEvents().forEach(handle);
  }
  updateHud();
  view.render(dt, now / 1000, owed / STEP);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (import.meta.env.DEV) window.crane = { sim, view }; // for poking at in dev
