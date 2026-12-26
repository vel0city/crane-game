import * as THREE from 'three';

/** Small seeded random generator, so the scenery is the same on every load. */
export function createRandom(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Diagonal stripes that tile, used for candy canes. */
export function stripeTexture(colorA, colorB, repeatX = 1, repeatY = 1) {
  const texture = canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = colorA;
    g.fillRect(0, 0, w, h);
    g.fillStyle = colorB;
    for (const x of [-w, 0, w]) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + w / 2, 0);
      g.lineTo(x + w * 1.5, h);
      g.lineTo(x + w, h);
      g.fill();
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  return texture;
}

export function mesh(geometry, material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = shadow;
  return m;
}

/** Points along a hanging cable from a to b. */
export function sagPoints(a, b, sag, segments = 24) {
  const points = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = new THREE.Vector3().lerpVectors(a, b, t);
    p.y -= sag * 4 * t * (1 - t);
    points.push(p);
  }
  return points;
}

/** Free the GPU memory of everything below an object. */
export function disposeTree(root) {
  root.traverse((object) => {
    object.geometry?.dispose();
    for (const material of [object.material].flat()) {
      if (!material) continue;
      for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
      material.dispose();
    }
    if (object.isInstancedMesh) object.dispose();
    object.shadow?.dispose?.();
  });
}
