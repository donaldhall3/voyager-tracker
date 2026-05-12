import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// Visual radius in Three.js units for a given real distance in AU.
// Logarithmic so inner planets and Voyager (163 AU) are both visible.
//   Earth  1 AU  → ~2.4 units
//   Neptune 30 AU → ~12.0 units
//   Voyager 163 AU → ~17.6 units
function logRadius(au) {
  return Math.log10(au + 1) * 7.5;
}

const PLANETS = [
  { name: 'Mercury', au: 0.39,  color: 0x999999 },
  { name: 'Venus',   au: 0.72,  color: 0xffcc66 },
  { name: 'Earth',   au: 1.00,  color: 0x4488ff },
  { name: 'Mars',    au: 1.52,  color: 0xff4422 },
  { name: 'Jupiter', au: 5.20,  color: 0xffaa66 },
  { name: 'Saturn',  au: 9.58,  color: 0xeecc88 },
  { name: 'Uranus',  au: 19.2,  color: 0x88ddff },
  { name: 'Neptune', au: 30.1,  color: 0x4466ff },
];

const VOYAGER_COLORS = {
  voyager1: 0x44aaff,
  voyager2: 0xff8844,
};

/** Build a circle line (orbit ring) at a given radius in the XZ plane. */
function makeOrbitRing(radius, color, opacity) {
  const N = 128;
  const pts = new Float32Array(N * 3 + 3);
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    pts[i * 3]     = Math.cos(a) * radius;
    pts[i * 3 + 1] = 0;
    pts[i * 3 + 2] = Math.sin(a) * radius;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  return new THREE.LineLoop(
    geo,
    new THREE.LineBasicMaterial({ color, opacity, transparent: opacity < 1 }),
  );
}

/** Build a canvas-based text sprite (label). */
function makeTextSprite(text, hexColor) {
  const cv  = document.createElement('canvas');
  cv.width  = 256;
  cv.height = 48;
  const ctx = cv.getContext('2d');
  ctx.font        = 'bold 20px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle   = hexColor;
  ctx.shadowColor = '#000';
  ctx.shadowBlur  = 4;
  ctx.fillText(text, 4, 34);

  const tex = new THREE.CanvasTexture(cv);
  const sp  = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }),
  );
  sp.scale.set(3.2, 0.6, 1);
  return sp;
}

/** Build a glow halo sprite around a point. */
function makeGlow(color) {
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({ color, opacity: 0.35, transparent: true, depthTest: false }),
  );
  sp.scale.set(1.2, 1.2, 1);
  sp.visible = false;
  return sp;
}

export function initScene(canvas) {
  // ── Renderer ───────────────────────────────────────────────────────────────
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  // ── Scene ──────────────────────────────────────────────────────────────────
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000008);

  // ── Camera + Controls ──────────────────────────────────────────────────────
  const camera = new THREE.PerspectiveCamera(55, 1, 0.01, 2000);
  camera.position.set(0, 14, 22);
  camera.lookAt(0, 0, 0);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping  = true;
  controls.dampingFactor  = 0.06;
  controls.minDistance    = 0.5;
  controls.maxDistance    = 80;

  // ── Lights ─────────────────────────────────────────────────────────────────
  scene.add(new THREE.AmbientLight(0x111133, 4));
  scene.add(new THREE.PointLight(0xffffff, 3, 300));

  // ── Stars ──────────────────────────────────────────────────────────────────
  const starPositions = new Float32Array(9000);
  for (let i = 0; i < 9000; i++) starPositions[i] = (Math.random() - 0.5) * 800;
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  scene.add(new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 0.22 }),
  ));

  // ── Sun ────────────────────────────────────────────────────────────────────
  scene.add(new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 32, 32),
    new THREE.MeshBasicMaterial({ color: 0xffdd22 }),
  ));
  const sunGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({ color: 0xffcc00, opacity: 0.2, transparent: true }),
  );
  sunGlow.scale.set(3.5, 3.5, 1);
  scene.add(sunGlow);

  // ── Planet orbits + approximate dots ──────────────────────────────────────
  PLANETS.forEach(({ au, color }) => {
    const r = logRadius(au);
    scene.add(makeOrbitRing(r, 0x1a2a44, 0.55));

    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 8, 8),
      new THREE.MeshBasicMaterial({ color }),
    );
    const a = Math.random() * Math.PI * 2;
    dot.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    scene.add(dot);
  });

  // ── Voyager objects ────────────────────────────────────────────────────────
  function makeVoyager(color) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 12, 12),
      new THREE.MeshBasicMaterial({ color }),
    );
    mesh.visible = false;
    const glow  = makeGlow(color);
    const label = makeTextSprite(
      color === VOYAGER_COLORS.voyager1 ? 'Voyager 1' : 'Voyager 2',
      color === VOYAGER_COLORS.voyager1 ? '#66ccff'   : '#ffaa66',
    );
    label.visible = false;
    scene.add(mesh, glow, label);
    return { mesh, glow, label };
  }

  const v1 = makeVoyager(VOYAGER_COLORS.voyager1);
  const v2 = makeVoyager(VOYAGER_COLORS.voyager2);

  // ── Ecliptic grid (very subtle) ────────────────────────────────────────────
  scene.add(new THREE.GridHelper(50, 25, 0x0a1520, 0x0a1520));

  // ── Resize ─────────────────────────────────────────────────────────────────
  function resize() {
    const w = canvas.parentElement.clientWidth;
    const h = canvas.parentElement.clientHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  // ── Render loop ────────────────────────────────────────────────────────────
  (function loop() {
    requestAnimationFrame(loop);
    controls.update();
    renderer.render(scene, camera);
  })();

  // ── Public API ─────────────────────────────────────────────────────────────
  return {
    /**
     * Place a Voyager in the scene using its real heliocentric position.
     * @param {'voyager1'|'voyager2'} craft
     * @param {{ x: number, y: number, z: number }} posAU  ecliptic J2000 AU
     */
    setPosition(craft, posAU) {
      const { x, y, z } = posAU;
      const dist = Math.sqrt(x * x + y * y + z * z);
      if (dist === 0) return;

      const s  = logRadius(dist);
      const nx = x / dist;
      const ny = y / dist;
      const nz = z / dist;

      // Horizons ecliptic J2000: X=vernal equinox, Y=90° in ecliptic, Z=north pole
      // Three.js: Y is "up".  Map → Three (X, Z_ecl→Y, -Y_ecl→Z)
      const tx =  nx * s;
      const ty =  nz * s;   // ecliptic north → Three Y
      const tz = -ny * s;

      const vo = craft === 'voyager1' ? v1 : v2;
      vo.mesh.position.set(tx, ty, tz);
      vo.glow.position.set(tx, ty, tz);
      vo.label.position.set(tx + 0.5, ty + 0.45, tz);
      vo.mesh.visible  = true;
      vo.glow.visible  = true;
      vo.label.visible = true;
    },
  };
}
