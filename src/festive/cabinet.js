import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, createRandom, mesh, sagPoints, stripeTexture } from './util.js';
import { WARM_WHITE } from './lights.js';

const FONT = '"Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif';

/**
 * Trim that dresses a crane cabinet of any size: candy-cane corner posts, a
 * snowy roof with icicles, a lit sign, garland and lights. It stays outside the
 * glass, and clear of the front of the base where the controls go.
 */
export function createCabinetTrim({ width, depth, baseHeight, glassHeight, title }, rig) {
  const group = new THREE.Group();
  group.name = 'festive-cabinet';
  const random = createRandom(21);
  const top = baseHeight + glassHeight;
  const hx = width / 2 + 0.05;
  const hz = depth / 2 + 0.05;

  const red = new THREE.MeshStandardMaterial({ color: '#b3141f', roughness: 0.32, metalness: 0.15 });
  const gold = new THREE.MeshStandardMaterial({ color: '#e2a93b', roughness: 0.3, metalness: 0.75 });
  const snow = new THREE.MeshStandardMaterial({ color: '#f1f6ff', roughness: 0.95 });
  const pine = new THREE.MeshStandardMaterial({ color: '#1f6b3c', roughness: 0.9 });

  // Corner posts
  const cane = new THREE.MeshStandardMaterial({
    map: stripeTexture('#fff6ee', '#d3202b', 1, Math.round(top / 0.45)),
    roughness: 0.3,
  });
  for (const x of [-hx, hx]) {
    for (const z of [-hz, hz]) {
      group.add(mesh(new THREE.CylinderGeometry(0.065, 0.065, top, 20), cane, x, top / 2, z));
      group.add(mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.12, 20), gold, x, 0.06, z));
    }
  }

  // Roof, snow and icicles
  const roofW = width + 0.36;
  const roofD = depth + 0.36;
  group.add(mesh(new RoundedBoxGeometry(roofW, 0.18, roofD, 3, 0.06), red, 0, top + 0.09, 0));
  group.add(mesh(new RoundedBoxGeometry(roofW + 0.02, 0.035, roofD + 0.02, 2, 0.015), gold, 0, top + 0.03, 0));
  group.add(mesh(snowCap(roofW, roofD, 0.2, 5), snow, 0, top + 0.18, 0));

  const icicles = [];
  const edge = (from, to, count) => {
    for (let i = 0; i < count; i++) icicles.push(new THREE.Vector3().lerpVectors(from, to, (i + 0.2 + random() * 0.6) / count));
  };
  const ix = roofW / 2 - 0.02;
  const iz = roofD / 2 - 0.02;
  edge(new THREE.Vector3(-ix, top, iz), new THREE.Vector3(ix, top, iz), Math.round(roofW * 9));
  for (const x of [-ix, ix]) edge(new THREE.Vector3(x, top, -iz), new THREE.Vector3(x, top, iz), Math.round(roofD * 8));
  const ice = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.022, 1, 7).rotateX(Math.PI).translate(0, -0.5, 0),
    new THREE.MeshStandardMaterial({ color: '#cfeaff', roughness: 0.1, transparent: true, opacity: 0.8 }),
    icicles.length,
  );
  const matrix = new THREE.Matrix4();
  icicles.forEach((p, i) => ice.setMatrixAt(i, matrix.makeScale(1, 0.05 + random() ** 2 * 0.17, 1).setPosition(p)));
  group.add(ice);

  // Lit sign
  const signW = Math.min(width * 0.94, 3);
  const signH = signW * 0.27;
  const signY = top + 0.2 + signH / 2;
  const signZ = roofD / 2 - 0.16;
  group.add(mesh(new RoundedBoxGeometry(signW + 0.16, signH + 0.16, 0.14, 4, 0.07), red, 0, signY, signZ));
  const signMap = signTexture(title);
  const face = new THREE.MeshStandardMaterial({ map: signMap, emissive: '#ffffff', emissiveMap: signMap, emissiveIntensity: 0.75, roughness: 0.5 });
  group.add(mesh(new THREE.PlaneGeometry(signW, signH), face, 0, signY, signZ + 0.075, false));
  group.add(mesh(snowCap(signW + 0.16, 0.2, 0.1, 9), snow, 0, signY + signH / 2 + 0.07, signZ));
  const border = [];
  const bx = signW / 2 + 0.04;
  const by = signH / 2 + 0.04;
  const nx = Math.round(signW / 0.15);
  const ny = Math.round(signH / 0.15);
  for (let i = 0; i < nx; i++) border.push([-bx + (2 * bx * i) / nx, by]);
  for (let i = 0; i < ny; i++) border.push([bx, by - (2 * by * i) / ny]);
  for (let i = 0; i < nx; i++) border.push([bx - (2 * bx * i) / nx, -by]);
  for (let i = 0; i < ny; i++) border.push([-bx, -by + (2 * by * i) / ny]);
  border.forEach(([x, y], i) => {
    rig.addBulb(new THREE.Vector3(x, signY + y, signZ + 0.085), WARM_WHITE[0], { size: 0.022, glow: 0.9, phase: i });
  });

  group.add(createSantaHat(red, snow, signW, signY + signH / 2 + 0.08, signZ));

  // Garland and coloured lights along the roof line
  const swags = [];
  const addSwags = (a, b, n) => {
    for (let i = 0; i < n; i++) {
      swags.push(sagPoints(new THREE.Vector3().lerpVectors(a, b, i / n), new THREE.Vector3().lerpVectors(a, b, (i + 1) / n), 0.13));
    }
  };
  const gy = top + 0.05;
  const gx = roofW / 2 + 0.03;
  const gz = roofD / 2 + 0.03;
  addSwags(new THREE.Vector3(-gx, gy, gz), new THREE.Vector3(gx, gy, gz), 4);
  for (const x of [-gx, gx]) addSwags(new THREE.Vector3(x, gy, gz), new THREE.Vector3(x, gy, -gz), 3);
  group.add(createGarland(swags, pine, random));
  for (const swag of swags) rig.addStrand(swag.map((p) => p.clone().add(new THREE.Vector3(0, 0, 0.05))), { spacing: 0.2, size: 0.03, wire: 0 });

  // The spotlight shines in through the roof, so nothing up there casts a shadow.
  group.traverse((object) => {
    if (object.position.y > top || object.isInstancedMesh) object.castShadow = false;
  });

  // Wreaths on the sides of the base
  for (const side of [-1, 1]) {
    const wreath = createWreath(pine, red, gold, random, Math.min(baseHeight * 0.36, 0.42));
    wreath.position.set(side * (width / 2 + 0.05), baseHeight * 0.55, 0);
    wreath.rotation.y = (side * Math.PI) / 2;
    group.add(wreath);
  }

  return {
    group,
    signAnchor: new THREE.Vector3(0, signY, signZ),
    update(elapsed, boost) {
      face.emissiveIntensity = 0.75 + boost * (0.25 + 0.2 * Math.sin(elapsed * 7));
    },
  };
}

/** Wrapping-paper material for the cabinet base, or for a present. */
export function createWrapMaterial({ paper = '#a5121c', ink = '#f7e3b5', repeat = 2 } = {}) {
  const map = canvasTexture(256, 256, (g, w) => {
    g.fillStyle = paper;
    g.fillRect(0, 0, w, w);
    g.strokeStyle = ink;
    g.lineWidth = 5;
    g.lineCap = 'round';
    for (const [cx, cy, r] of [[64, 64, 34], [192, 192, 34], [192, 64, 12], [64, 192, 12]]) {
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const at = (d, o = 0) => [cx + Math.cos(a + o) * d, cy + Math.sin(a + o) * d];
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(...at(r));
        if (r > 20) {
          g.moveTo(...at(r, 0.32));
          g.lineTo(...at(r * 0.6));
          g.lineTo(...at(r, -0.32));
        }
        g.stroke();
      }
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  return new THREE.MeshStandardMaterial({ map, roughness: 0.45 });
}

/** A lumpy layer of settled snow. Its flat underside sits at y = 0. */
export function snowCap(width, depth, height, seed) {
  const geometry = new THREE.BoxGeometry(width, height, depth, 28, 4, Math.max(4, Math.round((28 * depth) / width)));
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) / width) * 2;
    const v = (p.getZ(i) / depth) * 2;
    const y = p.getY(i) / height + 0.5;
    const round = Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 6)) * Math.sqrt(Math.max(0, 1 - Math.abs(v) ** 6));
    const lump = 0.78 + 0.22 * Math.sin(u * 5 + seed) * Math.cos(v * 4 + seed * 2);
    const bulge = 1 + 0.03 * Math.sin(y * Math.PI);
    p.setXYZ(i, p.getX(i) * bulge, y * height * (0.15 + 0.85 * round) * lump, p.getZ(i) * bulge);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function signTexture(title) {
  return canvasTexture(1024, 276, (g, w, h) => {
    const night = g.createLinearGradient(0, 0, 0, h);
    night.addColorStop(0, '#0c3b2a');
    night.addColorStop(1, '#07231c');
    g.fillStyle = night;
    g.fillRect(0, 0, w, h);
    const random = createRandom(3);
    g.fillStyle = 'rgba(230,245,255,.55)';
    for (let i = 0; i < 70; i++) {
      g.beginPath();
      g.arc(random() * w, random() * h, 1.5 + random() * 3.5, 0, 7);
      g.fill();
    }
    let size = 170;
    do g.font = `900 ${(size -= 4)}px ${FONT}`; while (g.measureText(title).width > w * 0.9);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 22;
    g.strokeStyle = '#7d0d16';
    g.strokeText(title, w / 2, h / 2 + 8);
    g.fillStyle = '#ffe9bd';
    g.fillText(title, w / 2, h / 2 + 4);
  });
}

function createGarland(swags, material, random) {
  const points = swags.flatMap((s) => new THREE.CatmullRomCurve3(s).getSpacedPoints(26));
  const perPoint = 5;
  const needles = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.022, 0.13, 5).translate(0, 0.05, 0), material, points.length * perPoint,
  );
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  points.forEach((p, i) => {
    for (let k = 0; k < perPoint; k++) {
      dummy.position.copy(p);
      dummy.rotation.set(random() * 6.28, random() * 6.28, random() * 6.28);
      dummy.updateMatrix();
      needles.setMatrixAt(i * perPoint + k, dummy.matrix);
      needles.setColorAt(i * perPoint + k, color.setHSL(0, 0, 0.6 + random() * 0.4));
    }
  });
  return needles;
}

function createWreath(pine, red, gold, random, radius) {
  const wreath = new THREE.Group();
  const ring = Array.from({ length: 33 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0);
  });
  wreath.add(createGarland([ring, ring.map((p) => p.clone().multiplyScalar(0.88)), ring.map((p) => p.clone().multiplyScalar(1.1))], pine, random));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.5;
    wreath.add(mesh(new THREE.SphereGeometry(0.035, 12, 10), i % 2 ? red : gold, Math.cos(a) * radius, Math.sin(a) * radius, 0.09));
  }
  const bow = createBow(red, 0.2);
  bow.position.set(0, -radius, 0.12);
  wreath.add(bow);
  return wreath;
}

export function createBow(material, size) {
  const bow = new THREE.Group();
  for (const side of [-1, 1]) {
    const loop = mesh(new THREE.TorusGeometry(size * 0.42, size * 0.13, 8, 20), material, side * size * 0.45, size * 0.08, 0);
    loop.scale.set(1, 0.62, 1.3);
    loop.rotation.z = side * 0.35;
    const tail = mesh(new THREE.BoxGeometry(size * 0.2, size * 0.8, size * 0.07), material, side * size * 0.26, -size * 0.42, 0);
    tail.rotation.z = side * 0.4;
    bow.add(loop, tail);
  }
  bow.add(mesh(new THREE.SphereGeometry(size * 0.18, 12, 10), material));
  return bow;
}

function createSantaHat(red, snow, signW, y, z) {
  const hat = new THREE.Group();
  const brim = mesh(new THREE.TorusGeometry(0.19, 0.06, 10, 24), snow);
  brim.rotation.x = Math.PI / 2;
  // The cone flops over to one side as it rises.
  const cone = new THREE.CylinderGeometry(0.03, 0.19, 0.5, 24, 10, true).translate(0, 0.25, 0);
  const p = cone.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / 0.5;
    p.setX(i, p.getX(i) + t * t * 0.26);
    p.setY(i, p.getY(i) - t * t * t * 0.14);
  }
  cone.computeVertexNormals();
  const felt = red.clone();
  felt.roughness = 0.9;
  felt.metalness = 0;
  felt.side = THREE.DoubleSide;
  hat.add(brim, mesh(cone, felt), mesh(new THREE.SphereGeometry(0.075, 16, 12), snow, 0.27, 0.35, 0));
  hat.position.set(signW / 2 - 0.12, y + 0.02, z);
  hat.rotation.z = -0.28;
  return hat;
}
