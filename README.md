# Crane Game

A Christmas-themed 3D crane game for a holiday LAN party. It runs in the browser:
steer the claw, drop it on a prize, and carry the prize to the chute.

## Run it

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
npm install
npm run dev
```

Open the address it prints. The "Network" address works for other people on the same network.

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the game and reloads as you edit |
| `npm run build` | Builds the finished game into `dist/` |
| `npm run preview` | Serves the built game |
| `npm test` | Plays grabs without graphics and checks the results |

## Play

| Action | Keyboard | Touch | Xbox controller | Other joysticks |
| --- | --- | --- | --- | --- |
| Move the claw | Arrow keys or WASD | Arrow buttons | Either stick or the D-pad | Stick or hat |
| Drop | Space | Drop | A or right trigger | Button 1 (trigger) |
| Switch between front and side view | C | View | Y | Button 2 |
| Mute or unmute | M | Speaker button | Menu | |

Plug in or pair a controller and press any button to wake it up. The help line at the bottom
then shows its buttons. PlayStation, Switch and most other controllers use the same places as
the Xbox one. The further you push the stick, the faster the claw moves.

Switch between hard and easy with the button above View, or H:

- **Hard** is the default. A soft light shows roughly where the claw will land. Every grab
  is randomly strong or weak, and the claw shakes on the way back, so a prize can work itself
  loose. A grab aimed at the middle of a prize holds best. Prizes worth more points are
  heavier, swing more and fall sooner.
- **Easy** shows a pink ring under the claw. A centred grab always holds, and an off-centre
  one can slip on the way to the chute.

At a LAN party the host picks one for everyone.

## Change things

| To change | Edit |
| --- | --- |
| How hard each mode is | `GRIP` (easy) and `HARD` in `src/config.js` |
| The trophies | `src/trophies/models.js` ([how they work](src/trophies/README.md)) |
| Which prizes are in the machine | `src/content/prizes.js` (the format is described at the top) |
| The scenery around the cabinet | `src/content/scenery.js` |
| Music, claw sounds and the mute button | `src/content/sound.js` |
| The Christmas look and sound itself | `src/festive/` (see its [README](src/festive/README.md)) |
| Controller buttons and stick dead zone | `src/gamepad.js` |
| Cabinet size, claw speed, grip, number of prizes | `src/config.js` |

`src/sim/` holds the rules and physics and has no graphics in it. `src/view/` draws them.

### Events for add-ons

The game fires these on `window`, with the listed fields in `event.detail`:

| Event | Detail | When |
| --- | --- | --- |
| `crane:move` | `moving` | The claw starts or stops moving sideways |
| `crane:phase` | `phase` | `ready`, `dropping`, `closing`, `lifting`, `returning` or `releasing` begins |
| `crane:grab` | `trophyId` | A prize is picked up |
| `crane:slip` | `trophyId` | A prize falls out of the claw |
| `crane:win` | `trophyId`, `trophyName`, `points` | A prize lands in the chute |
| `crane:attempt` | none | A try is over, win or miss |

If `window.craneParty` is set, new drops are ignored while `window.craneParty.canPlay` is false, and
`window.craneParty.difficulty` (`hard` or `easy`) replaces the player's choice.

## Play online

The single-player game is only static files, so it needs no server of its own. Every push to
`main` tests it, builds it and publishes it to <https://vel0city.github.io/crane-game/>
([workflow](.github/workflows/pages.yml)). This needs **Settings > Pages > Source** set to
**GitHub Actions** once. LAN party mode is not part of that site, because it needs its server.

## LAN party

One machine runs the server, and everyone else on the same network plays in a browser.

1. `npm install`
2. `npm run build`
3. `npm run party`

The server prints three addresses: one for the players, one for the big scoreboard, and one for the host. Keep the host address to yourself, because it starts and stops games.

If other machines cannot connect, allow Node through the firewall of the machine that runs the server. More in [party/README.md](party/README.md).
