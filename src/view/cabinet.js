// The visible cabinet: base, prize floor, glass, frame, chute and prize exit.
import * as THREE from 'three';
import { CABINET, CHUTE, FLOOR_Y, INNER } from '../config.js';

const material = (color, extra) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...extra });

export function createCabinet() {
  const group = new THREE.Group();
  const box = (mat, minX, maxX, minY, maxY, minZ, maxZ, shadows = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX, maxY - minY, maxZ - minZ), mat);
    m.position.set((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
    m.castShadow = m.receiveShadow = shadows;
    group.add(m);
    return m;
  };

  const red = material(0xa81e2f);
  const snow = material(0xeef5fb, { roughness: 0.9 });
  const dark = material(0x1a2233);
  const clear = material(0xbfe3ff, {
    transparent: true, opacity: 0.09, roughness: 0.05, depthWrite: false,
  });
  const acrylic = material(0xbfe3ff, {
    transparent: true, opacity: 0.28, roughness: 0.1, depthWrite: false,
  });

  const X = CABINET.width / 2;
  const Z = CABINET.depth / 2;
  const top = FLOOR_Y + CABINET.glassHeight;
  const C = CHUTE;

  // Base, built around the hollow chute so the prize can be seen in the tray.
  box(red, C.maxX, X, 0, FLOOR_Y - 0.06, -Z, Z);
  box(red, -X, C.maxX, 0, FLOOR_Y - 0.06, -Z, C.minZ);
  box(red, -X, C.minX, 0, FLOOR_Y - 0.06, C.minZ, Z);
  box(red, C.minX, C.maxX, FLOOR_Y - 0.35, FLOOR_Y - 0.06, C.maxZ, Z);
  box(dark, C.minX, C.maxX, 0, C.trayY, C.minZ, Z);
  box(acrylic, C.minX, C.maxX, C.trayY, FLOOR_Y - 0.35, C.maxZ + 0.04, Z - 0.02, false);

  // Prize floor.
  box(snow, -INNER.x, INNER.x, FLOOR_Y - 0.06, FLOOR_Y, -INNER.z, C.minZ);
  box(snow, C.maxX, INNER.x, FLOOR_Y - 0.06, FLOOR_Y, C.minZ, INNER.z);

  // Chute walls with a bright rim, so the target is easy to spot.
  const rim = FLOOR_Y + C.rim;
  box(acrylic, C.maxX, C.maxX + 0.05, FLOOR_Y, rim, C.minZ - 0.05, INNER.z, false);
  box(acrylic, C.minX, C.maxX, FLOOR_Y, rim, C.minZ - 0.05, C.minZ, false);
  const gold = material(0xffd45e, { emissive: 0x6b4a00 });
  box(gold, C.maxX, C.maxX + 0.05, rim, rim + 0.04, C.minZ - 0.05, INNER.z);
  box(gold, C.minX, C.maxX + 0.05, rim, rim + 0.04, C.minZ - 0.05, C.minZ);

  // Glass, corner posts and roof.
  const t = 0.02;
  box(clear, -INNER.x, INNER.x, FLOOR_Y, top, Z - t, Z, false);
  box(clear, X - t, X, FLOOR_Y, top, -INNER.z, INNER.z, false);
  box(clear, -X, -X + t, FLOOR_Y, top, -INNER.z, INNER.z, false);
  box(material(0x1d3a5f), -INNER.x, INNER.x, FLOOR_Y, top, -Z, -INNER.z, false);
  for (const x of [-X, INNER.x]) {
    for (const z of [-Z, INNER.z]) {
      box(red, x, x + CABINET.wall, FLOOR_Y - 0.06, top, z, z + CABINET.wall);
    }
  }
  box(red, -X, X, top - 0.05, top + 0.35, -Z, Z, false);
  return group;
}
