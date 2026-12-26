import { createFestiveAudio } from './audio.js';
import { createMuteButton } from './mute-button.js';

/**
 * Plays music and claw sounds for the game, by listening to the crane:* events
 * it sends on window. Returns the audio, for anything else that needs a sound.
 */
export function connectGameSound({ audio = createFestiveAudio(), button } = {}) {
  const abort = new AbortController();
  const on = (type, listener) => window.addEventListener(type, listener, { signal: abort.signal });
  const mute = createMuteButton(audio, button);
  let won = false;

  audio.playMusic();
  // Browsers only allow sound after a click or a key press.
  for (const type of ['pointerdown', 'keydown']) on(type, () => audio.unlock());

  const phases = {
    dropping() {
      won = false;
      audio.motorStop();
      audio.drop();
    },
    closing: audio.grab,
    lifting: audio.lift,
    returning: audio.motorStart,
    releasing() {
      audio.motorStop();
      audio.release();
    },
    ready: audio.motorStop,
  };
  on('crane:phase', ({ detail }) => phases[detail.phase]?.());
  on('crane:move', ({ detail }) => (detail.moving ? audio.motorStart() : audio.motorStop()));
  on('crane:slip', audio.slip);
  on('crane:win', () => {
    won = true;
    audio.win();
  });
  on('crane:attempt', () => {
    if (!won) audio.lose();
  });

  return {
    audio,
    dispose() {
      abort.abort();
      mute.dispose();
      audio.dispose();
    },
  };
}
