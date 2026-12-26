# Crane Game

A Christmas-themed 3D crane game for a holiday LAN party. It runs in the browser.

## LAN party

One machine runs the server, and everyone else on the same network plays in a browser.

1. `npm install`
2. `npm run build`
3. `npm run party`

The server prints three addresses: one for the players, one for the big scoreboard, and one for the host. Keep the host address to yourself, because it starts and stops games.

If other machines cannot connect, allow Node through the firewall of the machine that runs the server. More in [party/README.md](party/README.md).
