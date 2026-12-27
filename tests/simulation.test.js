import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import { CLAW, FLOOR_Y, INNER, PRIZE_COUNT } from '../src/config.js';
import { PRIZES } from '../src/content/prizes.js';
import { Simulation } from '../src/sim/Simulation.js';

beforeAll(() => RAPIER.init());

const reachable = (p) =>
  Math.abs(p.x) <= CLAW.limitX && Math.abs(p.z) <= CLAW.limitZ &&
  !(p.x < -0.3 && p.z > 0.1);

/** Steers like a player: only direction input, then drop. */
function play(sim, target) {
  for (let i = 0; i < 600; i++) {
    const p = target();
    const dx = p.x - sim.claw.x;
    const dz = p.z - sim.claw.z;
    if (Math.hypot(dx, dz) < 0.03) break;
    sim.step({ x: Math.max(-1, Math.min(1, dx * 3)), z: Math.max(-1, Math.min(1, dz * 3)) });
  }
  sim.takeEvents();
  sim.step({ drop: true });
  const events = [];
  for (let i = 0; i < 1500 && !events.some((e) => e.type === 'attempt'); i++) {
    sim.step();
    events.push(...sim.takeEvents());
  }
  return events;
}

function topPrize(sim) {
  return sim.prizes
    .filter((p) => !p.won && reachable(p.body.translation()))
    .sort((a, b) => b.body.translation().y - a.body.translation().y)[0];
}

describe('crane game simulation', () => {
  it('starts with a settled, fully stocked machine', () => {
    const sim = new Simulation(RAPIER, PRIZES);
    expect(sim.prizes).toHaveLength(PRIZE_COUNT);
    for (const { body } of sim.prizes) {
      const p = body.translation();
      expect(p.y).toBeGreaterThan(FLOOR_Y);
      expect(Math.abs(p.x)).toBeLessThan(INNER.x);
      expect(Math.abs(p.z)).toBeLessThan(INNER.z);
    }
  });

  it('keeps the claw inside the glass', () => {
    const sim = new Simulation(RAPIER, PRIZES);
    for (let i = 0; i < 400; i++) sim.step({ x: 1, z: -1 });
    expect(sim.claw.x).toBeCloseTo(CLAW.limitX);
    expect(sim.claw.z).toBeCloseTo(-CLAW.limitZ);
  });

  it.each(PRIZES.map((p) => [p.name, p]))('can win a lone %s', (_, type) => {
    const sim = new Simulation(RAPIER, [type], { count: 1, seed: 3, difficulty: 'easy' });
    const events = play(sim, () => sim.prizes[0].body.translation());
    const names = events.map((e) => e.type);
    expect(names).toContain('grab');
    expect(names).toContain('win');
    expect(names.indexOf('win')).toBeLessThan(names.indexOf('attempt'));
    expect(events.find((e) => e.type === 'win')).toMatchObject({
      trophyId: type.id, trophyName: type.name, points: type.points,
    });
  });

  it('misses when the claw is nowhere near a prize', () => {
    const sim = new Simulation(RAPIER, PRIZES, { count: 1 }); // back-left corner
    const events = play(sim, () => ({ x: 1.2, z: 0.8 }));
    expect(events.map((e) => e.type)).not.toContain('grab');
    expect(events.map((e) => e.type)).toContain('attempt');
  });

  it('easy mode lets a well-aimed player win most of the time, and restocks', () => {
    let wins = 0;
    const rounds = 24;
    for (let seed = 1; seed <= 4; seed++) {
      const sim = new Simulation(RAPIER, PRIZES, { seed, difficulty: 'easy' });
      for (let i = 0; i < rounds / 4; i++) {
        const target = topPrize(sim);
        const events = play(sim, () => target.body.translation());
        if (events.some((e) => e.type === 'win')) wins++;
        for (let s = 0; s < 240; s++) sim.step();
      }
      expect(sim.prizes).toHaveLength(PRIZE_COUNT);
    }
    console.log(`well-aimed grabs won: ${wins}/${rounds}`);
    expect(wins / rounds).toBeGreaterThan(0.6);
  }, 60000);

  it('swings the claw on the way back in hard mode only', () => {
    const widest = (difficulty) => {
      const sim = new Simulation(RAPIER, PRIZES, { count: 1, difficulty });
      let most = 0;
      sim.step({ drop: true });
      for (let i = 0; i < 1500 && sim.phase !== 'ready'; i++) {
        sim.step();
        if (sim.phase === 'returning') {
          most = Math.max(most, Math.hypot(sim.claw.swingX, sim.claw.swingZ));
        }
      }
      for (let i = 0; i < 60; i++) sim.step();
      expect(sim.claw.swingX).toBeCloseTo(0); // hangs straight again to aim
      return most;
    };
    expect(widest('hard')).toBeGreaterThan(0.03);
    expect(widest('easy')).toBe(0);
  });

  it('hard mode drops valuable prizes and badly aimed grabs more often', () => {
    const winRate = (points, off = 0) => {
      const type = PRIZES.find((p) => p.points === points);
      const rounds = 40;
      let wins = 0;
      for (let seed = 1; seed <= rounds; seed++) {
        const sim = new Simulation(RAPIER, [type], { count: 1, seed, difficulty: 'hard' });
        const events = play(sim, () => {
          const { x, z } = sim.prizes[0].body.translation();
          return { x: x + off, z };
        });
        if (events.some((e) => e.type === 'win')) wins++;
      }
      return wins / rounds;
    };
    const cheap = winRate(100);
    const dear = winRate(1000);
    const careless = winRate(100, 0.3);
    console.log(`hard mode: ${cheap} for 100 points, ${careless} when 30 cm off, ${dear} for 1000`);
    expect(cheap).toBeGreaterThan(0.6);
    expect(cheap).toBeGreaterThan(careless + 0.15);
    expect(cheap).toBeGreaterThan(dear + 0.15);
    expect(dear).toBeGreaterThan(0);
  }, 60000);
});
