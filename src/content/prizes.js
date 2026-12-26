// SWAP ME: the prizes in the machine. Everything else reads this list only
// through the PRIZES export, so replacing it is a one-file change.
//
// Each prize is:
//   id, name             strings
//   points               score, default 1
//   mass                 kg, default 0.5; in hard mode heavy prizes swing more and fall sooner
//   friction, restitution   optional
//   grip                 optional, default 1; easy mode: below 1 needs a better-centred grab
//   size                 [x, y, z] bounding box, longest side 0.5 to 0.9
//   colliders            physics shapes, in the same space as the model:
//     { shape: 'box', half: [x, y, z], pos, rot }
//     { shape: 'sphere', radius, pos }
//     { shape: 'cylinder', radius, halfHeight, pos, rot }   (runs along Y)
//     pos and rot are optional [x, y, z]; rot is Euler XYZ in radians
//   build()              returns a new THREE.Object3D, origin at its centre. Copies
//                        should share geometry and materials; they are never disposed
//                        model.userData.tick(seconds) is optional, called every frame
export { TROPHIES as PRIZES } from '../trophies/index.js';
