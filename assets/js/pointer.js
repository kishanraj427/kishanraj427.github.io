/* pointer.js — tilt, glare and parallax on [data-tilt], plus the ambient light.
   Writes --rx/--ry/--tx/--ty/--gx/--gy; the transforms live in CSS. */

const EASE = 0.18; // fraction of the remaining distance covered per frame
const EPS = 0.01;

const clamp01 = v => Math.min(1, Math.max(0, v));

export function tiltFor(px, py, max) {
  const x = clamp01(px);
  const y = clamp01(py);
  return { rx: -(y - 0.5) * 2 * max, ry: (x - 0.5) * 2 * max, tx: x - 0.5, ty: y - 0.5 };
}

export function tiltEnabled({ focusWithin, coarse, reduced }) {
  return !focusWithin && !coarse && !reduced;
}

const UNITS = { rx: 'deg', ry: 'deg', tx: '', ty: '', gx: '%', gy: '%' };
const TILT_KEYS = ['rx', 'ry', 'tx', 'ty'];

export function initPointer() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (matchMedia('(pointer: coarse)').matches) return;

  const states = [...document.querySelectorAll('[data-tilt]')].map(el => ({
    el,
    max: Number(el.dataset.tilt) || 10,
    cur: { rx: 0, ry: 0, tx: 0, ty: 0, gx: 50, gy: 50 },
    tgt: { rx: 0, ry: 0, tx: 0, ty: 0, gx: 50, gy: 50 },
    hovered: false,
    active: false,
    rect: null,
    dirty: false,
  }));

  let raf = 0;

  const write = s => {
    for (const k in s.cur) s.el.style.setProperty('--' + k, s.cur[k].toFixed(3) + UNITS[k]);
  };

  const tick = () => {
    raf = 0;
    let busy = false;
    for (const s of states) {
      if (s.hovered && s.el.matches(':focus-within')) TILT_KEYS.forEach(k => { s.tgt[k] = 0; });
      let moving = false;
      for (const k in s.cur) {
        const d = s.tgt[k] - s.cur[k];
        if (Math.abs(d) > EPS) { s.cur[k] += d * EASE; moving = true; } else s.cur[k] = s.tgt[k];
      }
      if (moving || s.hovered) { write(s); s.dirty = true; busy = true; }
      else if (s.dirty) {
        // Settled: drop the inline values so the CSS focus pose can apply.
        for (const k in s.cur) s.el.style.removeProperty('--' + k);
        s.dirty = false;
      }
    }
    if (busy) raf = requestAnimationFrame(tick);
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };

  const inside = (r, x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

  const exit = s => {
    s.active = false;
    s.hovered = false;
    s.el.classList.remove('is-tilting');
    TILT_KEYS.forEach(k => { s.tgt[k] = 0; });
    wake();
  };

  // All tracking uses the rect cached on enter: a tilted element's own rect
  // moves away from the pointer at its edges, which made hover flicker there.
  const track = (s, x, y) => {
    const r = s.rect;
    if (!inside(r, x, y)) { exit(s); return; }
    const px = (x - r.left) / r.width;
    const py = (y - r.top) / r.height;
    s.hovered = true;
    s.tgt.gx = clamp01(px) * 100;
    s.tgt.gy = clamp01(py) * 100;
    const on = tiltEnabled({ focusWithin: s.el.matches(':focus-within'), coarse: false, reduced: false });
    Object.assign(s.tgt, on ? tiltFor(px, py, s.max) : { rx: 0, ry: 0, tx: 0, ty: 0 });
    wake();
  };

  // Cache the rect and start tracking. Also used by pointermove, because a scroll
  // ends tracking and the browser sends no new pointerenter if the pointer stays put.
  const activate = (s, e) => {
    if (s.active || e.pointerType === 'touch') return;
    s.rect = s.el.getBoundingClientRect();
    if (!s.rect.width || !s.rect.height) return;
    s.active = true;
    s.el.classList.add('is-tilting');
    track(s, e.clientX, e.clientY);
  };

  for (const s of states) {
    s.el.addEventListener('pointerenter', e => activate(s, e));

    s.el.addEventListener('pointermove', e => {
      if (s.active) track(s, e.clientX, e.clientY);
      else activate(s, e);
    });

    // Still inside the cached rect: the edge moved, not the pointer. Keep going.
    s.el.addEventListener('pointerleave', e => {
      if (s.active && !inside(s.rect, e.clientX, e.clientY)) exit(s);
    });
  }

  addEventListener('pointermove', e => {
    for (const s of states) if (s.active) track(s, e.clientX, e.clientY);
  }, { passive: true });
  // The cached rects go stale on scroll, and a pointer leaving the page sends no move.
  addEventListener('scroll', () => states.forEach(s => s.active && exit(s)), { passive: true });
  document.documentElement.addEventListener('pointerleave', () => states.forEach(s => s.active && exit(s)));

  // Ambient light: one write per frame, whatever the event rate.
  const root = document.documentElement;
  let mx = 50;
  let my = 30;
  let pending = false;
  addEventListener('pointermove', e => {
    mx = (e.clientX / innerWidth) * 100;
    my = (e.clientY / innerHeight) * 100;
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      root.style.setProperty('--mx', mx.toFixed(1) + '%');
      root.style.setProperty('--my', my.toFixed(1) + '%');
      root.style.setProperty('--mxn', (mx / 100 - 0.5).toFixed(3)); // -0.5..0.5, for parallax in CSS
      root.style.setProperty('--myn', (my / 100 - 0.5).toFixed(3));
      root.classList.add('has-pointer'); // the cursor light shows once the pointer is known
    });
  }, { passive: true });
}
