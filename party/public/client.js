// Party panel for the player's screen. The server adds this script to the game page.
// It talks to the game only through window events; see party/README.md.
(() => {
  const STORE = 'crane-party-player';
  let me = JSON.parse(localStorage.getItem(STORE) ?? 'null');
  let state = null;
  let deadline = null;
  let connected = false;
  let events = null;

  // ---- server ----

  async function post(path, body = {}) {
    const res = await fetch(`/party/api/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(me && { 'x-player-token': me.token }) },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw Object.assign(new Error(data.error), { status: res.status });
    return data;
  }

  // Reports go out one at a time and in order, and wait out a dropped connection.
  let reports = Promise.resolve();
  function report(path, body) {
    if (!me) return;
    const token = me.token;
    reports = reports.then(async () => {
      for (let wait = 500; me?.token === token; wait = Math.min(wait * 2, 5000)) {
        try {
          return await post(path, body);
        } catch (error) {
          if (error.status && error.status < 500) return console.warn(`Party: ${error.message}`);
          await new Promise((done) => setTimeout(done, wait));
        }
      }
    });
  }

  function connect() {
    events?.close();
    const joinedAs = me;
    events = new EventSource(`/party/api/events${me ? `?token=${me.token}` : ''}`);
    events.onmessage = (event) => {
      state = JSON.parse(event.data);
      // The host removed this player, so ask for a name again.
      if (joinedAs && !state.players.some((p) => p.id === joinedAs.id)) {
        me = null;
        localStorage.removeItem(STORE);
        return connect();
      }
      deadline = state.remainingMs === null ? null : performance.now() + state.remainingMs;
      connected = true;
      render();
    };
    events.onerror = () => {
      connected = false;
      render();
    };
  }

  // ---- the game ----

  let reportId = 0;
  const session = Math.random().toString(36).slice(2);
  window.addEventListener('crane:win', ({ detail = {} }) => {
    const { trophyId, trophyName, points } = detail ?? {};
    report('win', { id: `${session}-${reportId++}`, trophyId, trophyName, points });
  });
  window.addEventListener('crane:attempt', () => report('attempt'));

  function setGame(canPlay, difficulty) {
    if (window.craneParty?.canPlay === canPlay && window.craneParty.difficulty === difficulty) return;
    window.craneParty = { canPlay, difficulty };
    window.dispatchEvent(new CustomEvent('crane:party', { detail: window.craneParty }));
  }

  // ---- panel ----

  const host = document.createElement('div');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>
      :host { position: fixed; top: 12px; right: 12px; z-index: 1000; width: 230px;
        font: 15px/1.35 system-ui, sans-serif; color: #fff; }
      /* On a phone, sit below the game's own score. */
      @media (max-width: 560px) { :host { top: 68px; width: 190px; } }
      section { background: #10231cf0; border-radius: 10px; padding: 12px 14px; }
      [hidden] { display: none !important; }
      #status { font-weight: 650; overflow-wrap: anywhere; }
      #time { font-size: 32px; font-weight: 700; line-height: 1.1; font-variant-numeric: tabular-nums; }
      form { display: flex; gap: 6px; margin-top: 8px; }
      input { flex: 1; min-width: 0; font: inherit; padding: 6px 8px; border: 0; border-radius: 6px; }
      button { font: inherit; font-weight: 650; padding: 6px 12px; border: 0; border-radius: 6px;
        background: #f2c14e; color: #10231c; cursor: pointer; }
      #error { color: #ffb4a8; margin-top: 6px; }
      ol { list-style: none; margin: 10px 0 0; padding: 0; }
      li { display: flex; justify-content: space-between; gap: 8px; padding: 2px 0; }
      li span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      li.me { color: #f2c14e; font-weight: 650; }
      a { color: inherit; font-size: 13px; opacity: .8; }
    </style>
    <section>
      <div id="status" role="status"></div>
      <div id="time" hidden></div>
      <form hidden><input id="name" maxlength="20" placeholder="Your name" aria-label="Your name" autocomplete="off"><button>Join</button></form>
      <div id="error" role="alert"></div>
      <ol></ol>
      <a href="/party/" target="_blank">Full scoreboard</a>
    </section>`;
  const $ = (selector) => root.querySelector(selector);
  // Typing a name must not steer the crane.
  for (const type of ['keydown', 'keyup', 'keypress']) host.addEventListener(type, (e) => e.stopPropagation());

  $('form').addEventListener('submit', async (event) => {
    event.preventDefault();
    $('#error').textContent = '';
    try {
      me = await post('join', { name: $('#name').value });
      localStorage.setItem(STORE, JSON.stringify(me));
      $('#name').blur();
      connect();
    } catch (error) {
      $('#error').textContent = error.status ? error.message : 'Cannot reach the party server.';
    }
  });

  function statusText(active) {
    const nameOf = (id) => state.players.find((p) => p.id === id)?.name;
    if (!connected) return 'Lost the party server. Reconnecting…';
    if (state.phase === 'countdown') return me ? 'Get ready!' : 'Starting. Join now!';
    if (state.phase === 'finished') {
      const best = state.players[0]?.score;
      const winners = best > 0 ? state.players.filter((p) => p.score === best).map((p) => p.name) : [];
      return winners.length ? `Time! ${winners.join(' and ')} won.` : 'Time! No trophies this game.';
    }
    if (state.phase === 'lobby') return me ? 'Practice until the host starts.' : 'Join the party to score.';
    if (state.settings.mode === 'round') return me ? 'Grab all you can!' : 'Join to play this round.';
    if (active) return `Your turn! ${state.attemptsLeft} ${state.attemptsLeft === 1 ? 'grab' : 'grabs'} left.`;
    return `${nameOf(state.current)} is playing.${me && state.next === me.id ? ' You are next!' : ''}`;
  }

  function render() {
    if (!state) return;
    const active = Boolean(me) && state.phase === 'playing' && (state.settings.mode === 'round' || state.current === me.id);
    setGame(state.phase === 'lobby' || active, state.settings.difficulty);
    $('#status').textContent = statusText(active);
    $('#time').hidden = deadline === null;
    $('form').hidden = Boolean(me);
    $('ol').replaceChildren(
      ...state.players
        .filter((p, i) => i < 5 || p.id === me?.id)
        .map((p) => {
          const row = document.createElement('li');
          row.className = p.id === me?.id ? 'me' : '';
          for (const text of [p.name, p.score]) row.appendChild(document.createElement('span')).textContent = text;
          return row;
        }),
    );
    renderTime();
  }

  function renderTime() {
    if (deadline === null) return;
    const seconds = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
    $('#time').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }

  setInterval(renderTime, 200);
  const mount = () => document.body.append(host);
  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount);
  connect();
})();
