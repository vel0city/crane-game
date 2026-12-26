// Draws a Simulation. It only reads from the simulation, never changes it.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CABINET } from '../config.js';
import { createScenery } from '../content/scenery.js';
import { createCabinet } from './cabinet.js';
import { createClaw } from './claw.js';

const TARGET = new THREE.Vector3(0, 2.75, 0);
// Direction from the cabinet to the camera for each view.
const VIEWS = [new THREE.Vector3(0, 0.3, 1), new THREE.Vector3(1, 0.3, 0.001)];

export class GameView {
  constructor(canvas, sim) {
    this.sim = sim;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.45;
    pmrem.dispose();

    const sun = new THREE.DirectionalLight(0xfff1dc, 2.2);
    sun.position.set(2.5, 11, 6);
    sun.target.position.set(0, 1.5, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 });
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target);

    this.claw = createClaw();
    this.scene.add(createCabinet(), this.claw.group);
    this.scenery = createScenery({ scene: this.scene, cabinet: CABINET });

    this.models = new Map(); // simulation prize -> its model
    this.before = new Map(); // positions one step ago, to draw between steps
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
    this.viewIndex = 0;
    this.direction = VIEWS[0].clone();
    this.remember();
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  nextView() {
    this.viewIndex = (this.viewIndex + 1) % VIEWS.length;
  }

  /** Turns "right / towards the screen" into cabinet directions. */
  toCabinet(right, forward) {
    return this.viewIndex === 0 ? { x: right, z: -forward } : { x: -forward, z: -right };
  }

  resize() {
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    // Far enough back that the whole cabinet fits, on wide and tall screens.
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    this.distance = CABINET.depth / 2 + Math.max(3.2 / half, 2.45 / (half * this.camera.aspect));
  }

  /** Call right before each simulation step. */
  remember() {
    const { claw, prizes } = this.sim;
    this.clawBefore = { ...claw, angles: [...claw.angles] };
    this.before.clear();
    for (const p of prizes) {
      this.before.set(p, { position: p.body.translation(), rotation: p.body.rotation() });
    }
  }

  /** `blend` is how far we are between the last two steps, 0 to 1. */
  render(dt, elapsed, blend) {
    const lerp = THREE.MathUtils.lerp;
    const now = this.sim.claw;
    const old = this.clawBefore;
    this.claw.update(
      {
        x: lerp(old.x, now.x, blend),
        y: lerp(old.y, now.y, blend),
        z: lerp(old.z, now.z, blend),
        angles: now.angles.map((a, i) => lerp(old.angles[i], a, blend)),
      },
      this.sim.aimHeight(),
      this.sim.phase === 'ready' || this.sim.phase === 'dropping',
    );
    this.#drawPrizes(blend, elapsed);
    this.scenery.update(dt, elapsed);

    this.direction.lerp(VIEWS[this.viewIndex], 1 - Math.exp(-dt * 7)).normalize();
    this.camera.position.copy(TARGET).addScaledVector(this.direction, this.distance);
    this.camera.lookAt(TARGET);
    this.renderer.render(this.scene, this.camera);
  }

  #drawPrizes(blend, elapsed) {
    const { prizes } = this.sim;
    for (const [prize, model] of this.models) {
      if (prizes.includes(prize)) continue;
      this.scene.remove(model); // copies share geometry and materials, so keep those
      this.models.delete(prize);
    }
    for (const prize of prizes) {
      let model = this.models.get(prize);
      if (!model) {
        model = prize.type.build();
        model.traverse((o) => (o.castShadow = o.receiveShadow = true));
        this.models.set(prize, model);
        this.scene.add(model);
      }
      model.userData.tick?.(elapsed); // blinking lights, spinning fans
      model.position.copy(prize.body.translation());
      model.quaternion.copy(prize.body.rotation());
      const old = this.before.get(prize);
      if (old) {
        model.position.lerpVectors(old.position, model.position, blend);
        model.quaternion.slerpQuaternions(
          new THREE.Quaternion().copy(old.rotation), model.quaternion.clone(), blend);
      }
    }
  }
}
