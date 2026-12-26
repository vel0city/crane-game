import * as THREE from 'three';
import { BULB_COLORS } from './lights.js';

const COUNT = 220;
const LIFE = 4.5;

/** Paper confetti for a win. Costs nothing while it is idle. */
export function createConfetti() {
  const pieces = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.055, 0.085),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }),
    COUNT,
  );
  pieces.name = 'confetti';
  pieces.frustumCulled = false;
  pieces.visible = false;
  const state = Array.from({ length: COUNT }, (_, i) => {
    pieces.setColorAt(i, new THREE.Color(BULB_COLORS[i % BULB_COLORS.length]));
    return { position: new THREE.Vector3(), velocity: new THREE.Vector3(), spin: new THREE.Vector3() };
  });
  const dummy = new THREE.Object3D();
  let age = LIFE;

  return {
    object: pieces,
    burst(origin, halfWidth) {
      age = 0;
      pieces.visible = true;
      state.forEach((p, i) => {
        const side = i % 2 ? 1 : -1;
        p.position.set(side * halfWidth, origin.y, origin.z);
        p.velocity.set(side * (Math.random() * 2.4 - 0.9), 2 + Math.random() * 2.6, Math.random() * 1.8);
        p.spin.set(Math.random() * 9, Math.random() * 9, Math.random() * 9);
      });
    },
    update(dt) {
      if (!pieces.visible) return;
      age += dt;
      pieces.visible = age < LIFE;
      const shrink = THREE.MathUtils.smoothstep(LIFE - age, 0, 0.8);
      state.forEach((p, i) => {
        p.velocity.x *= 1 - Math.min(1, dt * 0.8);
        p.velocity.y = Math.max(p.velocity.y - 5 * dt, -1.3);
        p.position.addScaledVector(p.velocity, dt);
        dummy.position.copy(p.position);
        dummy.rotation.set(p.spin.x * age, p.spin.y * age, p.spin.z);
        dummy.scale.setScalar(shrink);
        dummy.updateMatrix();
        pieces.setMatrixAt(i, dummy.matrix);
      });
      pieces.instanceMatrix.needsUpdate = true;
    },
  };
}
