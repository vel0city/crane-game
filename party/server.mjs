// LAN party server: serves the game and one shared scoreboard. Needs only Node.
//   node party/server.mjs [--port 8080] [--game dist]
import { createServer } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { readFile, realpath, stat } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { Party, PartyError } from './game.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const { values: args } = parseArgs({
  options: {
    port: { type: 'string', default: process.env.PORT ?? '8080' },
    game: { type: 'string', default: join(here, '..', 'dist') },
    data: { type: 'string', default: join(here, 'data') },
  },
});
const gameDir = resolve(args.game);
const publicDir = join(here, 'public');
const saveFile = join(resolve(args.data), 'party.json');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.hdr': 'image/vnd.radiance',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
};

// ---- state, kept on disk so a restart does not lose the evening ----

let saved = null;
if (existsSync(saveFile)) {
  try {
    saved = JSON.parse(readFileSync(saveFile, 'utf8'));
  } catch (error) {
    console.error(`Could not read ${saveFile} (${error.message}). Move it away to start fresh.`);
    process.exit(1);
  }
}
const hostKey = saved?.hostKey ?? randomBytes(6).toString('hex');
const party = new Party({ saved });
let lastSaved = '';

function save() {
  const json = JSON.stringify({ hostKey, ...party.toSave() });
  if (json === lastSaved) return;
  try {
    mkdirSync(dirname(saveFile), { recursive: true });
    writeFileSync(`${saveFile}.tmp`, json);
    renameSync(`${saveFile}.tmp`, saveFile);
    lastSaved = json;
  } catch (error) {
    console.error(`Could not save the scores: ${error.message}`);
  }
}

// ---- live updates ----

const streams = new Set();
const lanAddresses = () =>
  Object.values(networkInterfaces())
    .flat()
    .filter((a) => a.family === 'IPv4' && !a.internal)
    .map((a) => `http://${a.address}:${args.port}/`);

const message = () => `data: ${JSON.stringify({ ...party.view(), joinUrls: lanAddresses() })}\n\n`;

function changed() {
  save();
  const text = message();
  for (const res of streams) res.write(text);
}

setInterval(() => party.tick() && changed(), 200);
setInterval(() => streams.forEach((res) => res.write(': still here\n\n')), 15_000);

function openStream(req, res, url) {
  const token = url.searchParams.get('token');
  const player = token ? party.players.find((p) => p.token === token) : null;
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
  streams.add(res);
  if (player) player.connections += 1;
  if (player?.connections === 1) changed();
  else res.write(message());
  res.on('close', () => {
    streams.delete(res);
    if (player && --player.connections === 0) changed();
  });
}

// ---- requests ----

function sendJson(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  // Browsers cannot send this type to another site without asking first, so
  // other web pages open on a player's machine cannot post here.
  if (!req.headers['content-type']?.startsWith('application/json')) throw new PartyError('Send JSON.', 415);
  let text = '';
  for await (const chunk of req.setEncoding('utf8')) {
    text += chunk;
    if (text.length > 10_000) throw new PartyError('Too much data.', 413);
  }
  try {
    return Object(JSON.parse(text || '{}'));
  } catch {
    throw new PartyError('That is not valid JSON.');
  }
}

function checkHost(req) {
  const given = Buffer.from(String(req.headers['x-host-key'] ?? ''));
  const wanted = Buffer.from(hostKey);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted))
    throw new PartyError('Only the host can do that. Use the host link printed by the server.', 403);
}

const actions = {
  join: (body) => {
    const { id, token, name } = party.join(body.name);
    return { id, token, name };
  },
  win: (body, token) => ({ counted: party.win(token, body) }),
  attempt: (body, token) => party.attempt(token),
};

const hostActions = {
  settings: (body) => party.configure(body),
  start: () => party.start(),
  stop: () => party.stop(),
  skip: () => party.skip(),
  lobby: () => party.lobby(),
  remove: (body) => party.remove(body.id),
  clear: () => party.clear(),
};

async function api(req, res, path) {
  const isHost = path.startsWith('host/');
  const table = isHost ? hostActions : actions;
  const name = isHost ? path.slice(5) : path;
  if (!Object.hasOwn(table, name)) throw new PartyError('No such address.', 404);
  if (req.method !== 'POST') throw new PartyError('Use POST.', 405);
  if (isHost) checkHost(req);
  const result = table[name](await readBody(req), req.headers['x-player-token']);
  changed();
  sendJson(res, 200, result ?? { ok: true });
}

async function sendFile(res, root, path, { inject = false } = {}) {
  let file;
  try {
    const realRoot = await realpath(root);
    file = await realpath(join(realRoot, path));
    if (file !== realRoot && !file.startsWith(realRoot + sep)) return false;
    if ((await stat(file)).isDirectory()) file = await realpath(join(file, 'index.html'));
  } catch {
    return false;
  }
  let body = await readFile(file);
  const type = TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream';
  // The game itself carries no party code: the page gets it only from this server.
  if (inject && type.startsWith('text/html'))
    body = body.toString().replace(/<\/head>|<body|$/i, (tag) => `<script src="/party/client.js"></script>${tag}`);
  res.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache' });
  res.end(body);
  return true;
}

async function handle(req, res) {
  const url = new URL(req.url, 'http://party');
  const path = decodeURIComponent(url.pathname);
  if (path.includes('\0')) throw new PartyError('Bad address.');
  if (path === '/party/api/events') return openStream(req, res, url);
  if (path.startsWith('/party/api/')) return api(req, res, path.slice('/party/api/'.length));
  if (req.method !== 'GET' && req.method !== 'HEAD') throw new PartyError('Use GET.', 405);
  if (path === '/party') return res.writeHead(302, { location: '/party/' }).end();
  if (path.startsWith('/party/')) {
    if (await sendFile(res, publicDir, path.slice('/party/'.length))) return;
  } else {
    if (await sendFile(res, gameDir, path, { inject: true })) return;
    // No built game yet: offer the stand-in, so the party can still be tried out.
    if (path === '/') return res.writeHead(302, { location: '/party/demo.html', 'cache-control': 'no-store' }).end();
  }
  throw new PartyError('Not found.', 404);
}

const server = createServer((req, res) => {
  handle(req, res).catch((error) => {
    const status = error instanceof PartyError ? error.status : error instanceof URIError ? 400 : 500;
    if (status === 500) console.error(error);
    if (res.headersSent) res.end();
    else sendJson(res, status, { error: status === 500 ? 'The server had a problem.' : error.message });
  });
});

server.on('error', (error) => {
  console.error(
    error.code === 'EADDRINUSE' ? `Port ${args.port} is in use. Try: node party/server.mjs --port 8081` : error.message,
  );
  process.exit(1);
});

server.listen(Number(args.port), '0.0.0.0', () => {
  const players = lanAddresses();
  console.log('\nLAN party server is running.\n');
  console.log(`  Players open:     ${players.join('  or  ') || `http://localhost:${args.port}/ (no network found)`}`);
  console.log(`  Big scoreboard:   ${players[0] ?? `http://localhost:${args.port}/`}party/`);
  console.log(`  You, as the host: http://localhost:${args.port}/party/#host=${hostKey}\n`);
  if (!existsSync(join(gameDir, 'index.html')))
    console.log(`No built game in ${gameDir}, so players get a stand-in page for now.\n`);
});
