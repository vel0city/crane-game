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

// GUESS: hard mode. Every grab gets a random grip strength, and the grip wears
// out on the way to the chute (a well-aimed grab starts stronger): faster for a heavy prize, and much faster while
// the claw is swinging. When it is used up, the prize falls.
export const HARD = {
  weakest: 1.2, // grip strength, picked at random between these two
  strongest: 6,
  goodAim: 0.07, // aiming this close to a prize's middle costs no strength
  badAim: 0.4, // and this far off costs all of `offCentre`, metres
  offCentre: 0.8, // share of the strength lost by a badly aimed grab
  wear: 0.3, // strength lost per second just by holding on
  swingWear: 1.1, // and on top of that when swinging as far as `maxSwing`
  heaviness: 0.35, // 0 makes every prize feel the same, 1 counts its full weight
  jolt: 0.42, // how hard the claw is shaken on the way back, metres per second
  joltEvery: [0.2, 0.55], // seconds between shakes
  swingRate: 8, // how quickly the claw swings back and forth
  damping: 1.8, // how quickly it calms down
  maxSwing: 0.16, // metres to the side
  tilt: 2.2, // how far the claw leans, radians per metre of swing
  sink: 0.1, // how far a prize slides down before it falls
};
export const DIFFICULTIES = ['hard', 'easy'];

// GUESS: how many prizes are in the machine. Won prizes are restocked.
export const PRIZE_COUNT = 16;
