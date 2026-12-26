// The win reveal: a present drops in, shakes, pops open and the trophy rises out.
import * as THREE from 'three';
import { block, bow, felt, fur, gold, mat } from './kit.js';
import { createStage } from './stage.js';
import './reveal.css';

const LAND = 0.55;
const OPEN = 1.35;
const SHOW = 2.1;
const FLAKES = 160;

const clamp = (x) => Math.min(1, Math.max(0, x));
const easeOutBack = (x) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2;

function bounce(x) {
  if (x < 0.6) return (x / 0.6) ** 2;
  const u = (x - 0.6) / 0.4;
  return 1 - 0.16 * 4 * u * (1 - u);
}

function present(color) {
  const paper = mat(color, { rough: 0.55 });
  const ribbon = fur();
  const box = new THREE.Group();
  const lid = new THREE.Group();
  const w = 0.62;
  const t = 0.02;
  for (const [x, z, a, b] of [[0, w / 2, w, t], [0, -w / 2, w, t], [w / 2, 0, t, w], [-w / 2, 0, t, w]]) {
    box.add(block(a, 0.44, b, paper, { at: [x, 0.22, z], round: 0.006 }));
    const [rx, rz] = [a > b ? 0.09 : 0.03, a > b ? 0.03 : 0.09];
    box.add(block(rx, 0.442, rz, ribbon, { at: [x, 0.22, z], round: 0.004 }));
  }
  box.add(block(w, t, w, paper, { at: [0, 0.01, 0] }));
  lid.add(block(w + 0.06, 0.1, w + 0.06, paper, { round: 0.012 }));
  lid.add(block(0.09, 0.106, w + 0.07, ribbon, { round: 0.004 }), block(w + 0.07, 0.106, 0.09, ribbon, { round: 0.004 }));
  const knot = bow(0.34, felt());
  knot.position.set(0, 0.19, 0);
  lid.add(knot);
  return { box, lid };
}

const WRAP = { common: '#1c7c54', rare: '#2563c9', epic: '#7a2fc0', legendary: '#f0a818' };

/**
 * Show a full-screen reveal for a won trophy.
 *
 * @param {object} trophy  an entry from TROPHIES
 * @param {object} [options]
 * @param {HTMLElement} [options.container]  defaults to document.body
 * @param {number} [options.autoCloseMs]  close by itself this long after the name shows; 0 waits for the player
 * @param {string} [options.player]  shown as "<player> won"
 * @param {(stage: 'drop'|'land'|'open'|'show') => void} [options.onStage]  hook for sound
 * @returns {Promise<void>} resolves once the reveal has closed
 */
export function playReveal(trophy, { container = document.body, autoCloseMs = 0, player = '', onStage = () => {} } = {}) {
  return new Promise((resolve) => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const before = document.activeElement;
    const el = document.createElement('div');
    el.className = 'reveal';
    el.dataset.rarity = trophy.rarity;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', `${trophy.name} won`);
    el.innerHTML = `<canvas></canvas>
      <div class="reveal-text">
        <p class="reveal-who"></p><h2></h2><p class="reveal-tag"></p>
        <p class="reveal-points"></p><button type="button" disabled>Keep playing</button>
      </div>`;
    const $ = (q) => el.querySelector(q);
    $('.reveal-who').textContent = player ? `${player} won` : 'You won';
    $('h2').textContent = trophy.name;
    $('.reveal-tag').textContent = trophy.tagline;
    $('.reveal-points').textContent = `${trophy.points} points, ${trophy.rarity}`;
    container.append(el);

    const stage = createStage($('canvas'));
    const { scene, camera, renderer } = stage;
    const model = trophy.build();
    const fit = 0.78 / Math.max(...trophy.size);
    const { box, lid } = present(WRAP[trophy.rarity]);
    const gift = new THREE.Group().add(box, lid);
    scene.add(gift, model);

    // Snow and gold confetti thrown out of the box.
    const flakeGeometry = new THREE.OctahedronGeometry(0.014);
    const bits = [fur(), gold()].map((m) => new THREE.InstancedMesh(flakeGeometry, m, FLAKES / 2));
    bits.forEach((b) => { b.frustumCulled = false; b.visible = false; scene.add(b); });
    const flakes = Array.from({ length: FLAKES }, () => {
      const a = Math.random() * Math.PI * 2;
      const out = 0.25 + Math.random() * 0.75;
      return { vx: Math.cos(a) * out, vz: Math.sin(a) * out, vy: 1.6 + Math.random() * 1.7, spin: 3 + Math.random() * 6 };
    });
    const dummy = new THREE.Object3D();

    let reached = -1;
    let done = false;
    let frame = 0;
    let closeTimer = 0;
    const cues = [[0, 'drop'], [LAND * 0.6, 'land'], [OPEN, 'open'], [SHOW, 'show']];

    function draw(t) {
      const drop = bounce(clamp(t / LAND));
      gift.position.y = -0.62 + (1 - drop) * 2.4;
      const shake = t > LAND && t < OPEN ? (t - LAND) / (OPEN - LAND) : 0;
      gift.rotation.z = Math.sin(t * 46) * 0.07 * shake;
      gift.rotation.y = -0.5 + Math.sin(t * 31) * 0.05 * shake;

      const open = Math.max(0, t - OPEN);
      lid.position.set(open * 1.5, 0.47 + open * 3.4 - open * open * 2.6, -open * 1.2);
      lid.rotation.set(-open * 4, 0, -open * 5);
      lid.visible = open < 1.6;
      const sink = clamp((t - OPEN - 0.35) / 0.6);
      box.position.y = -sink * sink * 1.3;
      box.visible = sink < 1;

      const rise = clamp(open / 0.75);
      model.visible = open > 0;
      model.position.y = -0.42 + 0.56 * easeOutBack(rise);
      model.scale.setScalar(Math.max(0.001, fit * (0.35 + 0.65 * easeOutBack(rise))));
      model.rotation.y = still ? -0.35 : (1 - rise) * -7 + Math.sin(open * 0.8) * 0.6 - 0.15;
      model.userData.tick?.(t);

      bits.forEach((b) => { b.visible = open > 0 && open < 4 && !still; });
      if (bits[0].visible) {
        flakes.forEach((f, i) => {
          dummy.position.set(f.vx * open, -0.3 + f.vy * open - 0.95 * open * open, f.vz * open);
          dummy.rotation.set(f.spin * open, f.spin * open * 0.7, 0);
          dummy.updateMatrix();
          bits[i % 2].setMatrixAt(i >> 1, dummy.matrix);
        });
        bits.forEach((b) => { b.instanceMatrix.needsUpdate = true; });
      }

      // Frame the trophy in the space above the text, pulling back if that is tight.
      const { clientWidth: w, clientHeight: h } = renderer.domElement;
      const free = Math.max(80, h - $('.reveal-text').offsetHeight);
      const back = Math.max(1, (0.62 * h) / free, 0.62 / camera.aspect);
      camera.setViewOffset(w, h, 0, (h - free) / 2, w, h);
      camera.position.set(0, 0.1 + 0.44 * back, 3.1 * back);
      camera.lookAt(0, 0.12, 0);
      renderer.render(scene, camera);
    }

    function close() {
      if (done) return;
      done = true;
      cancelAnimationFrame(frame);
      clearTimeout(closeTimer);
      removeEventListener('keydown', onKey, true);
      stage.dispose();
      flakeGeometry.dispose();
      bits.forEach((b) => b.dispose());
      gift.traverse((o) => o.geometry?.dispose());
      el.remove();
      before?.focus?.();
      resolve();
    }
    // Swallow keys so a player still mashing the drop button neither moves the
    // claw nor skips their own trophy.
    function onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      if (reached >= 3 && !e.repeat && ['Enter', ' ', 'Escape'].includes(e.key)) close();
    }
    addEventListener('keydown', onKey, true);
    $('button').addEventListener('click', close);

    // Compile everything first so a slow first frame doesn't eat the animation.
    renderer.compile(scene, camera);
    draw(0);
    const start = performance.now();
    function loop(now) {
      const t = Math.max(0, (now - start) / 1000) + (still ? SHOW + 1 : 0);
      while (reached + 1 < cues.length && t >= cues[reached + 1][0]) {
        onStage(cues[++reached][1]);
        if (reached === 3) {
          el.classList.add('is-shown');
          $('button').disabled = false;
          $('button').focus();
          if (autoCloseMs > 0) closeTimer = setTimeout(close, autoCloseMs);
        }
      }
      draw(t);
      if (!done) frame = requestAnimationFrame(loop);
    }
    loop(start);
  });
}
