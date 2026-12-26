import * as THREE from 'three';
import { createCabinetTrim } from './cabinet.js';
import { createConfetti } from './confetti.js';
import { LightRig } from './lights.js';
import { createSnow } from './snow.js';
import { disposeTree } from './util.js';
import { createVillage } from './village.js';

// The scenery is modelled around a cabinet this tall, then scaled to the real one.
const MODEL_HEIGHT = 3;

/**
 * Adds the Christmas scenery to a Three.js scene. The cabinet is centred on
 * x = z = 0, stands on y = 0 and faces +Z. See README.md for the options.
 */
export function createFestiveScene({ scene, cabinet, title = 'SANTA CLAWS', snowCount = 2600 }) {
  const scale = (cabinet.baseHeight + cabinet.glassHeight) / MODEL_HEIGHT;
  const size = {
    width: cabinet.width / scale,
    depth: cabinet.depth / scale,
    baseHeight: cabinet.baseHeight / scale,
    glassHeight: cabinet.glassHeight / scale,
  };
  const group = new THREE.Group();
  group.name = 'festive-scene';
  const rig = new LightRig();

  const trim = createCabinetTrim({ ...size, title }, rig);
  const village = createVillage(size, rig);
  rig.build();
  const snow = createSnow({
    count: snowCount,
    keepOut: new THREE.Box3(
      new THREE.Vector3(-size.width / 2 - 0.15, -1, -size.depth / 2 - 0.15),
      new THREE.Vector3(size.width / 2 + 0.15, size.baseHeight + size.glassHeight + 0.1, size.depth / 2 + 0.15),
    ),
  });
  const confetti = createConfetti();
  group.add(village.group, trim.group, rig.group, snow.object, confetti.object);
  group.scale.setScalar(scale);
  scaleLights(group, scale);

  const previous = { background: scene.background, fog: scene.fog };
  scene.background = new THREE.Color('#0a1830');
  scene.fog = new THREE.Fog('#16294a', 11 * scale, 36 * scale);
  scene.add(group);

  // Lights still glow, but do not twinkle, for people who ask for less motion.
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let cheer = 0;

  return {
    group,
    /** Call once a frame with seconds since the last frame and since the start. */
    update(dt, elapsed) {
      cheer = Math.max(0, cheer - dt);
      rig.boost = calm ? 0 : Math.min(1, cheer);
      if (!calm) {
        rig.update(elapsed);
        village.update(elapsed);
        trim.update(elapsed, rig.boost);
      }
      snow.update(calm ? elapsed * 0.4 : elapsed);
      confetti.update(dt);
    },
    /** Chasing lights and confetti for a few seconds. Call it on a win. */
    celebrate() {
      cheer = 5;
      if (!calm) confetti.burst(trim.signAnchor, size.width / 2);
    },
    dispose() {
      scene.remove(group);
      scene.background = previous.background;
      scene.fog = previous.fog;
      disposeTree(group);
    },
  };
}

/** Lights ignore the scale of their parent, except for where they stand. */
function scaleLights(group, scale) {
  group.traverse((light) => {
    if (light.isPointLight || light.isSpotLight) {
      light.intensity *= scale * scale;
      light.distance *= scale;
    }
  });
}
