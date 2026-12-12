/* depth.js — scroll progress for [data-depth] elements, written as --p (-1…1).
   CSS turns --p into motion; the page-level --scroll (0…1) goes on <html>. */

const STAGGER_CAP = 8;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// -1 arriving, 0 at rest, 1 leaving; measured from the element's edges.
export function progress(top, bottom, vh) {
  if (!(vh > 0) || !Number.isFinite(top) || !Number.isFinite(bottom)) return 0;
  if (top > 0.75 * vh) return -Math.min(1, (top - 0.75 * vh) / (0.25 * vh));
  if (bottom < 0.25 * vh) return Math.min(1, (0.25 * vh - bottom) / (0.25 * vh));
  return 0;
}

export function pageProgress(scrollY, scrollHeight, vh) {
  if (!(scrollHeight > vh)) return 0;
  return clamp(scrollY / (scrollHeight - vh), 0, 1);
}

// Later items in a row lag on arrival but still reach -1 and 0.
export function staggered(p, i) {
  if (p >= 0) return p;
  return -(1 - (1 - -p) ** (1 + 0.5 * i));
}

export function columnIndex(tops) {
  const seen = new Map();
  return tops.map(t => {
    const n = seen.get(t) || 0;
    seen.set(t, n + 1);
    return n;
  });
}

let ctx = null;

// Layout position ignoring transforms, so our own motion never feeds back.
function docTop(el) {
  let y = 0;
  for (let n = el; n; n = n.offsetParent) y += n.offsetTop;
  return y;
}

function writeP(el, p) {
  const v = p.toFixed(4);
  if (el._p !== v) { el._p = v; el.style.setProperty('--p', v); }
}

function measure(el, vh) {
  if (!el.offsetParent || !el.offsetHeight) return 0;
  const top = docTop(el) - scrollY;
  return progress(top, top + el.offsetHeight, vh);
}

function indexGrids(items) {
  const byParent = new Map();
  items.forEach(el => {
    if (el.dataset.depth !== 'grid') return;
    if (!byParent.has(el.parentElement)) byParent.set(el.parentElement, []);
    byParent.get(el.parentElement).push(el);
  });
  byParent.forEach(list => {
    const shown = list.filter(el => el.offsetParent);
    const cols = columnIndex(shown.map(el => el.offsetTop));
    shown.forEach((el, i) => { el._col = Math.min(cols[i], STAGGER_CAP); });
  });
}

function update(all) {
  const vh = innerHeight;
  const list = all ? ctx.items : ctx.active;
  list.forEach(el => {
    const p = measure(el, vh);
    writeP(el, el.dataset.depth === 'grid' ? staggered(p, el._col || 0) : p);
  });
  document.documentElement.style.setProperty(
    '--scroll', pageProgress(scrollY, document.documentElement.scrollHeight, vh).toFixed(4));
}

export function initDepth() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const items = [...document.querySelectorAll('[data-depth]')];
  if (!items.length) return;
  ctx = { items, active: new Set() };

  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) ctx.active.add(e.target);
      else {
        ctx.active.delete(e.target);
        // One last write so a fast scroll doesn't strand a half-way value.
        const p = measure(e.target, innerHeight);
        writeP(e.target, e.target.dataset.depth === 'grid' ? staggered(p, e.target._col || 0) : p);
      }
    });
    schedule();
  }, { rootMargin: '50% 0px' });
  items.forEach(el => io.observe(el));

  let ticking = false;
  const schedule = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; update(false); });
  };

  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', () => { indexGrids(items); update(true); }, { passive: true });

  indexGrids(items);
  update(true);
}

export function refreshDepth() {
  if (!ctx) return;
  indexGrids(ctx.items);
  update(true);
}
