import * as THREE from 'three';
import { createRandom } from './util.js';
import { setPointScale } from './lights.js';

/** Falling snow, animated on the GPU. It never falls inside the keepOut box. */
export function createSnow({ count = 2600, area = new THREE.Vector3(22, 9, 20), keepOut }) {
  const random = createRandom(7);
  const seeds = new Float32Array(count * 4);
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions.set([random(), random(), random()], i * 3);
    seeds.set([random(), random(), random(), random()], i * 4);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      area: { value: area },
      keepMin: { value: keepOut.min },
      keepMax: { value: keepOut.max },
      pointScale: { value: 500 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      uniform float time;
      uniform vec3 area, keepMin, keepMax;
      uniform float pointScale;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.y = fract(p.y - time * mix(0.045, 0.1, seed.x));
        p.x = fract(p.x + time * 0.012 + sin(time * mix(0.3, 0.8, seed.y) + seed.z * 6.28) * 0.012);
        p.z = fract(p.z + cos(time * mix(0.2, 0.7, seed.z) + seed.y * 6.28) * 0.01);
        vec3 world = (p - vec3(0.5, 0.0, 0.5)) * area;
        vec3 inside = step(keepMin, world) * step(world, keepMax);
        vAlpha = (1.0 - inside.x * inside.y * inside.z) * smoothstep(0.0, 0.03, p.y) * (1.0 - smoothstep(0.94, 1.0, p.y));
        vec4 mv = modelViewMatrix * vec4(world, 1.0);
        gl_Position = projectionMatrix * mv;
        // Flakes right in front of the lens would hide the game, so fade them.
        vAlpha *= smoothstep(1.0, 2.6, -mv.z);
        gl_PointSize = clamp(mix(0.025, 0.06, seed.w) * length(modelMatrix[0].xyz) * pointScale / -mv.z, 1.0, 22.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(vec3(0.9, 0.95, 1.0), smoothstep(1.0, 0.25, d) * vAlpha * 0.85);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'snow';
  points.frustumCulled = false;
  points.onBeforeRender = setPointScale;
  points.renderOrder = 6;
  return { object: points, update: (elapsed) => { material.uniforms.time.value = elapsed; } };
}
