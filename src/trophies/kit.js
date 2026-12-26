// Shared materials and shape helpers for the trophies.
// Everything here is drawn in code: no downloaded models, images or fonts.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const cache = new Map();

/** A shared standard material. Same arguments give the same material back. */
export function mat(color, { rough = 0.6, metal = 0, ...rest } = {}) {
  const key = JSON.stringify([color, rough, metal, rest]);
  if (!cache.has(key)) {
    cache.set(key, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...rest }));
  }
  return cache.get(key);
}

export const gold = () => mat('#f5b82e', { rough: 0.24, metal: 1 });
export const steel = () => mat('#c9d0d6', { rough: 0.3, metal: 1 });
export const black = () => mat('#1b1d22', { rough: 0.45 });
export const fur = () => mat('#fbf7ee', { rough: 1 });
export const felt = () => mat('#c81e35', { rough: 0.9 });
export const glow = (color, power = 0.6) => mat(color, { rough: 0.35, emissive: color, emissiveIntensity: power });

/** Canvas texture, or null where there is no DOM (tests in Node). */
export function drawn(key, w, h, paint) {
  if (typeof document === 'undefined') return null;
  const id = `tex:${key}`;
  if (!cache.has(id)) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    paint(canvas.getContext('2d'), w, h);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    cache.set(id, texture);
  }
  return cache.get(id);
}

/** A material whose colour comes from a drawn texture. Shared by key. */
export function drawnMat(key, w, h, paint, { rough = 0.6, metal = 0, ...rest } = {}) {
  const id = `mat:${key}`;
  if (!cache.has(id)) {
    const map = drawn(key, w, h, paint);
    cache.set(id, new THREE.MeshStandardMaterial({ map, roughness: rough, metalness: metal, ...rest }));
  }
  return cache.get(id);
}

/** Mesh with position, rotation and scale in one call. */
export function mesh(geometry, material, { at = [0, 0, 0], rot = [0, 0, 0], scale = 1 } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...at);
  m.rotation.set(...rot);
  if (Array.isArray(scale)) m.scale.set(...scale);
  else m.scale.setScalar(scale);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export const ball = (r, material, o) => mesh(new THREE.SphereGeometry(r, 32, 20), material, o);
export const rod = (r, h, material, o) => mesh(new THREE.CylinderGeometry(r, r, h, 28), material, o);
export const block = (w, h, d, material, o = {}) =>
  mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(o.round ?? 0.015, w / 2.01, h / 2.01, d / 2.01)), material, o);
export const ring = (R, r, material, o = {}) =>
  mesh(new THREE.TorusGeometry(R, r, 12, 48, o.arc ?? Math.PI * 2), material, o);

export const curve = (points, closed = false) =>
  new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed);

/** Tube along a curve. `radius` is a number or a function of 0..1 for tapered shapes. */
export function tubeGeometry(path, radius, segments = 48, radial = 12, closed = false) {
  if (typeof radius === 'number') return new THREE.TubeGeometry(path, segments, radius, radial, closed);
  const g = new THREE.TubeGeometry(path, segments, 1, radial, closed);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const c = path.getPointAt(i / segments);
    const r = Math.max(radius(i / segments), 0.0001);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}
export const tube = (points, radius, material, o = {}) =>
  mesh(tubeGeometry(curve(points, o.closed), radius, o.segments, o.radial, o.closed), material, o);

/** Santa hat with its brim centred on the origin, tip flopping towards +x. */
export function santaHat(r, h, { flop = 0.55 } = {}) {
  const g = new THREE.Group();
  const cone = new THREE.ConeGeometry(r, h, 32, 14, true);
  cone.translate(0, h / 2, 0);
  const p = cone.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / h;
    p.setX(i, p.getX(i) + flop * h * t * t);
    p.setY(i, p.getY(i) - 0.45 * flop * h * t * t * t);
  }
  cone.computeVertexNormals();
  g.add(mesh(cone, mat('#c81e35', { rough: 0.9, side: THREE.DoubleSide })));
  g.add(ring(r, r * 0.22, fur(), { rot: [Math.PI / 2, 0, 0] }));
  g.add(ball(r * 0.27, fur(), { at: [flop * h, h * (1 - 0.45 * flop), 0] }));
  return g;
}

/** Ribbon bow facing +z. */
export function bow(size, material) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    g.add(ring(size * 0.3, size * 0.1, material, { at: [s * size * 0.38, size * 0.07, 0], rot: [0, 0, s * 0.35], scale: [1.15, 0.72, 1] }));
    g.add(block(size * 0.2, size * 0.62, size * 0.05, material, { at: [s * size * 0.2, -size * 0.36, 0], rot: [0, 0, s * 0.42] }));
  }
  g.add(ball(size * 0.17, material, { scale: [1, 1, 0.9], at: [0, 0, size * 0.05] }));
  return g;
}

/** Trophy base with an engraved gold plaque. Top face sits at y = 0. */
export function plinth(text, w = 0.42, d = 0.32, h = 0.12) {
  const g = new THREE.Group();
  const wood = mat('#4a1d1f', { rough: 0.35 });
  g.add(block(w, h * 0.7, d, wood, { at: [0, -h * 0.35, 0], round: 0.012 }));
  g.add(block(w * 1.1, h * 0.36, d * 1.12, wood, { at: [0, -h * 0.82, 0], round: 0.012 }));
  const pw = w * 0.86;
  const ph = h * 0.5;
  const plate = drawnMat(`plaque:${text}`, 1024, Math.round((1024 * ph) / pw), (c, W, H) => {
    c.fillStyle = '#f7cf62';
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#4a2503';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let size = H * 0.66;
    do c.font = `800 ${size}px "Trebuchet MS", "DejaVu Sans", sans-serif`;
    while (c.measureText(text).width > W * 0.92 && (size -= 2) > 8);
    c.fillText(text, W / 2, H * 0.53);
  }, { rough: 0.38, metal: 0.35 });
  g.add(mesh(new THREE.PlaneGeometry(pw, ph), plate, { at: [0, -h * 0.35, d / 2 + 0.002] }));
  return g;
}

/** Candy cane stripes painted into a tube's vertex colours. */
export function candyCane(points, r) {
  const seg = 160;
  const radial = 16;
  const g = tubeGeometry(curve(points), r, seg, radial);
  const colors = [];
  const red = new THREE.Color('#d3203a');
  const white = new THREE.Color('#fff8f0');
  for (let i = 0; i <= seg; i++) {
    for (let j = 0; j <= radial; j++) {
      const c = ((i / 16 + j / radial) % 1) < 0.5 ? red : white;
      colors.push(c.r, c.g, c.b);
    }
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return mesh(g, mat('#ffffff', { rough: 0.25, vertexColors: true }));
}
