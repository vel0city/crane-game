// The shape of one claw finger, shared by the physics and the visible model.
// `r` points away from the claw's axis and `y` points up, from the hinge.
export const FINGER_COUNT = 3;
export const HINGE = { r: 0.17, y: -0.06 };
export const FINGER_RADIUS = 0.035;
export const FINGER_SEGMENTS = [
  { from: [0, 0], to: [0.2, -0.36] },
  { from: [0.2, -0.36], to: [-0.1, -0.78] },
];
export const fingerYaw = (i) => (i / FINGER_COUNT) * Math.PI * 2 + Math.PI / 2;
