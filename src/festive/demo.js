// Stand-alone preview of the scenery and sound, with a stand-in cabinet and claw.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CABINET as cabinet } from '../config.js';
import { createFestiveAudio, createFestiveScene, createMuteButton, createWrapMaterial } from './index.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
document.querySelector('#stage').append(renderer.domElement);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.14;
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
camera.position.set(1.6, 4.7, 14.2);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 3.6, 0);
controls.minDistance = 6;
controls.maxDistance = 20;
controls.maxPolarAngle = Math.PI * 0.52;
controls.enableDamping = true;

const festive = createFestiveScene({ scene, cabinet });
const claw = addStandInCabinet();

const audio = createFestiveAudio();
createMuteButton(audio);
audio.playMusic();
for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => audio.unlock());

const nowPlaying = document.querySelector('#now-playing');
const showTrack = () => { nowPlaying.textContent = audio.track.name; };
audio.onChange(showTrack);
showTrack();

document.querySelector('#controls').addEventListener('click', async (event) => {
  const name = event.target.closest('button')?.dataset.sound;
  if (!name) return;
  await audio.unlock();
  if (name === 'move') {
    audio.motorStart();
    window.setTimeout(audio.motorStop, 1200);
  } else {
    audio[name]();
  }
  if (name === 'win') festive.celebrate();
});

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  // Widen the view on tall screens so that the whole cabinet stays in frame.
  camera.fov = camera.aspect < 1 ? 62 : 42;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
let elapsed = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(Math.max(now - last, 0) / 1000, 0.1);
  last = now;
  elapsed += dt;
  festive.update(dt, elapsed);
  claw.position.x = Math.sin(elapsed * 0.6) * 0.9;
  controls.update();
  renderer.render(scene, camera);
});

function addStandInCabinet() {
  const { width, depth, baseHeight, glassHeight } = cabinet;
  const box = (w, h, d, material, y) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.y = y;
    m.castShadow = m.receiveShadow = !material.transparent;
    scene.add(m);
    return m;
  };
  box(width, baseHeight, depth, createWrapMaterial(), baseHeight / 2);
  box(width, 0.04, depth, new THREE.MeshStandardMaterial({ color: '#f2f6ff' }), baseHeight);
  const glass = new THREE.MeshStandardMaterial({ color: '#bfe4ff', roughness: 0.05, transparent: true, opacity: 0.1, depthWrite: false });
  box(width, glassHeight, depth, glass, baseHeight + glassHeight / 2);

  const metal = new THREE.MeshStandardMaterial({ color: '#d8dee8', roughness: 0.3, metalness: 0.6 });
  const group = new THREE.Group();
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.7), metal);
  cable.position.y = 0.4;
  group.add(cable, new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), metal));
  for (let i = 0; i < 3; i++) {
    const finger = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.24), metal);
    upper.position.set(0.17, -0.13, 0);
    upper.rotation.z = 0.7;
    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.2), metal);
    lower.position.set(0.21, -0.32, 0);
    lower.rotation.z = -0.45;
    finger.add(upper, lower);
    finger.rotation.y = (i * Math.PI * 2) / 3;
    group.add(finger);
  }
  group.position.y = baseHeight + glassHeight - 1.4;
  group.scale.setScalar(1.9);
  scene.add(group);
  return group;
}
