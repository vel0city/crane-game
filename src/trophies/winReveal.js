// Plays the reveal whenever the game reports a win.
import { getTrophy, playReveal } from './index.js';

const AUTO_CLOSE_MS = 3000; // GUESS: long enough to laugh, short enough for a timed round

let queue = Promise.resolve();
addEventListener('crane:win', ({ detail }) => {
  const trophy = getTrophy(detail.trophyId);
  if (trophy) queue = queue.then(() => playReveal(trophy, { autoCloseMs: AUTO_CLOSE_MS }));
});
