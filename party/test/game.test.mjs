import assert from 'node:assert/strict';
import { test } from 'vitest';
import { Party } from '../game.mjs';

const duck = { trophyId: 'duck', trophyName: 'Duck', points: 2 };

function setup(settings, names = ['Ann', 'Bo']) {
  const clock = { t: 1000 };
  const party = new Party({ now: () => clock.t });
  party.configure(settings);
  const players = names.map((name) => Object.assign(party.join(name), { connections: 1 }));
  const wait = (seconds) => {
    clock.t += seconds * 1000;
    party.tick();
  };
  return { party, players, wait };
}

test('timed round: only wins during the round score, with a short grace at the end', () => {
  const { party, players: [ann, bo], wait } = setup({ mode: 'round', roundSeconds: 60 });
  assert.equal(party.win(ann.token, duck), false, 'practice');
  party.start();
  assert.equal(party.win(ann.token, duck), false, 'countdown');
  wait(10);
  assert.equal(party.win(ann.token, duck), true);
  assert.equal(party.win(bo.token, { trophyId: 'x' }), true);
  wait(60);
  assert.equal(party.phase, 'finished');
  assert.equal(party.win(bo.token, duck), true, 'claw was already closing');
  wait(11);
  assert.equal(party.win(bo.token, duck), false);
  assert.deepEqual(party.view().players.map((p) => [p.name, p.score]), [['Bo', 3], ['Ann', 2]]);
});

test('turns: grabs used up or time out pass the turn on, and only the current player scores', () => {
  const { party, players: [ann, bo], wait } = setup({ mode: 'turns', attempts: 2, turnSeconds: 30, laps: 1 });
  party.start();
  wait(10);
  assert.equal(party.current, ann.id);
  assert.equal(party.win(bo.token, duck), false);
  party.attempt(bo.token);
  party.attempt(ann.token);
  assert.equal(party.current, ann.id);
  party.attempt(ann.token);
  assert.equal(party.current, bo.id);
  wait(30);
  assert.equal(party.phase, 'finished');
});

test('turns: a player who left is skipped, and removing the current player moves on', () => {
  const { party, players: [ann, bo, cy], wait } = setup({ mode: 'turns' }, ['Ann', 'Bo', 'Cy']);
  bo.connections = 0;
  party.start();
  wait(10);
  party.remove(ann.id);
  assert.equal(party.current, cy.id);
});

test('a resent win counts once', () => {
  const { party, players: [ann], wait } = setup({ mode: 'round' });
  party.start();
  wait(10);
  party.win(ann.token, { ...duck, id: 'a' });
  party.win(ann.token, { ...duck, id: 'a' });
  assert.equal(ann.score, 2);
});

test('a new game clears the game score and keeps the total', () => {
  const { party, players: [ann], wait } = setup({ mode: 'round' });
  party.start();
  wait(10);
  party.win(ann.token, duck);
  party.stop();
  party.start();
  assert.deepEqual([ann.score, ann.total], [0, 2]);
});

test('bad input is refused', () => {
  const { party, players: [ann] } = setup({});
  assert.throws(() => party.join('  '), /name/);
  assert.throws(() => party.join('ANN'), /taken/);
  assert.throws(() => party.win('nope', duck), /Join/);
  assert.throws(() => party.win(ann.token, { ...duck, points: '5' }), /points/);
  assert.throws(() => party.configure({ attempts: 0 }), /attempts/);
});

test('scores survive a restart, and the public view holds no tokens', () => {
  const { party, players: [ann], wait } = setup({ mode: 'round' });
  party.start();
  wait(10);
  party.win(ann.token, duck);
  const again = new Party({ saved: JSON.parse(JSON.stringify(party.toSave())) });
  assert.equal(again.byToken(ann.token).total, 2);
  assert.equal(again.phase, 'lobby');
  assert.ok(!JSON.stringify(again.view()).includes(ann.token));
});

test('the host picks one difficulty for everyone, and it is fixed during a game', () => {
  const { party } = setup({});
  assert.equal(party.view().settings.difficulty, 'hard');
  party.configure({ difficulty: 'easy' });
  assert.equal(party.view().settings.difficulty, 'easy');
  assert.throws(() => party.configure({ difficulty: 'nightmare' }));
  party.start();
  assert.throws(() => party.configure({ difficulty: 'hard' }));
});
