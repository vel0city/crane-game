// The visible claw: rails, trolley, cable, hub, fingers and the aiming marker.
import * as THREE from 'three';
import { CLAW, INNER } from '../config.js';
import {
  FINGER_COUNT, FINGER_RADIUS, FINGER_SEGMENTS, HINGE, fingerYaw,
} from '../sim/fingers.js';

export function createClaw() {
  const group = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xc9d3de, metalness: 0.8, roughness: 0.3 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xf2b632, metalness: 0.7, roughness: 0.3 });
  const add = (parent, geometry, material) => {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  const rail = add(group, new THREE.BoxGeometry(INNER.x * 2, 0.08, 0.12), steel);
  const trolley = add(group, new THREE.BoxGeometry(0.42, 0.2, 0.42), gold);
  const cable = add(group, new THREE.CylinderGeometry(0.02, 0.02, 1, 10), steel);

  const head = new THREE.Group();
  group.add(head);
  add(head, new THREE.CylinderGeometry(0.13, 0.22, 0.18, 28), gold);
  const fingers = Array.from({ length: FINGER_COUNT }, (_, i) => {
    const arm = new THREE.Group();
    arm.rotation.y = fingerYaw(i);
    const hinge = new THREE.Group();
    hinge.position.set(HINGE.r, HINGE.y, 0);
    arm.add(hinge);
    for (const { from, to } of FINGER_SEGMENTS) {
      const dir = new THREE.Vector3(to[0] - from[0], to[1] - from[1], 0);
      const part = add(hinge, new THREE.CapsuleGeometry(FINGER_RADIUS, dir.length(), 6, 12), steel);
      part.position.set((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, 0);
      part.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    }
    head.add(arm);
    return hinge;
  });

  // A ring on whatever is directly below, which makes depth readable.
  const marker = new THREE.Mesh(
    new THREE.RingGeometry(0.13, 0.2, 36).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0xff1f8f, transparent: true, opacity: 0.9, depthTest: false,
    }),
  );
  marker.renderOrder = 5;
  group.add(marker);

  return {
    group,
    update(claw, aimHeight, aiming) {
      const { x, y, z, angles } = claw;
      rail.position.set(0, CLAW.gantryY + 0.12, z);
      trolley.position.set(x, CLAW.gantryY, z);
      cable.position.set(x, (CLAW.gantryY + y) / 2, z);
      cable.scale.y = CLAW.gantryY - y;
      head.position.set(x, y, z);
      fingers.forEach((f, i) => (f.rotation.z = angles[i]));
      marker.visible = aiming;
      marker.position.set(x, aimHeight + 0.03, z);
    },
  };
}
