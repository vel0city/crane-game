// The big shared scoreboard. With #host=<key> in the address it also shows the host controls.
const $ = (selector) => document.querySelector(selector);
const hostKey = new URLSearchParams(location.hash.slice(1)).get('host');
const form = $('#host form');
let state = null;
let deadline = null;

const make = (tag, text, className = '') => Object.assign(document.createElement(tag), { textContent: text, className });

async function command(name, body = {}) {
  $('#error').textContent = '';
  try {
    const res = await fetch(`/party/api/host/${name}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-host-key': hostKey },
      body: JSON.stringify(body),
    });
    if (!res.ok) $('#error').textContent = (await res.json()).error;
  } catch {
    $('#error').textContent = 'Cannot reach the party server.';
  }
}

function heading() {
  const { phase, settings, players, current, attemptsLeft } = state;
  if (phase === 'countdown') return 'Get ready!';
  if (phase === 'lobby') return players.length ? 'Waiting for the host to start' : 'Waiting for players';
  if (phase === 'finished') {
    const best = players[0]?.score;
    if (!best) return 'Time! No trophies this game';
    return `${players.filter((p) => p.score === best).map((p) => p.name).join(' and ')} won!`;
  }
  if (settings.mode === 'round') return 'Everyone is grabbing';
  return `${players.find((p) => p.id === current)?.name} is up, ${attemptsLeft} ${attemptsLeft === 1 ? 'grab' : 'grabs'} left`;
}

function render() {
  $('#status').textContent = heading();
  $('#join').replaceChildren('Join at ', make('b', state.joinUrls[0] ?? location.origin));
  $('#time').hidden = deadline === null;
  $('tbody').replaceChildren(
    ...state.players.map((p) => {
      const row = make('tr', '', `${p.id === state.current ? 'current' : ''} ${p.online ? '' : 'offline'}`);
      const name = make('td', p.online ? p.name : `${p.name} (away)`);
      if (hostKey) {
        const remove = make('button', 'Remove', 'quiet small');
        remove.onclick = () => command('remove', { id: p.id });
        name.append(remove);
      }
      row.append(name, make('td', p.score, 'number'), make('td', p.total, 'number'));
      return row;
    }),
  );
  $('#wins').replaceChildren(
    ...(state.wins.length
      ? state.wins.slice(0, 8).map((w) => make('li', `${w.player} got ${w.trophyName} (+${w.points})`))
      : [make('li', 'None yet.')]),
  );
  if (hostKey) renderHost();
  renderTime();
}

function renderHost() {
  $('#host').hidden = false;
  const running = state.phase === 'countdown' || state.phase === 'playing';
  const now = [state.phase, state.phase === 'playing' && state.settings.mode === 'turns' ? 'turns' : ''];
  for (const button of document.querySelectorAll('[data-do]'))
    button.hidden = !button.dataset.in.split(' ').some((phase) => now.includes(phase));
  for (const field of form.elements) {
    field.disabled = running;
    // Leave alone a box the host is typing in.
    if (field !== document.activeElement) field.value = state.settings[field.name];
  }
  for (const label of form.querySelectorAll('[data-mode]')) label.hidden = label.dataset.mode !== state.settings.mode;
}

function renderTime() {
  if (deadline === null) return;
  const seconds = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
  $('#time').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

for (const button of document.querySelectorAll('[data-do]')) button.onclick = () => command(button.dataset.do);

form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('change', ({ target }) => {
  if (!target.reportValidity()) return;
  command('settings', { [target.name]: target.type === 'number' ? Number(target.value) : target.value });
});

// Clearing cannot be undone, so it takes a second click.
let armed = null;
$('#clear').onclick = ({ target }) => {
  const label = 'Remove all players and scores';
  if (armed) {
    clearTimeout(armed);
    armed = null;
    target.textContent = label;
    return command('clear');
  }
  target.textContent = 'Click again to remove everything';
  armed = setTimeout(() => {
    armed = null;
    target.textContent = label;
  }, 4000);
};

const events = new EventSource('/party/api/events');
events.onmessage = (event) => {
  state = JSON.parse(event.data);
  deadline = state.remainingMs === null ? null : performance.now() + state.remainingMs;
  render();
};
events.onerror = () => ($('#status').textContent = 'Lost the party server. Reconnecting…');
setInterval(renderTime, 200);
