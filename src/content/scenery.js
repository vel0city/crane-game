// SWAP ME: everything around the cabinet. The game calls createScenery once,
// update() every frame and celebrate() on a win. Nothing here affects physics.
import * as THREE from 'three';

export function createScenery({ scene, cabinet }) {
  scene.background = new THREE.Color(0x10203a);
  scene.fog = new THREE.Fog(0x10203a, 14, 32);

  const group = new THREE.Group();
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xdfeaf5, roughness: 0.95 }),
  );
  floor.receiveShadow = true;
  group.add(floor);

  // A string of lights along the top of the cabinet.
  const colors = [0xff4d4d, 0x57e389, 0xffd45e, 0x62a0ea];
  const y = cabinet.baseHeight + cabinet.glassHeight + 0.05;
  const bulbs = Array.from({ length: 15 }, (_, i) => {
    const color = colors[i % colors.length];
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 14, 10),
      new THREE.MeshStandardMaterial({ color, emissive: color }),
    );
    bulb.position.set((i / 14 - 0.5) * cabinet.width, y, cabinet.depth / 2 + 0.07);
    group.add(bulb);
    return bulb;
  });
  scene.add(group);

  let party = 0;
  return {
    group,
    update(dt, elapsed) {
      party = Math.max(0, party - dt);
      const speed = party > 0 ? 14 : 2.2;
      bulbs.forEach((b, i) => {
        b.material.emissiveIntensity = 0.7 + 0.6 * Math.sin(elapsed * speed + i * 1.7);
      });
    },
    celebrate() {
      party = 2.5;
    },
    dispose() {
      scene.remove(group);
    },
  };
}
