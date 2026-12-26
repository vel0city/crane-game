import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture, createRandom, mesh, stripeTexture } from './util.js';
import { createBow, createWrapMaterial, snowCap } from './cabinet.js';
import { BULB_COLORS, WARM_WHITE } from './lights.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z);

/**
 * The square around the cabinet: snow, pines, a decorated tree, presents, a
 * snowman in a headset, and a village whose houses are snowed-in PCs.
 */
export function createVillage({ width, depth, baseHeight, glassHeight }, rig) {
  const group = new THREE.Group();
  group.name = 'village';
  const random = createRandom(42);
  const snow = new THREE.MeshStandardMaterial({ color: '#e8f0ff', roughness: 0.95 });

  group.add(createSky(), createGround(snow, width, depth), createForest(random));

  // Everything is placed out from the cabinet, so a larger cabinet still fits.
  const ox = width / 2 - 1;
  const oz = depth / 2 - 1;

  const houses = [
    [createTower(snow, 1.7, 3.5, 0), -3.9 - ox, -4.6 - oz, 0.42],
    [createMonitor(snow, 2.2, 'tree'), -6.7 - ox, -3.4 - oz, 0.75],
    [createTower(snow, 1.5, 2.6, 1), -1.5, -6.6 - oz, 0.12],
    [createMonitor(snow, 2.4, 'gg'), 1.6, -6.2 - oz, -0.15],
    [createTower(snow, 1.8, 3.9, 2), 6.9 + ox, -4.6 - oz, -0.62],
  ];
  for (const [house, x, z, turn] of houses) {
    house.position.set(x, 0, z);
    house.rotation.y = turn;
    group.add(house);
  }

  const tree = createChristmasTree(rig, v(3.4 + ox, 0, -2.9 - oz));
  group.add(tree.group);

  const snowman = createSnowman(snow);
  snowman.position.set(-2.35 - ox, 0, 0.7 + oz);
  snowman.rotation.y = 0.45;
  group.add(snowman);

  const presents = [
    [0.62, 0.5, '#11543a', '#f1d58a', 2.05, 0.3, 0.35],
    [0.44, 0.36, '#f4ead8', '#b3141f', 2.6, 0.95, -0.3],
    [0.5, 0.62, '#1d4f91', '#dcecff', 2.75, 0.05, 0.1],
  ];
  for (const [size, height, paper, ink, x, z, turn] of presents) {
    const present = createPresent(size, height, paper, ink);
    present.position.set(x + ox, 0, z + oz);
    present.rotation.y = turn;
    group.add(present);
  }

  // Lamp posts, and strings running from them over the square. The right-hand
  // side stays open, because the game's side view looks in from there.
  const cane = new THREE.MeshStandardMaterial({ map: stripeTexture('#fff6ee', '#d3202b', 1, 8), roughness: 0.35 });
  const roof = baseHeight + glassHeight + 0.2;
  const poleTop = Math.max(3.5, roof + 0.3);
  const poles = [[-4.2 - ox, 0.2], [3.9 + ox, 2.4 + oz], [-5 - ox, -3.3 - oz], [5.4 + ox, -3.5 - oz]];
  for (const [x, z] of poles) {
    group.add(mesh(new THREE.CylinderGeometry(0.06, 0.075, poleTop, 14), cane, x, poleTop / 2, z));
    group.add(mesh(snowCap(0.3, 0.3, 0.14, 2), snow, x, poleTop, z));
  }
  const at = ([x, z]) => v(x, poleTop - 0.06, z);
  const hook = (sx, sz) => v(sx * (width / 2 + 0.16), roof, sz * (depth / 2 + 0.16));
  rig.addSwag(at(poles[0]), hook(-1, 1), 0.42);
  rig.addSwag(hook(1, 1), at(poles[1]), 0.42);
  rig.addSwag(at(poles[2]), hook(-1, -1), 0.5, { colors: WARM_WHITE });
  rig.addSwag(hook(1, -1), at(poles[3]), 0.5, { colors: WARM_WHITE });
  rig.addSwag(at(poles[0]), at(poles[2]), 0.4);

  const moon = new THREE.DirectionalLight('#9dbbff', 0.55);
  moon.position.set(-6, 10, 7);
  // A warm pool of light on the cabinet, so the prizes stand out from the night.
  const spot = new THREE.SpotLight('#ffe6c4', 175, 16, 0.62, 0.7, 2);
  spot.position.set(1.6, 7.2, 4.6);
  spot.target.position.set(0, 1, 0);
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048);
  spot.shadow.bias = -0.0002;
  spot.shadow.normalBias = 0.03;
  const signGlow = new THREE.PointLight('#ffc27a', 9, 9, 2);
  signGlow.position.set(0, roof + 0.4, depth / 2 + 1.5);
  const treeGlow = new THREE.PointLight('#ff9f5a', 10, 7, 2);
  treeGlow.position.set(3 + ox, 1.6, -1 - oz);
  const villageGlow = new THREE.PointLight('#58b7ff', 12, 9, 2);
  villageGlow.position.set(-3.6 - ox, 1.6, -2.4 - oz);
  group.add(new THREE.HemisphereLight('#7f9fdc', '#31405f', 0.45), moon, spot, spot.target, signGlow, treeGlow, villageGlow);

  return { group, update: tree.update };
}

function createSky() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { moonDirection: { value: v(-0.24, 0.215, -0.95).normalize() } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        // Centred on the camera and drawn at the far plane, whatever that is.
        gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 moonDirection;
      varying vec3 vDir;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 c = mix(vec3(0.030, 0.072, 0.145), vec3(0.008, 0.018, 0.060), smoothstep(0.0, 0.55, h));
        // Aurora bands
        float x = atan(d.x, -d.z);
        float line = 0.2 + 0.06 * sin(x * 3.0 + 1.0) + 0.025 * sin(x * 9.0);
        float rise = h - line;
        float band = smoothstep(-0.015, 0.02, rise) * exp(-max(rise, 0.0) * 9.0);
        c += band * (0.55 + 0.45 * sin(x * 34.0 + sin(x * 11.0) * 2.0)) * vec3(0.02, 0.16, 0.11) * smoothstep(1.7, 0.4, abs(x));
        // Stars
        vec3 cell = floor(d * 130.0);
        float star = step(0.9965, hash(cell)) * smoothstep(0.5, 0.1, length(fract(d * 130.0) - 0.5));
        c += star * smoothstep(0.04, 0.3, h) * (0.4 + 0.6 * hash(cell + 3.0));
        // Moon
        float m = dot(d, moonDirection);
        c += smoothstep(0.9983, 0.9987, m) * vec3(0.95, 0.92, 0.8) + pow(max(m, 0.0), 220.0) * vec3(0.12, 0.15, 0.2);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 20), material);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  return sky;
}

function createGround(snow, width, depth) {
  const plane = new THREE.PlaneGeometry(60, 60, 150, 150).rotateX(-Math.PI / 2);
  const p = plane.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const away = Math.max(Math.abs(x) - width / 2, Math.abs(z) - depth / 2, 0);
    const far = THREE.MathUtils.smoothstep(away, 3, 14);
    const drift = Math.sin(x * 0.9 + z * 0.35) * Math.cos(z * 0.8 - x * 0.2);
    p.setY(i, -0.02 + THREE.MathUtils.smoothstep(away, 0.3, 2) * 0.02 * drift + far * (0.5 + drift * 0.45));
  }
  plane.computeVertexNormals();
  const ground = mesh(plane, snow);
  ground.castShadow = false;
  return ground;
}

/** One pine, base at y = 0 and one unit tall, with snow on its branch tips. */
function pineGeometry(tiers = 5) {
  const parts = [paint(new THREE.CylinderGeometry(0.035, 0.05, 0.2, 7).translate(0, 0.08, 0), () => '#4a3020')];
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const radius = THREE.MathUtils.lerp(0.33, 0.12, t);
    const height = THREE.MathUtils.lerp(0.34, 0.25, t);
    const cone = new THREE.ConeGeometry(radius, height, 27, 8, true);
    const p = cone.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const down = 0.5 - p.getY(k) / height;
      const angle = Math.atan2(p.getZ(k), p.getX(k));
      const jag = 1 + 0.14 * down * Math.cos(angle * 9 + i);
      p.setXYZ(k, p.getX(k) * jag, p.getY(k) - 0.035 * down * Math.cos(angle * 9 + i), p.getZ(k) * jag);
    }
    cone.translate(0, THREE.MathUtils.lerp(0.28, 0.875, t), 0);
    const base = THREE.MathUtils.lerp(0.28, 0.875, t) - height / 2;
    cone.computeVertexNormals();
    parts.push(paint(cone, (x, y, z) => {
      const down = 1 - (y - base) / height;
      return down + 0.12 * Math.sin(Math.atan2(z, x) * 5 + i * 2) > 0.84 ? '#e6f0ff' : '#1c5a3a';
    }));
  }
  return mergeGeometries(parts);
}

function paint(geometry, pick) {
  const p = geometry.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < p.count; i++) color.set(pick(p.getX(i), p.getY(i), p.getZ(i))).toArray(colors, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

const pineMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });

function createForest(random) {
  const count = 90;
  const trees = new THREE.InstancedMesh(pineGeometry(), pineMaterial(), count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    // An arc behind and beside the square; the camera's side stays open.
    const angle = THREE.MathUtils.lerp(-2.1, 2.1, (i + random()) / count);
    const distance = 11 + random() * 9;
    const height = 3 + random() * 3.4;
    dummy.position.set(Math.sin(angle) * distance, 0.2, -Math.cos(angle) * distance);
    dummy.rotation.y = random() * 6;
    dummy.scale.set(height * 0.95, height, height * 0.95);
    dummy.updateMatrix();
    trees.setMatrixAt(i, dummy.matrix);
  }
  return trees;
}

function createChristmasTree(rig, position) {
  const group = new THREE.Group();
  group.position.copy(position);
  const height = 3.3;
  const tree = mesh(pineGeometry(6), pineMaterial());
  tree.scale.set(height * 1.05, height, height * 1.05);
  group.add(tree);

  const radiusAt = (t) => THREE.MathUtils.lerp(1.17, 0.16, t);
  const spiral = Array.from({ length: 90 }, (_, i) => {
    const t = i / 89;
    const a = t * Math.PI * 11;
    return v(Math.cos(a) * radiusAt(t), 0.52 + t * 2.45, Math.sin(a) * radiusAt(t)).add(position);
  });
  rig.addStrand(spiral, { spacing: 0.27, size: 0.036 });

  const ball = new THREE.SphereGeometry(0.085, 16, 12);
  const materials = BULB_COLORS.slice(0, 4).map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.22, metalness: 0.45 }));
  for (let i = 0; i < 34; i++) {
    const t = i / 34;
    const a = i * 2.4;
    group.add(mesh(ball, materials[i % 4], Math.cos(a) * radiusAt(t) * 0.98, 0.4 + t * 2.4, Math.sin(a) * radiusAt(t) * 0.98));
  }

  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.11 : 0.26;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  const star = mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.03, bevelSegments: 2 }).center(),
    new THREE.MeshStandardMaterial({ color: '#ffcf4d', emissive: '#ffae1a', emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.4 }),
    0, height + 0.2, 0,
  );
  group.add(star);
  rig.addBulb(position.clone().add(v(0, height + 0.2, 0)), '#ffc65c', { size: 0.02, glow: 7 });
  return { group, update: (elapsed) => { star.rotation.y = Math.sin(elapsed * 0.6) * 0.6; } };
}

function createPresent(size, height, paper, ink) {
  const present = new THREE.Group();
  const ribbon = new THREE.MeshStandardMaterial({ color: ink, roughness: 0.4 });
  present.add(
    mesh(new RoundedBoxGeometry(size, height, size, 2, 0.02), createWrapMaterial({ paper, ink, repeat: 1.5 }), 0, height / 2, 0),
    mesh(new THREE.BoxGeometry(size * 0.16, height + 0.012, size + 0.012), ribbon, 0, height / 2, 0),
    mesh(new THREE.BoxGeometry(size + 0.012, height + 0.012, size * 0.16), ribbon, 0, height / 2, 0),
  );
  const bow = createBow(ribbon, size * 0.42);
  bow.position.y = height + size * 0.1;
  present.add(bow);
  return present;
}

function createSnowman(snow) {
  const group = new THREE.Group();
  const coal = new THREE.MeshStandardMaterial({ color: '#15171c', roughness: 0.6 });
  const carrot = new THREE.MeshStandardMaterial({ color: '#f0781e', roughness: 0.6 });
  const headset = new THREE.MeshStandardMaterial({ color: '#23262f', roughness: 0.4 });
  const rgb = new THREE.MeshStandardMaterial({ color: '#0c3', emissive: '#19ff8c', emissiveIntensity: 1.6 });
  const scarf = new THREE.MeshStandardMaterial({ color: '#1f7a4a', roughness: 0.9 });
  const ball = (r, y) => mesh(new THREE.SphereGeometry(r, 28, 20), snow, 0, y, 0);
  group.add(ball(0.42, 0.36), ball(0.31, 0.92), ball(0.23, 1.36));

  const scarfRing = mesh(new THREE.TorusGeometry(0.21, 0.055, 10, 24), scarf, 0, 1.17, 0);
  scarfRing.rotation.x = Math.PI / 2;
  const scarfTail = mesh(new THREE.BoxGeometry(0.11, 0.34, 0.04), scarf, 0.13, 1.0, 0.29);
  scarfTail.rotation.x = -0.2;
  const nose = mesh(new THREE.ConeGeometry(0.035, 0.24, 10), carrot, 0, 1.36, 0.32);
  nose.rotation.x = Math.PI / 2;
  group.add(scarfRing, scarfTail, nose);
  for (const x of [-0.08, 0.08]) group.add(mesh(new THREE.SphereGeometry(0.028, 10, 8), coal, x, 1.44, 0.205));
  for (let i = -2; i <= 2; i++) group.add(mesh(new THREE.SphereGeometry(0.016, 8, 6), coal, i * 0.045, 1.265 + i * i * 0.008, 0.205));
  for (const y of [0.83, 0.98]) group.add(mesh(new THREE.SphereGeometry(0.027, 10, 8), coal, 0, y, 0.305));

  const band = mesh(new THREE.TorusGeometry(0.25, 0.025, 8, 28, Math.PI), headset, 0, 1.38, 0);
  group.add(band);
  for (const side of [-1, 1]) {
    const cup = mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.07, 20), headset, side * 0.245, 1.36, 0);
    const ring = mesh(new THREE.TorusGeometry(0.062, 0.012, 8, 20), rgb, side * 0.285, 1.36, 0);
    cup.rotation.z = Math.PI / 2;
    ring.rotation.y = Math.PI / 2;
    const arm = mesh(new THREE.CylinderGeometry(0.014, 0.022, 0.55, 6), coal, side * 0.48, 1.05, 0.05);
    arm.rotation.z = side * -1.05;
    group.add(cup, ring, arm);
  }
  const mic = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.2, 6), headset, -0.2, 1.27, 0.13);
  mic.rotation.set(Math.PI / 2, 0, -0.35);
  group.add(mic, mesh(new THREE.SphereGeometry(0.026, 10, 8), headset, -0.165, 1.27, 0.235));
  return group;
}

/** A tower PC as a tall house: lit windows, fan rings and a front door. */
function createTower(snow, width, height, variant) {
  const group = new THREE.Group();
  const depth = width * 1.25;
  const glow = ['#38d6ff', '#ff5fd0', '#5dff9b'][variant % 3];
  const map = canvasTexture(384, Math.round((384 * height) / width), (g, w, h) => {
    g.fillStyle = '#1b2130';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#252d40';
    g.fillRect(w * 0.06, w * 0.06, w * 0.88, h - w * 0.12);
    // Drive bays double as rows of windows.
    const rows = Math.floor((h - w * 1.2) / (w * 0.21));
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < 3; col++) {
        g.fillStyle = (row * 5 + col * 3 + variant) % 4 ? '#ffc978' : '#3a4256';
        g.fillRect(w * (0.14 + col * 0.26), w * (0.16 + row * 0.21), w * 0.2, w * 0.12);
      }
    }
    // Fan
    const cy = h - w * 0.72;
    for (const [r, style, line] of [[0.24, glow, 9], [0.2, '#0e121c', 16]]) {
      g.strokeStyle = style;
      g.lineWidth = line;
      g.beginPath();
      g.arc(w / 2, cy, w * r, 0, 7);
      g.stroke();
    }
    g.fillStyle = glow;
    for (let i = 0; i < 7; i++) {
      g.globalAlpha = 0.4;
      g.beginPath();
      g.ellipse(w / 2 + Math.cos(i * 0.9) * w * 0.09, cy + Math.sin(i * 0.9) * w * 0.09, w * 0.075, w * 0.026, i * 0.9 + 0.5, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    // Door
    g.fillStyle = '#a5202a';
    g.fillRect(w * 0.39, h - w * 0.36, w * 0.22, w * 0.36);
    g.fillStyle = '#ffd98c';
    g.fillRect(w * 0.44, h - w * 0.31, w * 0.12, w * 0.1);
  });
  const shell = new THREE.MeshStandardMaterial({ color: '#232a3b', roughness: 0.5, metalness: 0.3 });
  const front = new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.75, roughness: 0.6 });
  group.add(
    mesh(new RoundedBoxGeometry(width, height, depth, 3, 0.06), shell, 0, height / 2, 0),
    mesh(new THREE.PlaneGeometry(width * 0.94, height * 0.97), front, 0, height / 2, depth / 2 + 0.006, false),
    mesh(snowCap(width + 0.12, depth + 0.12, 0.34, variant + 3), snow, 0, height - 0.03, 0),
    mesh(snowCap(width + 0.7, 0.7, 0.22, variant), snow, 0, 0, depth / 2 + 0.1),
  );
  return group;
}

const PIXEL_TREE = ['....Y....', '....G....', '...GRG...', '...GGG...', '..GGGBG..', '..RGGGG..', '.GGGYGGG.', 'GGBGGGGRG', '....N....'];

/** An old CRT monitor as a cottage. */
function createMonitor(snow, width, show) {
  const group = new THREE.Group();
  const height = width * 0.82;
  const map = canvasTexture(320, 240, (g, w, h) => {
    g.fillStyle = '#062a3a';
    g.fillRect(0, 0, w, h);
    if (show === 'tree') {
      const colors = { G: '#43e07c', R: '#ff5148', Y: '#ffe05c', B: '#5ab8ff', N: '#b57a45' };
      PIXEL_TREE.forEach((row, y) => [...row].forEach((c, x) => {
        g.fillStyle = colors[c] ?? 'transparent';
        g.fillRect(70 + x * 20, 24 + y * 21, 20, 21);
      }));
    } else {
      g.fillStyle = '#7dffb0';
      g.textAlign = 'center';
      g.font = 'bold 104px monospace';
      g.fillText('GG', w / 2, 128);
      g.font = 'bold 26px monospace';
      g.fillText('HAPPY HOLIDAYS', w / 2, 184);
    }
    g.fillStyle = 'rgba(0,0,0,.22)';
    for (let y = 0; y < h; y += 5) g.fillRect(0, y, w, 2);
  });
  const beige = new THREE.MeshStandardMaterial({ color: '#b9ad97', roughness: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: '#3a3833', roughness: 0.6 });
  const screen = new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 1, roughness: 0.25 });
  const y = 0.3 + height / 2;
  const back = mesh(new THREE.CylinderGeometry(width * 0.36, width * 0.62, width * 0.5, 4, 1).rotateY(Math.PI / 4).rotateX(-Math.PI / 2), beige, 0, y, -width * 0.4);
  back.scale.y = 0.85;
  group.add(
    mesh(new RoundedBoxGeometry(width, height, width * 0.36, 4, 0.08), beige, 0, y, 0),
    back,
    mesh(new RoundedBoxGeometry(width * 0.84, height * 0.76, 0.04, 2, 0.02), dark, 0, y + height * 0.05, width * 0.18, false),
    mesh(new THREE.PlaneGeometry(width * 0.76, height * 0.67), screen, 0, y + height * 0.05, width * 0.18 + 0.024, false),
    mesh(new THREE.CylinderGeometry(width * 0.2, width * 0.3, 0.34, 20), beige, 0, 0.15, 0),
    mesh(snowCap(width + 0.08, width * 0.46, 0.28, 6), snow, 0, 0.3 + height - 0.03, 0),
  );
  return group;
}
