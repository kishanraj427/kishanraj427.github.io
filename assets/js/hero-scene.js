// three r187 (vendored)
/* hero-scene.js — the hero's particles, leaves, sun and grid floor.
   Loaded by dynamic import only. Colours come from the --scene-* tokens. */

import * as THREE from '../vendor/three.module.min.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const RAD = Math.PI / 180;

export function readSceneColors(get) {
  const v = n => String(get(n)).trim();
  return {
    bg: v('--scene-bg'),
    line: v('--scene-line'),
    core: v('--scene-core'),
    particle: v('--scene-particle'),
    grid: v('--scene-grid'),
    leafAlt: v('--trail-a'),
    sun: v('--cursor-light'),
  };
}

// Pointer (normalised -0.5..0.5) to rig rotation in radians, clamped.
export function parallaxTarget(nx, ny, maxDeg) {
  const k = 2 * maxDeg * RAD;
  return { rx: clamp(ny, -0.5, 0.5) * k, ry: clamp(nx, -0.5, 0.5) * k };
}

export function insideRect(x, y, r) {
  return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
}

export function heroExit(top, height) {
  if (!(height > 0)) return 0;
  return clamp(-top / height, 0, 1);
}

const KEYS = ['bg', 'line', 'core', 'particle', 'grid', 'leafAlt', 'sun'];
const css = () => getComputedStyle(document.documentElement);
const tokens = () => readSceneColors(n => css().getPropertyValue(n));
const isNight = () => document.documentElement.dataset.theme === 'night';
const slowMs = () => {
  const raw = css().getPropertyValue('--dur-slow').trim();
  const n = parseFloat(raw) || 620;
  return raw.endsWith('ms') ? n : n * 1000;
};

export function mountScene(canvas, hero) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  const BASE = { y: 1.2, z: 7 };
  const rig = new THREE.Group(); // pointer parallax rotates the rig, not the camera
  rig.add(camera);
  scene.add(rig);

  // colours: live values, plus a from/to pair for the theme cross-fade
  const target = tokens();
  const cur = {};
  const from = {};
  KEYS.forEach(k => { cur[k] = new THREE.Color(target[k]); from[k] = cur[k].clone(); });
  let fadeStart = -Infinity;
  const fadeMs = () => slowMs();

  scene.fog = new THREE.Fog(cur.bg, 8, 38);

  const blending = () => (isNight() ? THREE.AdditiveBlending : THREE.NormalBlending);

  // particles drifting in depth
  const small = matchMedia('(max-width: 52.99rem)').matches;
  const N = small ? 160 : 300;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 18;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 9;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 14;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pMat = new THREE.PointsMaterial({ color: cur.particle, size: 0.05, transparent: true, opacity: 0.8, depthWrite: false });
  const points = new THREE.Points(pGeo, pMat);
  scene.add(points);

  // day: leaves tumbling down, plus a soft sun sprite
  const LEAVES = small ? 50 : 90;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.5);
  shape.bezierCurveTo(0.35, 0.2, 0.3, -0.3, 0, -0.5);
  shape.bezierCurveTo(-0.3, -0.3, -0.35, 0.2, 0, 0.5);
  const leafGeo = new THREE.ShapeGeometry(shape, 2);
  const leafMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false });
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, LEAVES);
  leaves.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  leaves.frustumCulled = false;
  const LEAF_TOP = 5;
  const LEAF_FLOOR = -2.2;
  const lf = Array.from({ length: LEAVES }, (_, i) => ({
    x: (Math.random() - 0.5) * 16,
    y: LEAF_FLOOR + Math.random() * (LEAF_TOP - LEAF_FLOOR),
    z: -6 + Math.random() * 9,
    fall: 0.25 + Math.random() * 0.3,
    amp: 0.3 + Math.random() * 0.6,
    freq: 0.4 + Math.random() * 0.6,
    ph: Math.random() * 6.28,
    sx: (Math.random() - 0.5) * 2.4,
    sy: (Math.random() - 0.5) * 2.4,
    sz: (Math.random() - 0.5) * 1.6,
    rx: Math.random() * 6.28,
    ry: Math.random() * 6.28,
    rz: Math.random() * 6.28,
    kind: i % 10 < 5 ? 'particle' : i % 10 < 8 ? 'leafAlt' : 'core',
  }));
  const tmp = new THREE.Object3D();
  let leafScale = 0.17;
  let leafT = 0;
  const applyLeafColors = () => {
    lf.forEach((l, i) => leaves.setColorAt(i, cur[l.kind]));
    leaves.instanceColor.needsUpdate = true;
  };
  // Leaves fade out (by scaling to 0) while their screen position is over the hero text.
  const bodyBox = { left: 0, top: 0, right: 0, bottom: 0 };
  let heroW = 1;
  let heroH = 1;
  const pv = new THREE.Vector3();
  const overText = v => {
    pv.copy(v).project(camera);
    return insideRect((pv.x * 0.5 + 0.5) * heroW, (-pv.y * 0.5 + 0.5) * heroH, bodyBox);
  };
  const stepLeaves = (dt, t) => {
    lf.forEach((l, i) => {
      l.y -= l.fall * dt;
      if (l.y < LEAF_FLOOR) { l.y = LEAF_TOP; l.x = (Math.random() - 0.5) * 16; }
      l.rx += l.sx * dt; l.ry += l.sy * dt; l.rz += l.sz * dt;
      tmp.position.set(l.x + Math.sin(t * l.freq + l.ph) * l.amp, l.y, l.z);
      l.vis = (l.vis === undefined ? 1 : l.vis) + ((overText(tmp.position) ? 0 : 1) - (l.vis === undefined ? 1 : l.vis)) * Math.min(1, dt * 20);
      tmp.rotation.set(l.rx, l.ry, l.rz);
      tmp.scale.setScalar(leafScale * l.vis);
      tmp.updateMatrix();
      leaves.setMatrixAt(i, tmp.matrix);
    });
    leaves.instanceMatrix.needsUpdate = true;
  };
  scene.add(leaves);

  // sun: a radial-gradient texture drawn from the --cursor-light token
  const sunCanvas = document.createElement('canvas');
  sunCanvas.width = sunCanvas.height = 128;
  const sunTex = new THREE.CanvasTexture(sunCanvas);
  const sunMask = document.createElement('canvas');
  sunMask.width = sunMask.height = 128;
  const drawSun = color => {
    const m = sunMask.getContext('2d');
    m.clearRect(0, 0, 128, 128);
    const g = m.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'black');
    g.addColorStop(1, 'transparent');
    m.fillStyle = g;
    m.fillRect(0, 0, 128, 128);
    const c = sunCanvas.getContext('2d');
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, 128, 128);
    c.fillStyle = color;
    c.fillRect(0, 0, 128, 128);
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(sunMask, 0, 0);
    sunTex.needsUpdate = true;
  };
  const sunMat = new THREE.SpriteMaterial({ map: sunTex, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const sun = new THREE.Sprite(sunMat);
  sun.scale.setScalar(8);
  scene.add(sun);
  if (!isNight()) drawSun(target.sun);

  // 0 = day (leaves, sun), 1 = night (grid, points); eased toward the theme.
  let modeT = isNight() ? 1 : 0;
  const modeGoal = () => (isNight() ? 1 : 0);
  const applyMode = () => {
    const day = 1 - modeT;
    const on = v => v > 0.01;
    grid.material.opacity = 0.55 * modeT;
    grid.visible = on(modeT);
    pMat.opacity = 0.8 * modeT;
    points.visible = on(modeT);
    leafMat.opacity = 0.95 * day;
    leaves.visible = on(day);
    sunMat.opacity = 0.35 * day;
    sun.visible = on(day);
  };

  // grid floor, fogged toward the horizon
  const grid = new THREE.GridHelper(80, 60, cur.grid, cur.grid);
  grid.position.y = -2.2;
  grid.material.vertexColors = false; // so material.color drives it
  grid.material.transparent = true;
  grid.material.opacity = 0.55;
  grid.material.needsUpdate = true;
  scene.add(grid);

  const mats = [pMat, grid.material];
  const applyBlending = () => {
    mats.forEach(m => { m.blending = blending(); m.needsUpdate = true; });
  };
  const applyColors = () => {
    pMat.color.copy(cur.particle);
    grid.material.color.copy(cur.grid);
    scene.fog.color.copy(cur.bg);
  };
  applyBlending();
  applyColors();
  applyLeafColors();
  applyMode();

  // layout
  let wide = true;

  // Hero-local rect of the text column, padded; leaves over it fade out.
  const measureBody = () => {
    const body = hero.querySelector('.hero__body');
    if (!body) return;
    const hr = hero.getBoundingClientRect();
    const br = body.getBoundingClientRect();
    const PAD = 72; // leaf half-size plus a fade-out margin
    bodyBox.left = br.left - hr.left - PAD;
    bodyBox.top = br.top - hr.top - PAD;
    bodyBox.right = br.right - hr.left + PAD;
    bodyBox.bottom = br.bottom - hr.top + PAD;
  };

  const place = () => {
    wide = matchMedia('(min-width: 53rem)').matches;
    const w = hero.clientWidth;
    const h = hero.clientHeight;
    heroW = w || 1;
    heroH = h || 1;
    measureBody();
    const visH0 = 2 * BASE.z * Math.tan(camera.fov * 0.5 * RAD);
    sun.position.set(visH0 * camera.aspect * 0.3, 2.4, -3);
    // Narrow: drifting leaves scale from a pixel size at their nearest depth (x1.75).
    leafScale = wide || !h ? 0.17 : (9 * (visH0 / h)) / 1.75;
  };
  const resize = () => {
    const w = hero.clientWidth;
    const h = hero.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, matchMedia('(max-width: 52.99rem)').matches ? 1.5 : 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    place();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(hero);
  resize();

  // pointer parallax: up to 12 degrees plus a small camera shift, eased
  const ptr = { x: 0, y: 0, cx: 0, cy: 0 };
  const onMove = e => {
    ptr.x = e.clientX / innerWidth - 0.5;
    ptr.y = e.clientY / innerHeight - 0.5;
  };
  addEventListener('pointermove', onMove, { passive: true });

  // theme: re-read tokens and lerp over --dur-slow
  const mo = new MutationObserver(() => {
    KEYS.forEach(k => { from[k].copy(cur[k]); });
    Object.assign(target, tokens());
    fadeStart = performance.now();
    applyBlending();
    if (!isNight()) drawSun(target.sun);
  });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  let running = false;
  let visible = true;
  let lost = false;
  let live = false;
  let raf = 0;
  let last = performance.now();
  let release = 0;

  const frame = now => {
    raf = 0;
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (now - fadeStart < fadeMs() + 50) {
      const t = clamp((now - fadeStart) / fadeMs(), 0, 1);
      KEYS.forEach(k => cur[k].copy(from[k]).lerp(new THREE.Color(target[k]), t));
      applyColors();
      applyLeafColors();
    }

    const goal = modeGoal();
    if (modeT !== goal) {
      modeT = clamp(modeT + Math.sign(goal - modeT) * dt * (1000 / fadeMs()), 0, 1);
      if (Math.abs(goal - modeT) < 0.001) modeT = goal;
      applyMode();
    }
    if (leaves.visible) { leafT += dt; stepLeaves(dt, leafT); }

    const p = pGeo.attributes.position;
    for (let i = 0; i < N; i++) {
      let z = p.getZ(i) + dt * 0.4;
      if (z > 7) z -= 14;
      p.setZ(i, z);
    }
    p.needsUpdate = true;

    ptr.cx += (ptr.x - ptr.cx) * 0.08;
    ptr.cy += (ptr.y - ptr.cy) * 0.08;
    const par = parallaxTarget(ptr.cx, ptr.cy, 12);
    rig.rotation.y = -par.ry;
    rig.rotation.x = -par.rx;

    const exit = heroExit(hero.getBoundingClientRect().top, hero.offsetHeight);
    camera.position.set(ptr.cx * 0.6, BASE.y - ptr.cy * 0.6 + exit * 2.5, BASE.z + exit * 6);
    camera.lookAt(0, 0.3, 0);
    if (live) canvas.style.opacity = String(1 - exit);

    renderer.render(scene, camera);

    if (!live) {
      live = true;
      canvas.classList.add('is-live');
      // Once the CSS fade-in is done, drive opacity directly without its transition.
      release = setTimeout(() => { canvas.style.transition = 'none'; }, 800);
    }
    raf = requestAnimationFrame(frame);
  };

  const sync = () => {
    const should = visible && !document.hidden && !lost;
    if (should && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
    else if (!should && running) { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
  };

  const io = new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; sync(); });
  io.observe(hero);
  document.addEventListener('visibilitychange', sync);

  // context lost: fall back to the backdrop and stop
  const onLost = e => {
    e.preventDefault();
    lost = true;
    live = false;
    clearTimeout(release);
    sync();
    canvas.style.transition = '';
    canvas.style.opacity = '';
    canvas.classList.remove('is-live');
  };
  canvas.addEventListener('webglcontextlost', onLost);

  sync();

  return {
    dispose() {
      running = false;
      lost = true;
      if (raf) cancelAnimationFrame(raf);
      clearTimeout(release);
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', sync);
      canvas.removeEventListener('webglcontextlost', onLost);
      [pGeo, leafGeo].forEach(g => g.dispose());
      [...mats, leafMat, sunMat].forEach(m => m.dispose());
      leaves.dispose();
      sunTex.dispose();
      renderer.dispose();
      canvas.style.transition = '';
      canvas.style.opacity = '';
      canvas.classList.remove('is-live');
    },
  };
}
