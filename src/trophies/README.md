# Trophies

Eight prizes for the crane, drawn entirely in code. There are no downloaded
models, images or fonts, so nothing here needs a licence notice.

Run `npm run dev` and open `/trophies.html` to turn them around, see their grab
shapes and play the win reveal.

| Trophy | Difficulty | Points | Weight |
| --- | --- | --- | --- |
| The Cable Management Award | 1 | 100 | 0.5 kg |
| Caffeine Blitzen | 2 | 200 | 0.7 kg |
| The Lag Snail | 2 | 200 | 1.1 kg |
| Senior Rubber Duck | 3 | 300 | 1.3 kg |
| Rage Quit Gingerbread | 3 | 300 | 1.4 kg |
| Blue Screen of Deck the Halls | 3 | 300 | 1.7 kg |
| The Financed GPU | 4 | 500 | 2.6 kg |
| The 404 Cup | 5 | 1000 | 3.8 kg |

`difficulty` sets the points, the rarity and how centred a grab has to be
(`grip`, easy mode only). In hard mode the weight decides how fast a prize works
itself loose, so prizes worth more points weigh more. Those numbers, and the weights, are first guesses. Search for `GUESS`
to find them.

## Add one

Write a function in `models.js` that returns a `THREE.Group`, with Y up and the
front facing +Z, and add an entry to `MODELS` with rough colliders in the same
space. `index.js` centres both, measures the size and merges the meshes. Keep the
longest side between 0.5 and 0.9. `npm test` checks the size, the colliders and
the triangle count.

## Win reveal

`playReveal(trophy, { container, autoCloseMs, player, onStage })` returns a
promise that resolves when it closes. `onStage` is called with `drop`, `land`,
`open` and `show`, for sound. `winReveal.js` plays it on every `crane:win`.
