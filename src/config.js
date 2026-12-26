// Every measurement and tuning number in one place.
// 1 unit = 1 metre, Y up, the room floor is y = 0, the cabinet is centred on
// x = z = 0 and its front (the player's side) faces +Z.

export const CABINET = {
  width: 4.2, // outer
  depth: 3.6, // outer
  baseHeight: 1.6, // the prize floor sits on top of the base
  glassHeight: 4.0,
  wall: 0.1,
};

export const FLOOR_Y = CABINET.baseHeight;
export const INNER = {
  x: CABINET.width / 2 - CABINET.wall,
  z: CABINET.depth / 2 - CABINET.wall,
};

// The chute is a hole in the front-left corner of the prize floor.
export const CHUTE = {
  minX: -INNER.x,
  maxX: -0.8,
  minZ: 0.5,
  maxZ: INNER.z,
  rim: 0.6, // height of the clear wall around the hole
  trayY: 0.35, // where won prizes land, inside the base
};
CHUTE.x = (CHUTE.minX + CHUTE.maxX) / 2;
CHUTE.z = (CHUTE.minZ + CHUTE.maxZ) / 2;

export const CLAW = {
  topY: FLOOR_Y + 3.1, // resting height of the claw's hub
  gantryY: FLOOR_Y + 3.75,
  limitX: INNER.x - 0.55,
  limitZ: INNER.z - 0.5,
  moveSpeed: 1.5,
  acceleration: 7,
  dropSpeed: 1.7,
  liftSpeed: 1.2,
  returnSpeed: 1.4,
  openAngle: 0.62,
  closeSpeed: 1.1, // radians per second
  reach: 0.86, // hub to fingertip
};

// GUESS: how forgiving the claw is. A prize closer than `safeOffset` to the
// middle of the claw never slips. Beyond that it slips sooner the further out
// it is, and past `maxOffset` it isn't picked up at all.
export const GRIP = {
  safeOffset: 0.24,
  maxOffset: 0.5,
  longestHold: 3.2, // seconds
  shortestHold: 0.5,
};

// GUESS: how many prizes are in the machine. Won prizes are restocked.
export const PRIZE_COUNT = 16;
