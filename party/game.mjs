// The rules of LAN party mode. No network or timers here: the server calls
// tick() regularly, and tests pass in their own clock.
import { randomBytes } from 'node:crypto';

// Longer than one whole grab, which takes up to 8 seconds from drop to chute.
// The countdown lasts this long so that no practice grab lands in the game, and
// a grab under way when time runs out still counts if it lands this soon after.
const GRAB_MS = 10_000;
const MAX_PLAYERS = 64;

const DEFAULTS = { mode: 'round', difficulty: 'hard', roundSeconds: 180, turnSeconds: 60, attempts: 3, laps: 1 };
const LIMITS = { roundSeconds: [10, 3600], turnSeconds: [10, 600], attempts: [1, 20], laps: [1, 20] };

export class PartyError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const cleanText = (value, max) =>
  [...String(value ?? '').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').trim()].slice(0, max).join('').trim();

export class Party {
  constructor({ now = Date.now, saved } = {}) {
    this.now = now;
    this.settings = { ...DEFAULTS, ...saved?.settings };
    this.players = (saved?.players ?? []).map((p) => ({ ...p, connections: 0, graceUntil: 0, seen: new Set() }));
    this.wins = saved?.wins ?? [];
    // A game cut off by a restart cannot resume, but its scores are kept.
    this.phase = saved?.phase === 'finished' ? 'finished' : 'lobby';
    this.endsAt = 0;
    this.queue = [];
    this.current = null;
    this.attemptsLeft = 0;
  }

  // ---- players ----

  join(rawName) {
    const name = cleanText(rawName, 20);
    if (!name) throw new PartyError('Type a name first.');
    if (this.players.some((p) => p.name.toLowerCase() === name.toLowerCase()))
      throw new PartyError(`"${name}" is taken. Pick another name.`, 409);
    if (this.players.length >= MAX_PLAYERS) throw new PartyError('The party is full.', 409);
    const player = {
      id: randomBytes(6).toString('hex'),
      token: randomBytes(16).toString('hex'),
      name,
      score: 0,
      total: 0,
      connections: 0,
      graceUntil: 0,
      seen: new Set(),
    };
    this.players.push(player);
    // Latecomers get the turns that are left in the game: one, at the end.
    if (this.phase !== 'lobby' && this.phase !== 'finished' && this.settings.mode === 'turns') this.queue.push(player.id);
    return player;
  }

  byToken(token) {
    const player = token && this.players.find((p) => p.token === token);
    if (!player) throw new PartyError('Join the party first.', 401);
    return player;
  }

  // ---- reports from the game ----

  // Returns true if the trophy scored. `id` makes a resent report harmless.
  win(token, { id, trophyId, trophyName, points = 1 } = {}) {
    const player = this.byToken(token);
    this.tick();
    if (typeof points !== 'number' || !Number.isFinite(points) || points < 0 || points > 1000)
      throw new PartyError('points must be a number from 0 to 1000.');
    const name = cleanText(trophyName, 60) || cleanText(trophyId, 60);
    if (!name) throw new PartyError('trophyId or trophyName is required.');
    if (!this.isActive(player) && this.now() >= player.graceUntil) return false;
    if (id !== undefined) {
      if (player.seen.has(String(id))) return true;
      player.seen.add(String(id));
    }
    player.score += points;
    player.total += points;
    this.wins.unshift({ player: player.name, trophyId: cleanText(trophyId, 60), trophyName: name, points, at: this.now() });
    this.wins.length = Math.min(this.wins.length, 20);
    return true;
  }

  attempt(token) {
    const player = this.byToken(token);
    this.tick();
    if (this.phase !== 'playing' || this.current !== player.id) return;
    this.attemptsLeft -= 1;
    if (this.attemptsLeft <= 0) this.nextTurn();
  }

  isActive(player) {
    if (this.phase !== 'playing') return false;
    return this.settings.mode === 'round' || this.current === player.id;
  }

  // ---- host controls ----

  configure(changes = {}) {
    if (this.phase === 'countdown' || this.phase === 'playing')
      throw new PartyError('Stop the game before changing its settings.', 409);
    const next = { ...this.settings };
    if (changes.mode !== undefined) {
      if (!['round', 'turns'].includes(changes.mode)) throw new PartyError('mode must be "round" or "turns".');
      next.mode = changes.mode;
    }
    if (changes.difficulty !== undefined) {
      if (!['easy', 'hard'].includes(changes.difficulty)) throw new PartyError('difficulty must be "easy" or "hard".');
      next.difficulty = changes.difficulty;
    }
    for (const [key, [min, max]] of Object.entries(LIMITS)) {
      if (changes[key] === undefined) continue;
      if (!Number.isInteger(changes[key]) || changes[key] < min || changes[key] > max)
        throw new PartyError(`${key} must be a whole number from ${min} to ${max}.`);
      next[key] = changes[key];
    }
    this.settings = next;
  }

  start() {
    if (this.phase === 'countdown' || this.phase === 'playing') throw new PartyError('A game is already running.', 409);
    if (!this.players.some((p) => p.connections > 0)) throw new PartyError('Nobody has joined yet.', 409);
    for (const p of this.players) {
      p.score = 0;
      p.graceUntil = 0;
      p.seen.clear();
    }
    this.wins = [];
    this.queue = [];
    if (this.settings.mode === 'turns') {
      const ids = this.players.map((p) => p.id);
      for (let lap = 0; lap < this.settings.laps; lap++) this.queue.push(...ids);
    }
    this.phase = 'countdown';
    this.endsAt = this.now() + GRAB_MS;
  }

  stop() {
    if (this.phase === 'countdown') this.phase = 'lobby';
    else if (this.phase === 'playing') this.finish();
  }

  skip() {
    if (this.phase !== 'playing' || this.settings.mode !== 'turns') throw new PartyError('There is no turn to skip.', 409);
    this.nextTurn();
  }

  // Back to free practice. Scores stay up until the next game starts.
  lobby() {
    if (this.phase === 'finished') this.phase = 'lobby';
  }

  remove(id) {
    this.players = this.players.filter((p) => p.id !== id);
    this.queue = this.queue.filter((q) => q !== id);
    if (this.current === id) this.nextTurn();
  }

  clear() {
    this.players = [];
    this.wins = [];
    this.queue = [];
    this.current = null;
    this.phase = 'lobby';
  }

  // ---- clock ----

  // Returns true if the time running out changed anything.
  tick() {
    if ((this.phase !== 'countdown' && this.phase !== 'playing') || this.now() < this.endsAt) return false;
    if (this.phase === 'countdown') {
      this.phase = 'playing';
      if (this.settings.mode === 'turns') this.nextTurn();
      else this.endsAt = this.now() + this.settings.roundSeconds * 1000;
    } else if (this.settings.mode === 'turns') this.nextTurn();
    else this.finish();
    return true;
  }

  nextTurn() {
    this.giveGrace(this.players.filter((p) => p.id === this.current));
    this.current = null;
    while (this.queue.length) {
      const id = this.queue.shift();
      // Someone who has closed the game loses the turn instead of holding everyone up.
      if (!this.players.some((p) => p.id === id && p.connections > 0)) continue;
      this.current = id;
      this.attemptsLeft = this.settings.attempts;
      this.endsAt = this.now() + this.settings.turnSeconds * 1000;
      return;
    }
    this.finish();
  }

  finish() {
    this.giveGrace(this.settings.mode === 'round' ? this.players : this.players.filter((p) => p.id === this.current));
    this.phase = 'finished';
    this.current = null;
    this.queue = [];
  }

  giveGrace(players) {
    for (const p of players) p.graceUntil = this.now() + GRAB_MS;
  }

  // ---- views ----

  // What every browser sees. Tokens stay out of it.
  view() {
    const running = this.phase === 'countdown' || this.phase === 'playing';
    return {
      phase: this.phase,
      settings: this.settings,
      // Time left, not a clock time, because the clocks of the machines may differ.
      remainingMs: running ? Math.max(0, this.endsAt - this.now()) : null,
      current: this.current,
      next: this.queue.find((id) => this.players.some((p) => p.id === id && p.connections > 0)) ?? null,
      attemptsLeft: this.current ? this.attemptsLeft : null,
      players: this.players
        .map(({ id, name, score, total, connections }) => ({ id, name, score, total, online: connections > 0 }))
        .sort((a, b) => b.score - a.score || b.total - a.total),
      wins: this.wins,
    };
  }

  toSave() {
    return {
      phase: this.phase,
      settings: this.settings,
      players: this.players.map(({ id, token, name, score, total }) => ({ id, token, name, score, total })),
      wins: this.wins,
    };
  }
}
