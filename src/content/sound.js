// SWAP ME: music, claw sounds and the mute button. The game imports this file
// once, and everything else happens through the crane:* events on window.
import { connectGameSound } from '../festive/game-sound.js';

export const { audio } = connectGameSound({
  // Under the score box. The LAN party panel has the top right corner.
  button: { style: { top: '76px', left: '16px', right: 'auto' } },
});
