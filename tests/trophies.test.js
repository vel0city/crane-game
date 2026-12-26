import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/trophies/reveal.js', () => ({ playReveal: () => {} }));
const { TROPHIES } = await import('../src/trophies/index.js');

function colliderBounds(colliders) {
  const bounds = new THREE.Box3();
  for (const c of colliders) {
    const g = c.shape === 'box' ? new THREE.BoxGeometry(...c.half.map((v) => v * 2))
      : c.shape === 'sphere' ? new THREE.SphereGeometry(c.radius, 24, 16)
        : new THREE.CylinderGeometry(c.radius, c.radius, c.halfHeight * 2, 24);
    const m = new THREE.Mesh(g);
    m.position.set(...c.pos);
    m.rotation.set(...(c.rot ?? [0, 0, 0]));
    m.updateMatrixWorld();
    bounds.union(new THREE.Box3().setFromObject(m, true));
  }
  return bounds;
}

it('has unique ids', () => {
  expect(new Set(TROPHIES.map((t) => t.id)).size).toBe(TROPHIES.length);
});

it('makes prizes worth more points heavier', () => {
  for (const a of TROPHIES) {
    for (const b of TROPHIES) if (a.points > b.points) expect(a.mass).toBeGreaterThan(b.mass);
  }
});

describe.each(TROPHIES.map((t) => [t.id, t]))('%s', (_, trophy) => {
  it('fits the claw and the chute', () => {
    const longest = Math.max(...trophy.size);
    expect(longest).toBeGreaterThanOrEqual(0.5);
    expect(longest).toBeLessThanOrEqual(0.9);
  });

  it('builds separate, centred copies', () => {
    const a = trophy.build();
    expect(trophy.build()).not.toBe(a);
    const center = new THREE.Box3().setFromObject(a, true).getCenter(new THREE.Vector3());
    expect(center.length()).toBeLessThan(0.001);
    a.userData.tick?.(1);
  });

  it('has colliders that match the model', () => {
    const c = colliderBounds(trophy.colliders);
    const half = new THREE.Vector3(...trophy.size).multiplyScalar(0.5);
    for (const axis of ['x', 'y', 'z']) {
      expect(Math.abs(c.max[axis] - half[axis])).toBeLessThan(0.06);
      expect(Math.abs(c.min[axis] + half[axis])).toBeLessThan(0.06);
    }
  });

  it('stays light enough for a full machine', () => {
    let triangles = 0;
    let meshes = 0;
    trophy.build().traverse((o) => {
      if (!o.isMesh) return;
      meshes += 1;
      triangles += o.geometry.index.count / 3;
    });
    expect(meshes).toBeLessThanOrEqual(24);
    expect(triangles).toBeLessThan(60000);
  });
});
