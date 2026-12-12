/* trail.js — a short cursor trail on one fixed 2D canvas: leaves by day, sparks by night. */

export const MAX_PARTICLES = 40;
const LIFE = 700; // ms
const MAX_DT = 50; // ms; a hidden tab must not advance the sim in one huge step

export function spawnCount(dist) {
  if (dist < 4 || dist > 300) return 0; // tiny moves, or a jump (re-entering the window)
  return Math.min(3, 1 + Math.floor(dist / 24));
}

export function stepParticle(p, dt, mode) {
  const d = Math.min(MAX_DT, Math.max(0, dt));
  const life = p.life - d;
  if (life <= 0) return null;
  let { vx, vy } = p;
  if (mode === 'leaf') {
    vy += 0.0006 * d;
    vx += Math.sin(p.rot * 2) * 0.0003 * d;
  } else {
    const k = 0.96 ** (d / 16);
    vx *= k;
    vy *= k;
  }
  return { ...p, x: p.x + vx * d, y: p.y + vy * d, vx, vy, rot: p.rot + p.vr * d, life };
}

export function initTrail() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (matchMedia('(pointer: coarse)').matches) return;
  const canvas = document.querySelector('.cursor-trail');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const root = document.documentElement;

  let dpr = 1;
  const size = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size();
  addEventListener('resize', size, { passive: true });

  let colors = ['', ''];
  let mode = 'leaf';
  const readTheme = () => {
    const cs = getComputedStyle(root);
    colors = [cs.getPropertyValue('--trail-a').trim(), cs.getPropertyValue('--trail-b').trim()];
    mode = root.dataset.theme === 'night' ? 'spark' : 'leaf';
  };
  readTheme();
  new MutationObserver(readTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  let parts = [];
  let raf = 0;
  let last = 0;
  let lx = null;
  let ly = null;

  const draw = p => {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = colors[p.c];
    if (mode === 'leaf') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.beginPath();
      ctx.moveTo(-p.size / 2, 0);
      ctx.quadraticCurveTo(0, -p.size * 0.35, p.size / 2, 0);
      ctx.quadraticCurveTo(0, p.size * 0.35, -p.size / 2, 0);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.shadowColor = colors[p.c];
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.4, 0, 6.2832);
      ctx.fill();
    }
  };

  const frame = now => {
    raf = 0;
    const dt = now - last;
    last = now;
    parts = parts.map(p => stepParticle(p, dt, mode)).filter(Boolean);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.shadowBlur = 0;
    parts.forEach(draw);
    ctx.globalAlpha = 1;
    if (parts.length) raf = requestAnimationFrame(frame); // idle when nothing is alive
  };

  const spawn = (x, y) => {
    const a = Math.random() * 6.2832;
    const speed = 0.04 + Math.random() * 0.08;
    parts.push(mode === 'leaf'
      ? { x, y, vx: (Math.random() - 0.5) * 0.06, vy: -0.02 + Math.random() * 0.04, rot: Math.random() * 6.28,
          vr: (Math.random() - 0.5) * 0.012, life: LIFE, max: LIFE, size: 6 + Math.random() * 3, c: Math.random() < 0.5 ? 0 : 1 }
      : { x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, rot: 0, vr: 0,
          life: LIFE, max: LIFE, size: 2, c: Math.random() < 0.5 ? 0 : 1 });
    if (parts.length > MAX_PARTICLES) parts.shift();
  };

  addEventListener('pointermove', e => {
    if (document.hidden || e.pointerType === 'touch') return;
    if (lx !== null) {
      const n = spawnCount(Math.hypot(e.clientX - lx, e.clientY - ly));
      for (let i = 0; i < n; i++) spawn(e.clientX, e.clientY);
      if (n && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }
    lx = e.clientX;
    ly = e.clientY;
  }, { passive: true });

  // Leaving the window or hiding the tab drops the trail and the last position.
  const reset = () => {
    parts = [];
    lx = ly = null;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
  };
  root.addEventListener('pointerleave', reset);
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
}
