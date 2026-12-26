# LAN party mode

A small server with no dependencies. It serves the built game and one scoreboard that updates live in every browser.

    node party/server.mjs [--port 8080] [--game dist] [--data party/data]

If the game has not been built, players get a stand-in page with a "Grab a trophy" button, so the party can be tried without the crane.

## How a party runs

1. Players open the players' address, type a name, and can practice. Practice does not score.
2. The host opens the host address, picks a kind of game, and presses Start. A 10-second countdown lets practice grabs finish.
   - **Timed round:** everyone plays at once, each on their own crane, for 3 minutes.
   - **Turns:** one player at a time, 3 grabs or 60 seconds each. A player who has closed the page is skipped.
   - **Claw:** hard or easy, the same for everyone, in practice too. It starts as hard.
3. The highest score wins. "Tonight" adds up all the games.

A trophy that lands up to 10 seconds after time runs out still counts. Scores are saved in `party/data/party.json`. After a restart the scores are back, but a running game has to be started again.

Each browser reports its own wins, so a player who opens the developer tools can cheat.

## How the game reports a win

The game and the party code meet only in `window` events. The server adds `client.js` to the page, so the game has nothing to load and still works alone.

The game sends:

| Event | `detail` | When |
| --- | --- | --- |
| `crane:win` | `{ trophyId, trophyName, points }` | Once for each trophy that lands in the chute. `points` is 0 to 1000, and 1 if left out. |
| `crane:attempt` | none | Once when a grab ends, win or miss. |

```js
window.dispatchEvent(new CustomEvent('crane:win', {
  detail: { trophyId: 'rubber-duck', trophyName: 'Golden Rubber Duck', points: 2 },
}));
window.dispatchEvent(new CustomEvent('crane:attempt'));
```

The game receives `crane:party`, with `{ canPlay, difficulty }` as `detail`, whenever either changes. The latest value is also in `window.craneParty`. While `canPlay` is false the game ignores new drops, and a drop already in progress finishes. `difficulty` is `hard` or `easy`, picked by the host, and replaces the player's own choice. If `window.craneParty` is undefined, no party is running and the game is always playable.
