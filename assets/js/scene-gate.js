/* scene-gate.js — decides whether the hero Three.js scene may load, then loads it.
   Kept tiny: it is on the first-paint path; hero-scene.js and Three.js are not. */

export function canRunScene({ reduced, webgl2, saveData, cores }) {
  return !reduced && webgl2 && !saveData && (cores === undefined || cores >= 4);
}

function hasWebgl2() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (gl) gl.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch (e) {
    return false;
  }
}

export function loadScene() {
  const start = () => {
    const canvas = document.querySelector('.hero__scene');
    const hero = document.querySelector('.hero');
    if (!canvas || !hero) return;

    const ok = canRunScene({
      reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      webgl2: hasWebgl2(),
      saveData: !!(navigator.connection && navigator.connection.saveData),
      cores: navigator.hardwareConcurrency || undefined,
    });
    if (!ok) return;

    // A failed import leaves the static backdrop in place.
    import('./hero-scene.js').then(m => m.mountScene(canvas, hero)).catch(() => {});
  };

  const idle = () => (window.requestIdleCallback
    ? requestIdleCallback(start, { timeout: 2000 })
    : setTimeout(start, 200));

  if (document.readyState === 'complete') idle();
  else addEventListener('load', idle, { once: true });
}
