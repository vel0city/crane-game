// The whole game with no graphics: physics, claw, prizes and scoring. It runs
// the same in a browser, in Node and in tests. Call step(input) 60 times a
// second, read `phase`, `claw` and `prizes`, and collect results from `events`.
import * as THREE from 'three';
import { CHUTE, CLAW, FLOOR_Y, GRIP, HARD, INNER, CABINET, PRIZE_COUNT } from '../config.js';
import { FINGER_COUNT, FINGER_RADIUS, FINGER_SEGMENTS, HINGE, fingerYaw } from './fingers.js';

export const STEP = 1 / 60;

// Collision groups: membership in the high 16 bits, "collides with" in the low.
const WORLD = 1, PRIZE = 2, FINGERS = 4;
const groups = (member, mask) => (member << 16) | mask;
const FREE_PRIZE = groups(PRIZE, WORLD | PRIZE | FINGERS);
const HELD_PRIZE = groups(PRIZE, WORLD | PRIZE);

const UP = new THREE.Vector3(0, 1, 0);
const HINGE_AXIS = new THREE.Vector3(0, 0, 1);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const approach = (v, target, step) => v + clamp(target - v, -step, step);

/** Small seeded random generator, so a given seed always plays the same. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How the claw is turned while it swings: its fingers point away from the trolley. */
export function leanOf({ swingX, swingZ }) {
  return new THREE.Quaternion().setFromEuler(
    new THREE.Euler(-swingZ * HARD.tilt, 0, swingX * HARD.tilt));
}

export class Simulation {
  constructor(RAPIER, prizeTypes, { seed = 1, count = PRIZE_COUNT, difficulty = 'hard' } = {}) {
    this.R = RAPIER;
    this.prizeTypes = prizeTypes;
    this.difficulty = difficulty; // 'hard' or 'easy'; change it only while `phase` is 'ready'
    this.random = seeded(seed);
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = STEP;
    this.events = [];
    this.prizes = [];
    this.nextPrizeId = 1;
    this.restockTimers = [];
    this.phase = 'ready';
    this.phaseTime = 0;
    this.overChute = 0;
    this.held = null; // { prize, joint, slipAfter } or, in hard mode, { prize, joint, grip, ... }
    this.claw = {
      x: 0, z: 0, y: CLAW.topY, vx: 0, vz: 0,
      swingX: 0, swingZ: 0, // how far the claw hangs to the side of its trolley
      angles: new Array(FINGER_COUNT).fill(CLAW.openAngle),
    };
    this.swing = { vx: 0, vz: 0, oldVx: 0, oldVz: 0, joltIn: 0 };
    this.moving = false;
    this.#buildCabinet();
    this.#buildClaw();
    this.#fill(count);
  }

  /** input: { x, z } from -1 to 1, and drop: true to start a grab. */
  step({ x = 0, z = 0, drop = false } = {}) {
    this.phaseTime += STEP;
    this.#runPhase(x, z, drop);
    this.#swingClaw();
    this.#placeClaw();
    this.world.step();
    this.#collectWins();
    this.#restock();
  }

  /** Returns what happened since the last call, oldest first. */
  takeEvents() {
    return this.events.splice(0);
  }

  /** Height of whatever is straight below the claw, for the aiming marker. */
  aimHeight() {
    const { x, y, z } = this.claw;
    const hit = this.world.castRay(
      new this.R.Ray({ x, y: y - 0.3, z }, { x: 0, y: -1, z: 0 }),
      10, true, undefined, groups(0xffff, WORLD | PRIZE), undefined, this.held?.prize.body,
    );
    return hit ? y - 0.3 - hit.timeOfImpact : FLOOR_Y;
  }

  // --- the grab, one phase at a time ---------------------------------------

  #runPhase(ix, iz, drop) {
    const c = this.claw;
    if (this.phase === 'ready') {
      this.#drive(ix, iz);
      this.#openFingers();
      if (drop) {
        c.vx = c.vz = 0;
        this.#setPhase('dropping');
      }
    } else if (this.phase === 'dropping') {
      this.#openFingers();
      const lowest = this.#lowestHubY();
      c.y = Math.max(lowest, c.y - CLAW.dropSpeed * STEP);
      if (c.y <= lowest || this.#hubBlocked()) {
        this.#rememberAim();
        this.#setPhase('closing');
      }
    } else if (this.phase === 'closing') {
      const done = this.#closeFingers();
      if (done || this.phaseTime > 1.2) {
        this.#tryHold();
        this.#setPhase('lifting');
      }
    } else if (this.phase === 'lifting') {
      this.#checkSlip();
      c.y = Math.min(CLAW.topY, c.y + CLAW.liftSpeed * STEP);
      if (c.y >= CLAW.topY) this.#setPhase('returning');
    } else if (this.phase === 'returning') {
      this.#checkSlip();
      if (this.#driveTo(CHUTE.x, CHUTE.z) && this.#calm()) {
        this.expected = this.held?.prize ?? null;
        this.#letGo();
        this.#setPhase('releasing');
      }
    } else if (this.phase === 'releasing') {
      this.#openFingers();
      // Wait for the prize to land so the win is reported before the attempt.
      const waiting = this.expected && this.prizes.includes(this.expected);
      if (this.phaseTime > (waiting ? 2.5 : 0.5)) {
        this.expected = null;
        this.events.push({ type: 'attempt' });
        this.#setPhase('ready');
      }
    }

    const moving = Math.hypot(c.vx, c.vz) > 0.05;
    if (moving !== this.moving) {
      this.moving = moving;
      this.events.push({ type: 'move', moving });
    }
  }

  /** Hard mode: the claw swings on its cable and is shaken on the way back. */
  #swingClaw() {
    const c = this.claw;
    const s = this.swing;
    const carrying = this.phase === 'lifting' || this.phase === 'returning';
    const active = this.difficulty === 'hard' && (carrying || this.phase === 'releasing');
    if (!active) {
      // Hang straight while the player aims.
      s.vx = s.vz = 0;
      c.swingX = approach(c.swingX, 0, 0.3 * STEP);
      c.swingZ = approach(c.swingZ, 0, 0.3 * STEP);
    } else {
      if (this.phase === 'returning' && !this.overChute && (s.joltIn -= STEP) <= 0) {
        const [soonest, latest] = HARD.joltEvery;
        s.joltIn = soonest + this.random() * (latest - soonest);
        const direction = this.random() * Math.PI * 2;
        const jolt = HARD.jolt * (0.5 + this.random()) * (this.held?.heft ?? 1);
        s.vx += Math.cos(direction) * jolt;
        s.vz += Math.sin(direction) * jolt;
      }
      const pull = HARD.swingRate ** 2;
      s.vx += (-pull * c.swingX - HARD.damping * s.vx) * STEP - (c.vx - s.oldVx);
      s.vz += (-pull * c.swingZ - HARD.damping * s.vz) * STEP - (c.vz - s.oldVz);
      c.swingX += s.vx * STEP;
      c.swingZ += s.vz * STEP;
      const far = Math.hypot(c.swingX, c.swingZ) / HARD.maxSwing;
      if (far > 1) {
        c.swingX /= far;
        c.swingZ /= far;
      }
    }
    s.oldVx = c.vx;
    s.oldVz = c.vz;
  }

  /** Over the chute, the claw waits a moment so a swing doesn't fling the prize. */
  #calm() {
    return Math.hypot(this.swing.vx, this.swing.vz) < 0.2 || (this.overChute += STEP) > 0.8;
  }

  #setPhase(phase) {
    this.phase = phase;
    this.phaseTime = 0;
    this.overChute = 0; // seconds spent waiting there
    this.events.push({ type: 'phase', phase });
  }

  #drive(ix, iz) {
    const c = this.claw;
    const length = Math.max(1, Math.hypot(ix, iz));
    const dv = CLAW.acceleration * STEP;
    c.vx = approach(c.vx, (ix / length) * CLAW.moveSpeed, dv);
    c.vz = approach(c.vz, (iz / length) * CLAW.moveSpeed, dv);
    const x = clamp(c.x + c.vx * STEP, -CLAW.limitX, CLAW.limitX);
    const z = clamp(c.z + c.vz * STEP, -CLAW.limitZ, CLAW.limitZ);
    if (x !== c.x + c.vx * STEP) c.vx = 0;
    if (z !== c.z + c.vz * STEP) c.vz = 0;
    c.x = x;
    c.z = z;
  }

  #driveTo(x, z) {
    const c = this.claw;
    const dx = x - c.x;
    const dz = z - c.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.01) {
      c.vx = c.vz = 0;
      return this.phaseTime > 0.3;
    }
    const speed = Math.min(
      CLAW.returnSpeed,
      distance * 5,
      Math.hypot(c.vx, c.vz) + CLAW.acceleration * 0.5 * STEP,
    );
    c.vx = (dx / distance) * speed;
    c.vz = (dz / distance) * speed;
    c.x += c.vx * STEP;
    c.z += c.vz * STEP;
    return false;
  }

  #openFingers() {
    const step = CLAW.closeSpeed * 2 * STEP;
    this.claw.angles = this.claw.angles.map((a) => approach(a, CLAW.openAngle, step));
  }

  /** Fingers push prizes inwards and stop once they start to squeeze one. */
  #closeFingers() {
    const { angles } = this.claw;
    this.fingers.forEach((finger, i) => {
      if (finger.stopped) return;
      if (angles[i] <= 0 || this.#deepestContact(finger) > 0.02) finger.stopped = true;
      else angles[i] = Math.max(0, angles[i] - CLAW.closeSpeed * STEP);
    });
    return this.fingers.every((f) => f.stopped);
  }

  #deepestContact(finger) {
    let deepest = 0;
    for (const collider of finger.colliders) {
      this.world.contactPairsWith(collider, (other) => {
        this.world.contactPair(collider, other, (manifold) => {
          for (let i = 0; i < manifold.numContacts(); i++) {
            deepest = Math.max(deepest, -manifold.contactDist(i));
          }
        });
      });
    }
    return deepest;
  }

  #lowestHubY() {
    const { x, z } = this.claw;
    const margin = 0.15;
    const overChute = x < CHUTE.maxX + margin && z > CHUTE.minZ - margin;
    return FLOOR_Y + CLAW.reach + 0.03 + (overChute ? CHUTE.rim : 0);
  }

  /** Is a prize right under the claw's hub? */
  #hubBlocked() {
    const { x, y, z } = this.claw;
    const down = { x: 0, y: -1, z: 0 };
    return [[0, 0], [0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]].some(([dx, dz]) =>
      this.world.castRay(
        new this.R.Ray({ x: x + dx, y, z: z + dz }, down),
        0.26, true, undefined, groups(0xffff, PRIZE),
      ),
    );
  }

  /** How far each prize is from the middle of the claw, before the fingers centre it. */
  #rememberAim() {
    const { x, z } = this.claw;
    for (const prize of this.prizes) {
      const p = prize.body.translation();
      prize.aimedOff = Math.hypot(p.x - x, p.z - z);
    }
  }

  #tryHold() {
    const { x, y, z } = this.claw;
    let best = null;
    for (const prize of this.prizes) {
      const p = prize.body.translation();
      const offset = Math.hypot(p.x - x, p.z - z);
      const below = y - p.y;
      if (offset > GRIP.maxOffset || below < 0 || below > CLAW.reach + 0.1) continue;
      const touching = this.fingers.filter((f) => this.#touches(f, prize)).length;
      if (touching === 0) continue;
      const score = offset - touching * 0.1;
      if (!best || score < best.score) best = { prize, offset, touching, score };
    }
    if (!best) return;

    const { prize, offset, touching } = best;
    const p = prize.body.translation();
    const q = prize.body.rotation();
    const joint = this.world.createImpulseJoint(
      this.R.JointData.fixed(
        { x: p.x - x, y: p.y - y, z: p.z - z }, q,
        { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0, w: 1 },
      ),
      this.hub, prize.body, true,
    );
    this.#setGroups(prize, HELD_PRIZE);
    this.events.push({ type: 'grab', trophyId: prize.type.id });
    if (this.difficulty === 'hard') {
      const heft = ((prize.type.mass ?? 0.5) / 0.5) ** HARD.heaviness;
      const luck = HARD.weakest + this.random() * (HARD.strongest - HARD.weakest);
      const badness = clamp(
        (prize.aimedOff - HARD.goodAim) / (HARD.badAim - HARD.goodAim), 0, 1);
      const grip = luck * (1 - HARD.offCentre * badness);
      const anchor = { x: p.x - x, y: p.y - y, z: p.z - z };
      this.held = { prize, joint, heft, anchor, grip, left: grip, angles: [...this.claw.angles] };
      return;
    }
    const { grip = 1 } = prize.type;
    const safeOffset = Math.min(GRIP.safeOffset * grip, GRIP.maxOffset * 0.9);
    const longestHold = Math.max(GRIP.longestHold * grip, GRIP.shortestHold);
    const secure = offset <= safeOffset && touching >= 2;
    const looseness = clamp(
      (offset - safeOffset) / (GRIP.maxOffset - safeOffset), 0, 1);
    const slipAfter = secure
      ? Infinity
      : longestHold + (GRIP.shortestHold - longestHold) * looseness;
    this.held = { prize, joint, slipAfter, time: 0 };
  }

  #touches(finger, prize) {
    let touching = false;
    for (const a of finger.colliders) {
      for (const b of prize.colliders) {
        this.world.contactPair(a, b, (manifold) => {
          for (let i = 0; i < manifold.numContacts(); i++) {
            if (manifold.contactDist(i) < 0.02) touching = true;
          }
        });
      }
    }
    return touching;
  }

  #checkSlip() {
    if (!this.held) return;
    if (this.difficulty === 'hard') {
      if (this.#loosen(this.held) > 0) return;
    } else {
      this.held.time += STEP;
      if (this.held.time < this.held.slipAfter) return;
    }
    this.events.push({ type: 'slip', trophyId: this.held.prize.type.id });
    this.#letGo();
  }

  /** Hard mode: wears the grip down, and returns how much of it is left. */
  #loosen(held) {
    const { swingX, swingZ } = this.claw;
    const swing = Math.hypot(swingX, swingZ) / HARD.maxSwing;
    held.left -= held.heft * (HARD.wear + HARD.swingWear * swing) * STEP;
    // The prize slides down between the opening fingers, as a warning.
    const lost = 1 - Math.max(0, held.left / held.grip);
    const { x, y, z } = held.anchor;
    held.joint.setAnchor1({ x, y: y - HARD.sink * lost ** 2, z });
    this.claw.angles = held.angles.map((a) => a + 0.12 * lost ** 2);
    return held.left;
  }

  #letGo() {
    if (!this.held) return;
    this.world.removeImpulseJoint(this.held.joint, true);
    this.held.prize.regroupIn = 0.7; // falls clear before touching fingers again
    this.held = null;
  }

  // --- scoring and stock ---------------------------------------------------

  #collectWins() {
    for (const prize of [...this.prizes]) {
      if (prize.regroupIn > 0) {
        prize.regroupIn -= STEP;
        if (prize.regroupIn <= 0) this.#setGroups(prize, FREE_PRIZE);
      }
      const p = prize.body.translation();
      if (!prize.won && p.y < FLOOR_Y - 0.4) {
        const inChute = p.x < CHUTE.maxX && p.z > CHUTE.minZ;
        if (!inChute) {
          this.#remove(prize); // escaped through the scenery: quietly replace
          continue;
        }
        prize.won = true;
        prize.leaveIn = 2.5;
        if (prize === this.expected) this.expected = null;
        const { id, name, points = 1 } = prize.type;
        this.events.push({ type: 'win', trophyId: id, trophyName: name, points });
      }
      if (prize.won && (prize.leaveIn -= STEP) <= 0) this.#remove(prize);
    }
  }

  #remove(prize) {
    if (this.held?.prize === prize) this.held = null;
    this.world.removeRigidBody(prize.body);
    this.prizes.splice(this.prizes.indexOf(prize), 1);
    this.restockTimers.push(0.5);
  }

  #restock() {
    // Only between grabs, so a falling prize never lands on a working claw.
    if (this.phase !== 'ready') return;
    this.restockTimers = this.restockTimers.map((t) => t - STEP);
    if (this.restockTimers.length && this.restockTimers[0] <= 0) {
      this.restockTimers.shift();
      this.#addPrize(this.#pickType(), 1 + this.random() * 0.6 - 0.3, FLOOR_Y + 2, -0.9);
    }
  }

  #fill(count) {
    const spots = [];
    for (let layer = 0; layer < 6; layer++) {
      for (let ix = 0; ix < 4; ix++) {
        for (let iz = 0; iz < 3; iz++) {
          const x = -1.45 + ix * 0.97;
          const z = -1.15 + iz * 0.95;
          if (x < CHUTE.maxX + 0.45 && z > CHUTE.minZ - 0.45) continue;
          spots.push([x, FLOOR_Y + 0.55 + layer * 0.95, z]);
        }
      }
    }
    for (let i = 0; i < count && i < spots.length; i++) {
      const [x, y, z] = spots[i];
      const type = this.prizeTypes[i % this.prizeTypes.length];
      this.#addPrize(type, x + (this.random() - 0.5) * 0.08, y, z + (this.random() - 0.5) * 0.08);
    }
    // Let the pile settle before the player sees it.
    this.#placeClaw();
    for (let i = 0; i < 240; i++) this.world.step();
  }

  #pickType() {
    // Prefer whatever is scarcest in the machine, with chance breaking ties.
    const stock = (type) => this.prizes.filter((p) => p.type === type).length;
    return this.prizeTypes
      .map((type) => ({ type, rank: stock(type) + this.random() * 0.9 }))
      .sort((a, b) => a.rank - b.rank)[0].type;
  }

  #addPrize(type, x, y, z) {
    const turn = new THREE.Quaternion().setFromAxisAngle(UP, this.random() * Math.PI * 2);
    const body = this.world.createRigidBody(
      this.R.RigidBodyDesc.dynamic()
        .setTranslation(x, y, z)
        .setRotation(turn)
        .setCcdEnabled(true)
        .setLinearDamping(0.15)
        .setAngularDamping(0.8),
    );
    const colliders = type.colliders.map((shape) => {
      const desc = this.#shapeDesc(shape)
        .setMass((type.mass ?? 0.5) / type.colliders.length)
        .setFriction(type.friction ?? 0.7)
        .setRestitution(type.restitution ?? 0.1)
        .setCollisionGroups(FREE_PRIZE);
      const [px, py, pz] = shape.pos ?? [0, 0, 0];
      const rotation = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(...(shape.rot ?? [0, 0, 0])));
      return this.world.createCollider(
        desc.setTranslation(px, py, pz).setRotation(rotation), body);
    });
    this.prizes.push({ id: this.nextPrizeId++, type, body, colliders, won: false });
  }

  #shapeDesc(shape) {
    const { ColliderDesc } = this.R;
    if (shape.shape === 'box') return ColliderDesc.cuboid(...shape.half);
    if (shape.shape === 'sphere') return ColliderDesc.ball(shape.radius);
    if (shape.shape === 'cylinder') {
      return ColliderDesc.cylinder(shape.halfHeight, shape.radius);
    }
    throw new Error(`Unknown collider shape "${shape.shape}"`);
  }

  #setGroups(prize, value) {
    prize.colliders.forEach((c) => c.setCollisionGroups(value));
  }

  // --- fixed and moving parts ----------------------------------------------

  #buildCabinet() {
    const body = this.world.createRigidBody(this.R.RigidBodyDesc.fixed());
    const box = (minX, maxX, minY, maxY, minZ, maxZ) =>
      this.world.createCollider(
        this.R.ColliderDesc.cuboid((maxX - minX) / 2, (maxY - minY) / 2, (maxZ - minZ) / 2)
          .setTranslation((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2)
          .setFriction(0.7)
          .setCollisionGroups(groups(WORLD, PRIZE)),
        body,
      );
    const { x, z } = INNER;
    const top = FLOOR_Y + CABINET.glassHeight;
    const t = 0.5; // thick outer walls, so nothing tunnels out
    // Prize floor in two pieces, leaving the chute hole.
    box(-x, x, FLOOR_Y - 0.3, FLOOR_Y, -z, CHUTE.minZ);
    box(CHUTE.maxX, x, FLOOR_Y - 0.3, FLOOR_Y, CHUTE.minZ, z);
    // Outer walls, down to the room floor.
    box(-x - t, -x, 0, top, -z - t, z + t);
    box(x, x + t, 0, top, -z - t, z + t);
    box(-x, x, 0, top, -z - t, -z);
    box(-x, x, 0, top, z, z + t);
    // Chute walls and the tray at the bottom.
    const rim = FLOOR_Y + CHUTE.rim;
    box(CHUTE.maxX, CHUTE.maxX + 0.05, 0, rim, CHUTE.minZ - 0.05, z);
    box(CHUTE.minX, CHUTE.maxX, 0, rim, CHUTE.minZ - 0.05, CHUTE.minZ);
    box(CHUTE.minX, CHUTE.maxX, 0, CHUTE.trayY, CHUTE.minZ, z);
  }

  #buildClaw() {
    const { RigidBodyDesc, ColliderDesc } = this.R;
    const settings = (desc) =>
      desc.setFriction(0.6).setCollisionGroups(groups(FINGERS, PRIZE));
    this.hub = this.world.createRigidBody(RigidBodyDesc.kinematicPositionBased());
    this.world.createCollider(settings(ColliderDesc.cylinder(0.08, 0.2)), this.hub);
    this.fingers = Array.from({ length: FINGER_COUNT }, (_, i) => {
      const body = this.world.createRigidBody(RigidBodyDesc.kinematicPositionBased());
      const colliders = FINGER_SEGMENTS.map(({ from, to }) => {
        const dir = new THREE.Vector3(to[0] - from[0], to[1] - from[1], 0);
        const half = dir.length() / 2;
        const rotation = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
        return this.world.createCollider(
          settings(ColliderDesc.capsule(half, FINGER_RADIUS))
            .setTranslation((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, 0)
            .setRotation(rotation),
          body,
        );
      });
      return { body, colliders, yaw: fingerYaw(i), stopped: false };
    });
    this.#placeClaw(true);
  }

  #placeClaw(immediately = false) {
    const { y, swingX, swingZ, angles } = this.claw;
    const x = this.claw.x + swingX;
    const z = this.claw.z + swingZ;
    const lean = leanOf(this.claw);
    if (this.phase !== 'closing') this.fingers.forEach((f) => (f.stopped = false));
    const place = (body, position, rotation) => {
      if (immediately) {
        body.setTranslation(position, true);
        body.setRotation(rotation, true);
      } else {
        body.setNextKinematicTranslation(position);
        body.setNextKinematicRotation(rotation);
      }
    };
    place(this.hub, { x, y, z }, lean);
    this.fingers.forEach((finger, i) => {
      const yaw = new THREE.Quaternion().setFromAxisAngle(UP, finger.yaw);
      const hinge = new THREE.Vector3(HINGE.r, HINGE.y, 0)
        .applyQuaternion(yaw).applyQuaternion(lean);
      const open = new THREE.Quaternion().setFromAxisAngle(HINGE_AXIS, angles[i]);
      place(finger.body, { x: x + hinge.x, y: y + hinge.y, z: z + hinge.z },
        lean.clone().multiply(yaw).multiply(open));
    });
  }
}
