import * as THREE from 'three';
import { sagPoints } from './util.js';

export const BULB_COLORS = ['#ff3b30', '#ffc53d', '#35d07f', '#3fa7ff', '#ff6ad5'];
export const WARM_WHITE = ['#ffd9a0'];

/**
 * Every string-light bulb in the scene. They share one instanced mesh and one
 * glow sprite batch, so hundreds of bulbs cost three draw calls plus the wires.
 */
export class LightRig {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'string-lights';
    this.bulbs = [];
    this.wireMaterial = new THREE.MeshStandardMaterial({ color: '#16241d', roughness: 0.8 });
    this.boost = 0;
  }

  addBulb(position, color, { size = 0.045, glow = 1, phase = this.bulbs.length } = {}) {
    this.bulbs.push({ position: position.clone(), color: new THREE.Color(color), size, glow, phase });
  }

  /** Bulbs at an even spacing along a path. Pass wire: 0 to leave the wire out. */
  addStrand(points, { colors = BULB_COLORS, spacing = 0.24, size, glow, wire = 0.012, closed = false, drop = 0.035 } = {}) {
    const curve = new THREE.CatmullRomCurve3(points, closed);
    const count = Math.max(2, Math.round(curve.getLength() / spacing));
    for (let i = 0; i < count; i++) {
      const p = curve.getPointAt(closed ? i / count : i / (count - 1));
      p.y -= drop;
      this.addBulb(p, colors[i % colors.length], { size, glow, phase: i });
    }
    if (wire) {
      const tube = new THREE.TubeGeometry(curve, Math.max(points.length * 2, 16), wire, 5, closed);
      this.group.add(new THREE.Mesh(tube, this.wireMaterial));
    }
  }

  addSwag(a, b, sag, options) {
    this.addStrand(sagPoints(a, b, sag), options);
  }

  build() {
    const count = this.bulbs.length;
    const matrix = new THREE.Matrix4();
    this.mesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 10, 8).scale(1, 1.35, 1),
      new THREE.MeshBasicMaterial({ toneMapped: false }),
      count,
    );
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    this.bulbs.forEach((bulb, i) => {
      matrix.makeScale(bulb.size, bulb.size, bulb.size).setPosition(bulb.position);
      this.mesh.setMatrixAt(i, matrix);
      this.mesh.setColorAt(i, bulb.color);
      bulb.position.toArray(positions, i * 3);
      sizes[i] = bulb.size * 9 * bulb.glow;
    });

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    this.glowColors = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    geometry.setAttribute('glowColor', this.glowColors);
    this.glow = new THREE.Points(geometry, glowMaterial());
    this.glow.onBeforeRender = setPointScale;
    this.glow.renderOrder = 5;
    this.group.add(this.mesh, this.glow);
    this.update(0);
  }

  update(elapsed) {
    const color = new THREE.Color();
    const boost = this.boost;
    this.bulbs.forEach((bulb, i) => {
      const twinkle = 0.72 + 0.28 * Math.sin(elapsed * 1.7 + bulb.phase * 2.4);
      const chase = 0.5 + 0.5 * Math.sin(elapsed * 6 - bulb.phase * 1.25);
      const level = THREE.MathUtils.lerp(twinkle, 0.35 + chase, boost);
      color.copy(bulb.color).multiplyScalar(0.6 + level * 0.9);
      this.mesh.setColorAt(i, color);
      color.copy(bulb.color).multiplyScalar(level * 0.5);
      color.toArray(this.glowColors.array, i * 3);
    });
    this.mesh.instanceColor.needsUpdate = true;
    this.glowColors.needsUpdate = true;
  }
}

const bufferSize = new THREE.Vector2();

/** Keeps point sprites the same size in the world at any window size. */
export function setPointScale(renderer, scene, camera, geometry, material) {
  renderer.getDrawingBufferSize(bufferSize);
  material.uniforms.pointScale.value = bufferSize.y * 0.5 * camera.projectionMatrix.elements[5];
  material.uniformsNeedUpdate = true;
}

function glowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { pointScale: { value: 500 } },
    vertexShader: /* glsl */ `
      attribute float size;
      attribute vec3 glowColor;
      uniform float pointScale;
      varying vec3 vColor;
      void main() {
        vColor = glowColor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        // Nudged towards the camera so the bulb itself does not cut its own glow.
        mv.z += 0.08;
        gl_Position = projectionMatrix * mv;
        gl_PointSize = min(size * length(modelMatrix[0].xyz) * pointScale / -mv.z, 256.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = pow(max(0.0, 1.0 - d), 2.6);
        gl_FragColor = vec4(vColor * a, 1.0);
        #include <colorspace_fragment>
      }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
}
