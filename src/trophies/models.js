// The eight trophies. Each entry is authored in its own space with Y up and its
// front towards +z; index.js recentres the model and its colliders together.
import * as THREE from 'three';
import {
  ball, black, block, bow, candyCane, drawnMat, felt, fur, glow, gold, mat, mesh,
  plinth, ring, rod, santaHat, steel, tube,
} from './kit.js';

const { PI, sin, cos } = Math;

function group(...parts) {
  const g = new THREE.Group();
  if (parts.length) g.add(...parts.flat());
  return g;
}
function place(object, at, rot = [0, 0, 0], scale = 1) {
  object.position.set(...at);
  object.rotation.set(...rot);
  object.scale.setScalar(scale);
  return object;
}
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

function cableWreath() {
  const R = 0.27;
  const greens = ['#157a3c', '#1f9d4d', '#0e5c2f', '#2fb866', '#157a3c', '#1f9d4d', '#d3203a'];
  const g = group();
  greens.forEach((color, c) => {
    const twist = [5, 7, 4, 6, 8, 3, 5][c];
    const phase = (c / greens.length) * PI * 2;
    const pts = range(72, (i) => {
      const a = (i / 72) * PI * 2;
      const wob = 0.05 + 0.008 * sin(a * 3 + c * 2);
      const rr = R + wob * cos(a * twist + phase);
      return [rr * cos(a), rr * sin(a), wob * sin(a * twist + phase)];
    });
    g.add(tube(pts, 0.021, mat(color, { rough: 0.42 }), { closed: true, segments: 260, radial: 8 }));
  });
  // Zip ties, because someone did try.
  for (const a of [0.5, 2.45, 3.7, 5.7]) {
    g.add(place(ring(0.082, 0.009, gold()), [R * cos(a), R * sin(a), 0], [PI / 2, 0, a, 'ZXY']));
  }
  // Status LEDs as fairy lights.
  range(11, (i) => {
    const a = (i / 11) * PI * 2 + 0.2;
    const r = R + 0.035 * (i % 2 ? 1 : -1);
    g.add(ball(0.017, glow(['#ffd24a', '#ff5a4a', '#5ad1ff'][i % 3]), { at: [r * cos(a), r * sin(a), 0.07] }));
  });
  // Two loose ends that go nowhere.
  for (const [x, len, tilt] of [[-0.075, 0.07, -0.25], [0.085, 0.12, 0.2]]) {
    const ex = x + sin(tilt) * len;
    const y = -R - 0.05;
    g.add(tube([[x * 0.6, y + 0.02, 0.05], [x, y - len * 0.45, 0.07], [ex, y - len, 0.05]], 0.0155, mat('#2fb866', { rough: 0.42 })));
    const plug = group(
      block(0.05, 0.075, 0.04, mat('#dff3ff', { rough: 0.1, transparent: true, opacity: 0.72 }), { round: 0.006 }),
      range(4, (i) => block(0.006, 0.03, 0.004, gold(), { at: [-0.015 + i * 0.01, -0.02, 0.021], round: 0.001 })),
    );
    g.add(place(plug, [ex, y - len - 0.03, 0.05], [0, 0, tilt]));
  }
  g.add(place(bow(0.2, felt()), [0, -R + 0.02, 0.1]));
  return g;
}

function duck() {
  const yellow = mat('#ffc91f', { rough: 0.22 });
  const orange = mat('#f5761a', { rough: 0.35 });
  const body = new THREE.SphereGeometry(0.25, 48, 32);
  const p = body.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    const back = Math.max(0, -z / 0.25);
    p.setXYZ(i, p.getX(i) * (1 - 0.45 * back * back), p.getY(i) * 0.78 + 0.17 * back ** 3, z * 1.18);
  }
  body.computeVertexNormals();
  const g = group(mesh(body, yellow), ball(0.175, yellow, { at: [0, 0.27, 0.12] }));
  for (const s of [-1, 1]) {
    g.add(ball(0.13, yellow, { at: [s * 0.215, 0.02, -0.04], scale: [0.35, 0.72, 1.15], rot: [0.25, s * 0.1, 0] }));
    g.add(ball(0.03, black(), { at: [s * 0.068, 0.305, 0.262], scale: [1, 1.2, 0.6] }));
    g.add(ball(0.009, glow('#ffffff', 0.6), { at: [s * 0.068 + 0.01, 0.32, 0.281] }));
    g.add(ring(0.056, 0.0075, gold(), { at: [s * 0.072, 0.302, 0.292], rot: [0, s * 0.16, 0] }));
    g.add(tube([[s * 0.126, 0.31, 0.283], [s * 0.18, 0.315, 0.2], [s * 0.176, 0.305, 0.1]], 0.006, gold()));
  }
  g.add(tube([[-0.018, 0.308, 0.298], [0, 0.316, 0.302], [0.018, 0.308, 0.298]], 0.006, gold()));
  g.add(ball(0.075, orange, { at: [0, 0.236, 0.3], scale: [1.05, 0.3, 1] }));
  g.add(ball(0.062, orange, { at: [0, 0.212, 0.285], scale: [0.95, 0.28, 0.9] }));
  g.add(place(santaHat(0.12, 0.23), [0.015, 0.4, 0.1], [-0.12, 0, -0.14]));
  return g;
}

function lagSnail() {
  const skin = mat('#9ad15b', { rough: 0.5 });
  const g = group(plinth('Highest ping', 0.56, 0.3));
  g.add(tube([[-0.31, 0.012, 0], [-0.15, 0.045, 0], [0.08, 0.05, 0], [0.2, 0.08, 0], [0.25, 0.19, 0], [0.265, 0.27, 0]],
    (t) => (t < 0.75 ? 0.012 + 0.058 * Math.min(1, t * 3.2) : 0.07 + 0.012 * sin(((t - 0.75) / 0.25) * PI)), skin, { segments: 60, radial: 20 }));
  g.add(ball(0.078, skin, { at: [0.268, 0.285, 0] }));
  for (const s of [-1, 1]) {
    g.add(tube([[0.27, 0.33, s * 0.035], [0.285, 0.4, s * 0.055], [0.3, 0.45, s * 0.065]], 0.012, skin));
    g.add(ball(0.036, fur(), { at: [0.303, 0.465, s * 0.067] }));
    g.add(ball(0.017, black(), { at: [0.331, 0.462, s * 0.072] }));
    // Half-shut lids: it has been a long loading screen.
    g.add(mesh(new THREE.SphereGeometry(0.039, 24, 12, 0, PI * 2, 0, PI * 0.42), skin, { at: [0.303, 0.466, s * 0.067] }));
    g.add(tube([[0.335, 0.262, s * 0.04], [0.347, 0.255, s * 0.018], [0.349, 0.258, 0]], 0.005, black()));
  }
  g.add(ring(0.078, 0.026, felt(), { at: [0.24, 0.185, 0], rot: [PI / 2 - 0.1, 0.1, 0] }));
  g.add(block(0.05, 0.15, 0.022, felt(), { at: [0.268, 0.11, 0.075], rot: [0.12, 0, 0.18], round: 0.008 }));
  // The shell is a loading spinner.
  g.add(ball(0.2, mat('#2c4fd0', { rough: 0.25 }), { at: [-0.06, 0.24, 0], scale: [1, 1, 0.52] }));
  g.add(ring(0.196, 0.02, gold(), { at: [-0.06, 0.24, 0] }));
  const dots = range(8, () => new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#bfe0ff', roughness: 0.4 }));
  for (const s of [-1, 1]) {
    dots.forEach((m, i) => {
      const a = (i / 8) * PI * 2;
      g.add(ball(0.027, m, { at: [-0.06 + 0.122 * cos(a), 0.24 + 0.122 * sin(a), s * 0.084], scale: [1, 1, 0.5] }));
    });
  }
  g.userData.tick = (t) => dots.forEach((m, i) => {
    const age = (((i + Math.floor(t * 5)) % 8) + 8) % 8 / 7;
    m.emissiveIntensity = 0.05 + 1.1 * age * age;
    m.color.setScalar(0.22 + 0.78 * age);
  });
  g.userData.tick(0);
  return g;
}

function blueScreen() {
  const beige = mat('#d9cdb0', { rough: 0.55 });
  const dark = mat('#b5a888', { rough: 0.6 });
  const screen = drawnMat('bsod', 1024, 768, (c, W, H) => {
    c.fillStyle = '#0a55d8';
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#fff';
    c.font = '700 250px "Trebuchet MS", "DejaVu Sans", sans-serif';
    c.fillText(':(', 90, 290);
    c.font = '600 58px "Trebuchet MS", "DejaVu Sans", sans-serif';
    ['Your holidays ran into', 'a problem and need', 'more cookies.'].forEach((line, i) => c.fillText(line, 96, 420 + i * 74));
    c.font = '600 44px "Trebuchet MS", "DejaVu Sans", sans-serif';
    c.fillText('0% merry', 96, 680);
  }, { rough: 0.2 });
  if (screen.map && !screen.emissiveMap) {
    screen.emissiveMap = screen.map;
    screen.emissive.set('#ffffff');
    screen.emissiveIntensity = 0.75;
  }
  const back = mesh(new THREE.CylinderGeometry(0.2, 0.36, 0.26, 4, 1), dark, { at: [0, 0.31, -0.2], rot: [-PI / 2, 0, 0] });
  back.geometry.rotateY(PI / 4);
  const g = group(
    block(0.62, 0.52, 0.2, beige, { at: [0, 0.32, 0], round: 0.035 }),
    back,
    block(0.53, 0.42, 0.03, mat('#2a2a2c', { rough: 0.5 }), { at: [0, 0.34, 0.091], round: 0.014 }),
    mesh(new THREE.PlaneGeometry(0.49, 0.37), screen, { at: [0, 0.34, 0.108] }),
    rod(0.13, 0.06, dark, { at: [0, 0.035, -0.04] }),
    block(0.42, 0.035, 0.32, beige, { at: [0, 0, -0.03], round: 0.015 }),
    ball(0.011, glow('#61ff7e'), { at: [0.25, 0.092, 0.1] }),
  );
  // Snow on top.
  for (const [x, z, r] of [[-0.24, 0, 0.075], [-0.12, 0.02, 0.095], [0.02, -0.01, 0.105], [0.15, 0.02, 0.085], [0.25, 0, 0.07]]) {
    g.add(ball(r, fur(), { at: [x, 0.575, z], scale: [1.25, 0.42, 1.02] }));
  }
  // Fairy lights sagging around the bezel.
  const bulbs = range(4, (i) => new THREE.MeshStandardMaterial({
    color: ['#ff4136', '#ffd23f', '#2ecc71', '#ff7ac8'][i], emissive: ['#ff4136', '#ffd23f', '#2ecc71', '#ff7ac8'][i], roughness: 0.3,
  }));
  const corners = [[-0.29, 0.555], [0.29, 0.555], [0.29, 0.1], [-0.29, 0.1]];
  const line = [];
  corners.forEach(([x, y], k) => {
    const [nx, ny] = corners[(k + 1) % 4];
    const n = k % 2 ? 6 : 8;
    range(n, (i) => {
      const t = i / n;
      line.push([x + (nx - x) * t, y + (ny - y) * t - (k % 2 ? 0 : 0.022 * sin(t * PI * 4) ** 2), 0.112]);
    });
  });
  g.add(tube(line, 0.006, mat('#145c33', { rough: 0.5 }), { closed: true, segments: 180, radial: 6 }));
  line.forEach(([x, y, z], i) => i % 2 === 0 && g.add(ball(0.017, bulbs[(i / 2) % 4], { at: [x, y - 0.014, z + 0.008], scale: [1, 1.35, 1] })));
  g.userData.tick = (t) => bulbs.forEach((m, i) => { m.emissiveIntensity = 0.35 + 1.1 * (0.5 + 0.5 * sin(t * 3 + i * PI / 2)); });
  g.userData.tick(0);
  return g;
}

function rageQuitGinger() {
  const dough = mat('#a85a24', { rough: 0.85 });
  const icing = mat('#fff9f0', { rough: 0.5 });
  const T = 0.075;
  // Head outline with a scalloped bite out of the top right.
  const outline = new THREE.Shape();
  const r = 0.155;
  outline.absarc(0, 0, r, 1.35, 0.35 + PI * 2, false);
  const p0 = [r * cos(0.35), r * sin(0.35)];
  const p3 = [r * cos(1.35), r * sin(1.35)];
  const mid = (t) => [p0[0] + (p3[0] - p0[0]) * t - 0.045 * sin(PI * t), p0[1] + (p3[1] - p0[1]) * t - 0.045 * sin(PI * t)];
  [1 / 3, 2 / 3, 1].forEach((t) => {
    const [x, y] = t === 1 ? p3 : mid(t);
    const [cx, cy] = mid(t - 1 / 6);
    outline.quadraticCurveTo(cx - 0.034, cy - 0.034, x, y);
  });
  const headGeo = new THREE.ExtrudeGeometry(outline, { depth: T - 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.015, bevelSegments: 3, curveSegments: 40 });
  headGeo.translate(0, 0, -(T - 0.03) / 2);
  const limb = (x, y, len, rad, tilt) =>
    mesh(new THREE.CapsuleGeometry(rad, len, 8, 24), dough, { at: [x, y, 0], rot: [0, 0, tilt], scale: [1, 1, T / 2 / rad] });
  const g = group(
    mesh(headGeo, dough, { at: [0, 0.24, 0] }),
    limb(0, 0, 0.1, 0.12, 0),
    limb(-0.165, 0.06, 0.15, 0.056, 1.15),
    limb(0.165, 0.06, 0.15, 0.056, -1.15),
    limb(-0.075, -0.19, 0.14, 0.064, -0.22),
    limb(0.075, -0.19, 0.14, 0.064, 0.22),
  );
  const z = T / 2 + 0.004;
  const pipe = (pts, w = 0.0085) => tube(pts.map(([x, y, d = 0]) => [x, y, z + d]), w, icing, { segments: 40, radial: 8 });
  const zig = (cx, cy, a, w) => pipe(range(9, (i) => {
    const u = (i / 8 - 0.5) * w;
    const v = i % 2 ? 0.013 : -0.013;
    return [cx + u * cos(a) - v * sin(a), cy + u * sin(a) + v * cos(a), -0.012 * (Math.abs(i - 4) / 4) ** 2];
  }));
  g.add(zig(-0.236, 0.092, 1.15, 0.088), zig(0.236, 0.092, -1.15, 0.088), zig(-0.1, -0.262, -0.22, 0.1), zig(0.1, -0.262, 0.22, 0.1));
  g.add(pipe([[-0.092, 0.292], [-0.035, 0.262]], 0.0115), pipe([[0.085, 0.285], [0.035, 0.262]], 0.0115));
  for (const s of [-1, 1]) g.add(ball(0.019, black(), { at: [s * 0.052, 0.238, z], scale: [1, 1, 0.5] }));
  g.add(pipe([[-0.06, 0.158], [-0.03, 0.18], [0, 0.186], [0.03, 0.18], [0.06, 0.158]], 0.0095));
  // WASD keycaps for buttons.
  for (const [key, x, y] of [['W', 0, 0.058], ['A', -0.05, 0.008], ['S', 0, 0.008], ['D', 0.05, 0.008]]) {
    const top = drawnMat(`key:${key}`, 128, 128, (c) => {
      c.fillStyle = '#d3203a';
      c.fillRect(0, 0, 128, 128);
      c.fillStyle = '#fff';
      c.font = '800 84px "Trebuchet MS", "DejaVu Sans", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(key, 64, 70);
    }, { rough: 0.4 });
    g.add(block(0.045, 0.045, 0.026, mat('#9c1428', { rough: 0.45 }), { at: [x, y, z + 0.006], round: 0.006 }));
    g.add(mesh(new THREE.PlaneGeometry(0.034, 0.034), top, { at: [x, y, z + 0.0195] }));
  }
  // Headset, still on. The cable is not plugged into anything any more.
  g.add(ring(0.172, 0.015, black(), { at: [0, 0.245, 0], arc: PI }));
  for (const s of [-1, 1]) {
    g.add(rod(0.05, 0.04, black(), { at: [s * 0.172, 0.235, 0], rot: [0, 0, PI / 2] }));
    g.add(rod(0.03, 0.044, gold(), { at: [s * 0.174, 0.235, 0], rot: [0, 0, PI / 2] }));
  }
  g.add(tube([[-0.172, 0.2, 0.02], [-0.15, 0.15, 0.06], [-0.09, 0.135, 0.07]], 0.007, black()), ball(0.015, black(), { at: [-0.085, 0.135, 0.07] }));
  // Half a controller in the raised fist.
  const pad = group(
    block(0.1, 0.07, 0.04, black(), { round: 0.018 }),
    mesh(new THREE.CapsuleGeometry(0.024, 0.05, 6, 16), black(), { at: [-0.045, -0.04, 0], rot: [0, 0, -0.35] }),
    rod(0.014, 0.02, steel(), { at: [-0.022, 0.008, 0.024], rot: [PI / 2, 0, 0] }),
    ball(0.009, glow('#ffd23f'), { at: [0.02, 0.014, 0.021] }),
    ball(0.009, glow('#5ad1ff'), { at: [0.034, -0.004, 0.021] }),
    tube([[0.05, 0.02, 0], [0.075, 0.03, 0.005], [0.085, 0.01, 0]], 0.005, mat('#d3203a')),
    tube([[0.05, -0.012, 0], [0.07, -0.02, -0.005], [0.09, -0.012, 0]], 0.005, mat('#ffd23f')),
  );
  g.add(place(pad, [0.3, 0.155, 0.05], [0, 0, 0.35]));
  return g;
}

function blitzenCan() {
  const label = drawnMat('blitzen', 2048, 1024, (c, W, H) => {
    c.fillStyle = '#0d6b3f';
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#c81e35';
    c.beginPath();
    c.moveTo(0, H * 0.7);
    for (let i = 0; i <= 16; i++) c.lineTo((W * i) / 16, H * (i % 2 ? 0.62 : 0.72));
    c.lineTo(W, H);
    c.lineTo(0, H);
    c.fill();
    c.fillStyle = '#fff8f0';
    c.textAlign = 'center';
    c.font = '800 150px "Trebuchet MS", "DejaVu Sans", sans-serif';
    c.fillText('BLITZEN', W / 2, H * 0.86);
    c.font = '700 54px "Trebuchet MS", "DejaVu Sans", sans-serif';
    c.fillText('100% caffeine, 0% sleep', W / 2, H * 0.94);
    c.font = '800 96px "Trebuchet MS", "DejaVu Sans", sans-serif';
    c.textBaseline = 'middle';
    for (const x of [0, W]) {
      c.fillText('SERVING SIZE:', x, H * 0.3);
      c.fillText('ONE LAN PARTY', x, H * 0.42);
    }
  }, { rough: 0.28, metal: 0.35 });
  const brown = mat('#7b4a24', { rough: 0.7 });
  const g = group(
    mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.4, 64, 1, true), label, { rot: [0, PI, 0] }),
    mesh(new THREE.CylinderGeometry(0.125, 0.15, 0.035, 64), steel(), { at: [0, 0.2175, 0] }),
    mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.035, 64), steel(), { at: [0, -0.2175, 0] }),
    ring(0.122, 0.008, steel(), { at: [0, 0.236, 0], rot: [PI / 2, 0, 0] }),
    ring(0.026, 0.007, steel(), { at: [0, 0.245, 0.045], rot: [PI / 2, 0, 0], scale: [1, 1.3, 1] }),
    ball(0.052, glow('#ff2a2a', 0.7), { at: [0, 0.035, 0.18] }),
  );
  for (const s of [-1, 1]) {
    // Wide awake.
    g.add(ball(0.046, fur(), { at: [s * 0.058, 0.115, 0.128], scale: [1, 1.15, 0.55] }));
    g.add(ball(0.015, black(), { at: [s * 0.052, 0.112, 0.154] }));
    g.add(ball(0.05, brown, { at: [s * 0.185, 0.165, 0], rot: [0, 0, s * 0.5], scale: [1.25, 0.6, 0.45] }));
    const taper = (a, b) => (t) => a + (b - a) * t;
    g.add(tube([[s * 0.075, 0.225, 0], [s * 0.11, 0.32, 0], [s * 0.2, 0.39, 0.01], [s * 0.21, 0.5, 0.03]], taper(0.021, 0.011), gold()));
    g.add(tube([[s * 0.12, 0.33, 0], [s * 0.1, 0.4, 0.01], [s * 0.11, 0.46, 0.02]], taper(0.016, 0.01), gold()));
    g.add(tube([[s * 0.19, 0.385, 0.01], [s * 0.25, 0.4, 0.01], [s * 0.285, 0.45, 0.02]], taper(0.016, 0.01), gold()));
    for (const at of [[s * 0.21, 0.5, 0.03], [s * 0.11, 0.46, 0.02], [s * 0.285, 0.45, 0.02]]) g.add(ball(0.0125, gold(), { at }));
  }
  return g;
}

function gpu() {
  const shroud = mat('#23262d', { rough: 0.4, metal: 0.3 });
  const trim = mat('#d3203a', { rough: 0.35, metal: 0.2 });
  const card = group(
    block(0.76, 0.3, 0.1, shroud, { round: 0.02 }),
    block(0.74, 0.285, 0.02, steel(), { at: [0, 0, -0.058], round: 0.006 }),
    block(0.018, 0.36, 0.13, steel(), { at: [-0.392, -0.01, 0], round: 0.004 }),
    block(0.2, 0.05, 0.012, mat('#0c5a35'), { at: [-0.18, -0.168, -0.04], round: 0.002 }),
    range(14, (i) => block(0.008, 0.032, 0.015, gold(), { at: [-0.27 + i * 0.0138, -0.174, -0.04], round: 0.001 })),
  );
  range(3, (i) => {
    const x = -0.245 + i * 0.245;
    card.add(ring(0.108, 0.009, trim, { at: [x, 0, 0.052] }));
    card.add(rod(0.103, 0.006, black(), { at: [x, 0, 0.05], rot: [PI / 2, 0, 0] }));
    const fan = group(
      range(9, (k) => {
        const a = (k / 9) * PI * 2;
        return block(0.074, 0.032, 0.006, mat('#6b7280', { rough: 0.4 }), { at: [0.058 * cos(a), 0.058 * sin(a), 0], rot: [0.5, 0, a], round: 0.002 });
      }),
      rod(0.028, 0.016, gold(), { rot: [PI / 2, 0, 0] }),
    );
    fan.name = 'fan';
    fan.userData.moves = true; // keep separate when index.js merges the model
    card.add(place(fan, [x, 0, 0.062]));
  });
  // Gift ribbon, bow and the price tag nobody peeled off.
  const ribbon = mat('#1f9d4d', { rough: 0.45 });
  card.add(block(0.045, 0.312, 0.142, ribbon, { at: [0.1225, 0, -0.004], round: 0.004 }));
  card.add(place(bow(0.21, ribbon), [0.1225, 0.17, 0.02]));
  const tag = drawnMat('pricetag', 512, 300, (c, W, H) => {
    c.fillStyle = '#fff8e8';
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#b3122a';
    c.textAlign = 'center';
    c.font = '800 120px "Trebuchet MS", "DejaVu Sans", sans-serif';
    c.fillText('$$$$', W / 2, 140);
    c.font = '700 58px "Trebuchet MS", "DejaVu Sans", sans-serif';
    c.fillText('36 easy payments', W / 2, 235, W * 0.92);
  });
  card.add(place(group(
    block(0.17, 0.1, 0.008, fur(), { round: 0.003 }),
    mesh(new THREE.PlaneGeometry(0.164, 0.094), tag, { at: [0, 0, 0.0045] }),
  ), [0.29, 0.135, 0.078], [0, 0, -0.16]));
  const g = group(
    plinth('Still paying it off', 0.6, 0.28),
    place(card, [0, 0.245, 0], [0, 0, -0.07]),
    block(0.05, 0.12, 0.09, steel(), { at: [-0.25, 0.05, 0], round: 0.005 }),
    // GPU sag fixed the festive way.
    candyCane([[0.27, 0, 0.1], [0.27, 0.1, 0.1], [0.27, 0.15, 0.1], [0.255, 0.18, 0.1], [0.225, 0.18, 0.1], [0.21, 0.15, 0.1]], 0.017),
    candyCane([[0.27, 0, -0.02], [0.27, 0.05, -0.02], [0.27, 0.1, -0.02]], 0.02),
  );
  g.userData.tick = (t, root) => root.getObjectsByProperty('name', 'fan').forEach((f, i) => { f.rotation.z = -t * (2.2 + i * 0.4); });
  return g;
}

function cup404() {
  const missing = drawnMat('missing', 512, 256, (c, W, H) => {
    const s = 32;
    for (let y = 0; y < H / s; y++) {
      for (let x = 0; x < W / s; x++) {
        c.fillStyle = (x + y) % 2 ? '#ff00dc' : '#0b0b0d';
        c.fillRect(x * s, y * s, s, s);
      }
    }
  }, { rough: 0.35, side: THREE.DoubleSide });
  if (missing.map) missing.map.magFilter = THREE.NearestFilter;
  const bowl = [[0.03, 0.14], [0.075, 0.155], [0.125, 0.2], [0.155, 0.28], [0.17, 0.4], [0.178, 0.42], [0.163, 0.42], [0.145, 0.29], [0.11, 0.215], [0, 0.185]];
  const stem = [[0.115, 0], [0.115, 0.022], [0.06, 0.04], [0.026, 0.075], [0.04, 0.1], [0.026, 0.125], [0.034, 0.15], [0, 0.15]];
  const lathe = (pts, m) => mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 64), m);
  const g = group(
    plinth('404: trophy not found', 0.4, 0.3, 0.14),
    lathe(bowl, missing),
    lathe(stem, gold()),
    ring(0.171, 0.012, gold(), { at: [0, 0.42, 0], rot: [PI / 2, 0, 0] }),
  );
  for (const s of [-1, 1]) {
    g.add(tube([[s * 0.165, 0.375, 0], [s * 0.245, 0.4, 0], [s * 0.285, 0.33, 0], [s * 0.235, 0.24, 0], [s * 0.135, 0.215, 0]], 0.017, gold()));
  }
  g.add(place(santaHat(0.1, 0.2), [0.115, 0.462, 0.03], [0.05, 0, -0.42]));
  return g;
}

// Colliders are rough on purpose: a few primitives each, enough for a claw to grip.
const box = (half, pos = [0, 0, 0], rot = [0, 0, 0]) => ({ shape: 'box', half, pos, rot });
const sphere = (radius, pos = [0, 0, 0]) => ({ shape: 'sphere', radius, pos });
const cylinder = (radius, halfHeight, pos = [0, 0, 0], rot = [0, 0, 0]) => ({ shape: 'cylinder', radius, halfHeight, pos, rot });

// GUESS: mass, friction, restitution and difficulty are first estimates. They
// need tuning once the real claw exists.
export const MODELS = [
  {
    id: 'cable-wreath', name: 'The Cable Management Award',
    tagline: 'Festive. Tangled. Load-bearing.',
    grabTip: 'Aim for the hole in the middle.',
    difficulty: 1, mass: 0.6, friction: 0.9, restitution: 0.1,
    build: cableWreath,
    colliders: [
      ...range(10, (i) => {
        const a = (i / 10) * PI * 2;
        return cylinder(0.072, 0.09, [0.27 * cos(a), 0.27 * sin(a), 0], [0, 0, a]);
      }),
      box([0.11, 0.09, 0.03], [0, -0.28, 0.1]),
      box([0.03, 0.09, 0.025], [0.1, -0.44, 0.05], [0, 0, 0.2]),
    ],
  },
  {
    id: 'blitzen-can', name: 'Caffeine Blitzen',
    tagline: 'Has not blinked since Thursday.',
    grabTip: 'Drop right between the antlers.',
    difficulty: 2, mass: 0.7, friction: 0.45, restitution: 0.15,
    build: blitzenCan,
    colliders: [
      cylinder(0.15, 0.235),
      sphere(0.052, [0, 0.035, 0.18]),
      box([0.05, 0.13, 0.025], [-0.13, 0.36, 0.01], [0, 0, 0.55]),
      box([0.05, 0.13, 0.025], [0.13, 0.36, 0.01], [0, 0, -0.55]),
      box([0.05, 0.06, 0.025], [-0.235, 0.445, 0.02]),
      box([0.05, 0.06, 0.025], [0.235, 0.445, 0.02]),
    ],
  },
  {
    id: 'lag-snail', name: 'The Lag Snail',
    tagline: 'It won this award last year. It just arrived.',
    grabTip: 'Aim where the shell meets the scarf.',
    difficulty: 2, mass: 1.1, friction: 0.6, restitution: 0.1,
    build: lagSnail,
    colliders: [
      box([0.308, 0.06, 0.168], [0, -0.06, 0]),
      cylinder(0.21, 0.1, [-0.06, 0.24, 0], [PI / 2, 0, 0]),
      box([0.08, 0.19, 0.09], [0.26, 0.19, 0]),
      box([0.05, 0.06, 0.1], [0.3, 0.45, 0]),
    ],
  },
  {
    id: 'senior-duck', name: 'Senior Rubber Duck',
    tagline: 'Listened to your bug. Is not impressed.',
    grabTip: 'Round and slippery. Aim for the hat.',
    difficulty: 3, mass: 0.45, friction: 0.25, restitution: 0.45,
    build: duck,
    colliders: [
      sphere(0.195, [-0.055, 0, 0.08]),
      sphere(0.195, [0.055, 0, 0.08]),
      sphere(0.16, [-0.04, 0.03, -0.1]),
      sphere(0.16, [0.04, 0.03, -0.1]),
      sphere(0.175, [0, 0.27, 0.12]),
      box([0.06, 0.02, 0.04], [0, 0.23, 0.33]),
      cylinder(0.12, 0.06, [0.025, 0.45, 0.1], [0, 0, -0.14]),
      sphere(0.045, [0.17, 0.555, 0.08]),
    ],
  },
  {
    id: 'rage-quit-ginger', name: 'Rage Quit Gingerbread',
    tagline: 'It was lag. It was definitely lag.',
    grabTip: 'Flat and wriggly. Aim for the WASD keys.',
    difficulty: 3, mass: 0.3, friction: 0.7, restitution: 0.05,
    build: rageQuitGinger,
    colliders: [
      cylinder(0.16, 0.038, [0, 0.24, 0], [PI / 2, 0, 0]),
      box([0.12, 0.17, 0.038]),
      box([0.052, 0.125, 0.038], [-0.17, 0.062, 0], [0, 0, 1.15]),
      box([0.052, 0.125, 0.038], [0.17, 0.062, 0], [0, 0, -1.15]),
      box([0.062, 0.13, 0.038], [-0.08, -0.2, 0], [0, 0, -0.22]),
      box([0.062, 0.13, 0.038], [0.08, -0.2, 0], [0, 0, 0.22]),
      box([0.07, 0.06, 0.025], [0.305, 0.14, 0.05], [0, 0, 0.35]),
      box([0.02, 0.05, 0.05], [-0.175, 0.235, 0]),
      box([0.02, 0.05, 0.05], [0.175, 0.235, 0]),
    ],
  },
  {
    id: 'blue-screen', name: 'Blue Screen of Deck the Halls',
    tagline: 'Have you tried turning Christmas off and on again?',
    grabTip: 'Wide and heavy. Aim for the middle of the snow.',
    difficulty: 3, mass: 3.2, friction: 0.55, restitution: 0.05,
    build: blueScreen,
    colliders: [
      box([0.31, 0.26, 0.105], [0, 0.32, 0]),
      box([0.2, 0.19, 0.12], [0, 0.31, -0.21]),
      box([0.21, 0.04, 0.16], [0, 0.02, -0.03]),
      box([0.29, 0.025, 0.08], [0, 0.59, 0]),
    ],
  },
  {
    id: 'financed-gpu', name: 'The Financed GPU',
    tagline: 'Runs everything. Costs everything.',
    grabTip: 'Long and heavy. Aim for the middle fan.',
    difficulty: 4, mass: 2.6, friction: 0.5, restitution: 0.05,
    build: gpu,
    colliders: [
      box([0.33, 0.06, 0.157], [0, -0.06, 0]),
      box([0.4, 0.15, 0.065], [0, 0.245, 0], [0, 0, -0.07]),
      box([0.11, 0.08, 0.03], [0.135, 0.42, 0.02], [0, 0, -0.07]),
      box([0.03, 0.07, 0.045], [-0.25, 0.05, 0]),
      cylinder(0.02, 0.08, [0.27, 0.08, 0.1]),
    ],
  },
  {
    id: 'cup-404', name: 'The 404 Cup',
    tagline: 'First place in a tournament nobody can find.',
    grabTip: 'Top-heavy and polished. Good luck.',
    difficulty: 5, mass: 2.1, friction: 0.2, restitution: 0.1,
    build: cup404,
    colliders: [
      box([0.22, 0.07, 0.168], [0, -0.07, 0]),
      cylinder(0.115, 0.02, [0, 0.02, 0]),
      cylinder(0.035, 0.07, [0, 0.09, 0]),
      cylinder(0.12, 0.05, [0, 0.205, 0]),
      cylinder(0.17, 0.09, [0, 0.34, 0]),
      box([0.02, 0.08, 0.017], [-0.268, 0.32, 0]),
      box([0.02, 0.08, 0.017], [0.268, 0.32, 0]),
      box([0.05, 0.015, 0.017], [-0.215, 0.39, 0]),
      box([0.05, 0.015, 0.017], [0.215, 0.39, 0]),
      sphere(0.1, [0.14, 0.5, 0.03]),
    ],
  },
];
