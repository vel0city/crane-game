// SWAP ME: the prizes in the machine. Everything else reads this list only
// through the PRIZES export, so replacing it is a one-file change.
//
// Each prize is:
//   id, name             strings
//   points               score, default 1
//   mass                 kg, default 0.5
//   friction, restitution   optional
//   size                 [x, y, z] bounding box, longest side 0.5 to 0.9
//   colliders            physics shapes, in the same space as the model:
//     { shape: 'box', half: [x, y, z], pos, rot }
//     { shape: 'sphere', radius, pos }
//     { shape: 'cylinder', radius, halfHeight, pos, rot }   (runs along Y)
//     pos and rot are optional [x, y, z]; rot is Euler XYZ in radians
//   build()              returns a new THREE.Object3D, origin at its centre
import * as THREE from 'three';

const mesh = (geometry, color, position = [0, 0, 0], extra = {}) => {
  const m = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color, roughness: 0.45, ...extra }),
  );
  m.position.set(...position);
  return m;
};
const group = (...children) => new THREE.Group().add(...children);

const gift = (id, name, paper, ribbon) => ({
  id,
  name,
  points: 1,
  mass: 0.5,
  size: [0.56, 0.56, 0.56],
  colliders: [{ shape: 'box', half: [0.28, 0.28, 0.28] }],
  build: () =>
    group(
      mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), paper),
      mesh(new THREE.BoxGeometry(0.565, 0.565, 0.12), ribbon),
      mesh(new THREE.BoxGeometry(0.12, 0.565, 0.565), ribbon),
    ),
});

export const PRIZES = [
  gift('gift-red', 'Red Present', 0xc62839, 0xffd45e),
  gift('gift-green', 'Green Present', 0x1f8a4c, 0xf5f1e6),
  {
    id: 'bauble',
    name: 'Big Bauble',
    points: 2,
    mass: 0.4,
    size: [0.56, 0.56, 0.56],
    colliders: [{ shape: 'sphere', radius: 0.28 }],
    build: () =>
      group(
        mesh(new THREE.SphereGeometry(0.28, 32, 20), 0x3a7bd5, undefined, {
          metalness: 0.5,
          roughness: 0.2,
        }),
        mesh(new THREE.TorusGeometry(0.278, 0.018, 8, 40).rotateX(Math.PI / 2), 0xffd45e),
      ),
  },
  {
    id: 'snowman',
    name: 'Tiny Snowman',
    points: 3,
    mass: 0.5,
    size: [0.48, 0.76, 0.48],
    colliders: [
      { shape: 'sphere', radius: 0.24, pos: [0, -0.14, 0] },
      { shape: 'sphere', radius: 0.17, pos: [0, 0.21, 0] },
    ],
    build: () =>
      group(
        mesh(new THREE.SphereGeometry(0.24, 28, 18), 0xf7fbff, [0, -0.14, 0]),
        mesh(new THREE.SphereGeometry(0.17, 28, 18), 0xf7fbff, [0, 0.21, 0]),
        mesh(new THREE.ConeGeometry(0.03, 0.14, 12).rotateX(Math.PI / 2), 0xff8a2b, [0, 0.21, 0.22]),
        mesh(new THREE.SphereGeometry(0.022, 10, 8), 0x20242c, [-0.06, 0.27, 0.147]),
        mesh(new THREE.SphereGeometry(0.022, 10, 8), 0x20242c, [0.06, 0.27, 0.147]),
        mesh(new THREE.TorusGeometry(0.15, 0.035, 10, 28).rotateX(Math.PI / 2), 0xc62839, [0, 0.08, 0]),
      ),
  },
  {
    id: 'placeholder-cup',
    name: 'Placeholder Cup',
    points: 5,
    mass: 0.7,
    size: [0.52, 0.7, 0.4],
    colliders: [
      { shape: 'cylinder', radius: 0.2, halfHeight: 0.17, pos: [0, 0.18, 0] },
      { shape: 'cylinder', radius: 0.05, halfHeight: 0.13, pos: [0, -0.1, 0] },
      { shape: 'cylinder', radius: 0.18, halfHeight: 0.07, pos: [0, -0.28, 0] },
    ],
    build: () => {
      const gold = { metalness: 0.75, roughness: 0.28 };
      return group(
        mesh(new THREE.CylinderGeometry(0.2, 0.12, 0.34, 28), 0xf2b632, [0, 0.18, 0], gold),
        mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.26, 16), 0xf2b632, [0, -0.1, 0], gold),
        mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.14, 28), 0x5b3420, [0, -0.28, 0]),
        mesh(new THREE.TorusGeometry(0.09, 0.022, 10, 24), 0xf2b632, [-0.18, 0.2, 0], gold),
        mesh(new THREE.TorusGeometry(0.09, 0.022, 10, 24), 0xf2b632, [0.18, 0.2, 0], gold),
      );
    },
  },
];
