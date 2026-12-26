// Public entry point for the trophies. See README.md for the prize format.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MODELS } from './models.js';

export { playReveal } from './reveal.js';

const POINTS = { 1: 100, 2: 200, 3: 300, 4: 500, 5: 1000 };
// GUESS: how forgiving the claw is with each difficulty. Scales
// how off-centre a grab can be, and how long a bad one lasts before it slips.
const GRIP = { 1: 1.25, 2: 1.1, 3: 1, 4: 0.8, 5: 0.65 };
const RARITY = { 1: 'common', 2: 'common', 3: 'rare', 4: 'epic', 5: 'legendary' };

/** Merge a model into one mesh per material, so a full machine stays cheap to draw. */
function bake(model) {
  const byMaterial = new Map();
  const out = new THREE.Group();
  model.updateMatrixWorld(true);
  const toLocal = model.matrixWorld.clone().invert();

  (function visit(node) {
    if (node !== model && node.userData.moves) {
      const part = bake(node);
      part.name = node.name;
      new THREE.Matrix4().multiplyMatrices(toLocal, node.matrixWorld)
        .decompose(part.position, part.quaternion, part.scale);
      out.add(part);
      return;
    }
    if (node.isMesh) {
      const g = node.geometry.index ? node.geometry.clone() : withIndex(node.geometry.clone());
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toLocal, node.matrixWorld));
      if (!byMaterial.has(node.material)) byMaterial.set(node.material, []);
      byMaterial.get(node.material).push(g);
      node.geometry.dispose();
    }
    node.children.forEach(visit);
  })(model);

  for (const [material, geometries] of byMaterial) {
    const mesh = new THREE.Mesh(mergeGeometries(geometries), material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    out.add(mesh);
  }
  return out;
}

function withIndex(geometry) {
  geometry.setIndex(Array.from({ length: geometry.attributes.position.count }, (_, i) => i));
  return geometry;
}

function define({ build: author, colliders, ...info }) {
  // Build once. The origin, size and colliders are all taken from this one model,
  // and every later copy shares its geometry and materials.
  const source = author();
  const { tick } = source.userData;
  const template = bake(source);
  const bounds = new THREE.Box3().setFromObject(template, true);
  const center = bounds.getCenter(new THREE.Vector3());
  template.position.sub(center);

  return Object.freeze({
    ...info,
    points: POINTS[info.difficulty],
    rarity: RARITY[info.difficulty],
    grip: GRIP[info.difficulty],
    size: bounds.getSize(new THREE.Vector3()).toArray(),
    colliders: colliders.map((c) => ({ ...c, pos: c.pos.map((v, i) => v - center.getComponent(i)) })),
    /**
     * A new copy with its origin at the centre of its bounding box. Do not dispose
     * its geometry or materials: all copies share them.
     */
    build() {
      const root = new THREE.Group();
      root.name = info.id;
      root.add(template.clone());
      root.userData.trophyId = info.id;
      if (tick) root.userData.tick = (seconds) => tick(seconds, root);
      return root;
    },
  });
}

export const TROPHIES = MODELS.map(define);
export const getTrophy = (id) => TROPHIES.find((t) => t.id === id);
