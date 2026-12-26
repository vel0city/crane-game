// Preview page for the trophies (trophies.html). Not part of the game itself.
import * as THREE from 'three';
import { TROPHIES, playReveal } from './index.js';
import { createStage } from './stage.js';
import { fur } from './kit.js';

const $ = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const RARE = { common: 'Common', rare: 'Rare', epic: 'Epic', legendary: 'Legendary' };
const FEEL = ['', 'Easy', 'Fair', 'Tricky', 'Hard', 'Brutal'];
const grip = (f) => (f < 0.35 ? 'Slippery' : f < 0.6 ? 'Smooth' : 'Grippy');

const stage = createStage($('view'));
const { scene, camera, renderer } = stage;
const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), fur());
mound.scale.set(0.56, 0.1, 0.56);
mound.receiveShadow = true;
scene.add(mound);

let trophy;
let model;
let shapes;
let turn = -0.45;
let idle = 0;

const wire = new THREE.MeshBasicMaterial({ color: '#00e5ff', wireframe: true, transparent: true, opacity: 0.55 });
function colliderView(list) {
  const g = new THREE.Group();
  for (const c of list) {
    const geometry = c.shape === 'box' ? new THREE.BoxGeometry(...c.half.map((v) => v * 2))
      : c.shape === 'sphere' ? new THREE.SphereGeometry(c.radius, 16, 10)
        : new THREE.CylinderGeometry(c.radius, c.radius, c.halfHeight * 2, 20);
    const m = new THREE.Mesh(geometry, wire);
    m.position.set(...c.pos);
    m.rotation.set(...(c.rot ?? [0, 0, 0]));
    g.add(m);
  }
  return g;
}

function frameCamera(size) {
  const reach = Math.max(size[1] * 1.5, (Math.hypot(size[0], size[2]) * 1.2) / camera.aspect, 1.15 / camera.aspect, 0.8);
  const d = reach / (2 * Math.tan((camera.fov * Math.PI) / 360)) + 0.35;
  camera.position.set(0, d * 0.2, d);
  camera.lookAt(0, -0.05, 0);
}

function select(next) {
  trophy = next;
  if (model) {
    scene.remove(model);
    shapes.traverse((o) => o.geometry?.dispose());
  }
  model = trophy.build();
  shapes = colliderView(trophy.colliders);
  shapes.visible = $('shapes').checked;
  model.add(shapes);
  scene.add(model);
  mound.position.y = -trophy.size[1] / 2 - 0.088;
  $('name').textContent = trophy.name;
  $('tagline').textContent = trophy.tagline;
  $('tip').textContent = trophy.grabTip;
  const pips = Array.from({ length: 5 }, (_, i) => `<i class="${i < trophy.difficulty ? 'on' : ''}"></i>`).join('');
  $('stats').innerHTML = `<dt>Difficulty</dt><dd><span class="pips" aria-hidden="true">${pips}</span>${FEEL[trophy.difficulty]}</dd>
    <dt>Worth</dt><dd>${trophy.points} points, ${RARE[trophy.rarity].toLowerCase()}</dd>
    <dt>Weight</dt><dd>${trophy.mass} kg</dd><dt>Surface</dt><dd>${grip(trophy.friction)}</dd>`;
  document.querySelectorAll('#shelf button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === trophy.id));
}

/** Draw every trophy once for the shelf. */
function thumbnails() {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;left:-999px;width:232px;height:232px';
  document.body.append(canvas);
  const mini = createStage(canvas);
  mini.renderer.setPixelRatio(1);
  mini.resize();
  $('shelf').innerHTML = TROPHIES.map((t) => {
    const m = t.build();
    m.rotation.y = -0.4;
    mini.scene.add(m);
    mini.camera.position.set(0, 0.35, 2.05 * Math.max(...t.size) + 0.15);
    mini.camera.lookAt(0, 0, 0);
    mini.renderer.render(mini.scene, mini.camera);
    mini.scene.remove(m);
    return `<button type="button" data-id="${t.id}"><img alt="" src="${canvas.toDataURL()}">${t.name}</button>`;
  }).join('');
  mini.dispose();
  canvas.remove();
}

thumbnails();
$('shelf').addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (button) select(TROPHIES.find((t) => t.id === button.dataset.id));
});
$('shapes').addEventListener('change', () => { shapes.visible = $('shapes').checked; });

let busy = false;
$('reveal').addEventListener('click', async () => {
  busy = true;
  await playReveal(trophy);
  busy = false;
});

let dragX = null;
$('view').addEventListener('pointerdown', (e) => { dragX = e.clientX; $('view').setPointerCapture(e.pointerId); });
$('view').addEventListener('pointermove', (e) => {
  if (dragX === null) return;
  turn += (e.clientX - dragX) * 0.01;
  dragX = e.clientX;
  idle = -2;
});
for (const type of ['pointerup', 'pointercancel']) $('view').addEventListener(type, () => { dragX = null; });
$('view').addEventListener('keydown', (e) => {
  const step = { ArrowLeft: -0.2, ArrowRight: 0.2 }[e.key];
  if (!step) return;
  e.preventDefault();
  turn += step;
  idle = -2;
});

select(TROPHIES[0]);
let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (busy) return;
  idle += dt;
  if (!still && idle > 0 && dragX === null) turn += dt * 0.45;
  model.rotation.y = turn;
  if (!still) model.userData.tick?.(now / 1000);
  frameCamera(trophy.size);
  renderer.render(scene, camera);
});
