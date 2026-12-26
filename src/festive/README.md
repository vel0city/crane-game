# Christmas scenery and sound

Everything here is made in code: shapes from Three.js geometry, textures drawn on
a canvas, and sound synthesised with Web Audio. There are no image, model, font or
audio files.

`npm run dev`, then open `/festive.html` to look around the scene and try each sound.

## How the game uses it

| File | What it connects |
| --- | --- |
| `src/content/scenery.js` | `createFestiveScene({ scene, cabinet, title, snowCount })` adds the village, cabinet trim, snow and all the lights. It scales itself to `cabinet`. |
| `src/content/sound.js` | `connectGameSound()` plays music and effects from the `crane:*` events and adds the mute button. |

The mute choice (button or M key) is remembered. Browsers block sound until the
first click or key press, so music starts then. Twinkling, confetti and the star
stay still for people whose system asks for reduced motion.

## Guesses, easy to change

| Guess | Where |
| --- | --- |
| The sign says "SANTA CLAWS" | `title` in `scene.js` |
| Amount of snow | `snowCount` in `scene.js` |
| Music and effect volume | top of `audio.js` |
| Song list and tempo | `tunes.js` |
| Which sound plays when | `game-sound.js` |

## Credits

The arrangements were written for this game. The melodies are in the public domain:

- *Jingle Bells*, James Lord Pierpont, 1857
- *Deck the Halls*, traditional Welsh melody, 16th century
- *We Wish You a Merry Christmas*, traditional English carol
