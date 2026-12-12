import test from 'node:test';
import assert from 'node:assert/strict';
import { canRunScene } from '../../assets/js/scene-gate.js';

const ok = { reduced: false, webgl2: true, saveData: false, cores: 8 };

test('canRunScene gates', () => {
  assert.equal(canRunScene(ok), true);
  assert.equal(canRunScene({ ...ok, reduced: true }), false);
  assert.equal(canRunScene({ ...ok, webgl2: false }), false);
  assert.equal(canRunScene({ ...ok, saveData: true }), false);
  assert.equal(canRunScene({ ...ok, cores: 2 }), false);
  assert.equal(canRunScene({ reduced: false, webgl2: true, saveData: false }), true);
});

// hero-scene.js is imported lazily so a missing vendor file fails only these tests.
test('heroExit', async () => {
  const { heroExit } = await import('../../assets/js/hero-scene.js');
  assert.equal(heroExit(0, 800), 0);
  assert.equal(heroExit(-400, 800), 0.5);
  assert.equal(heroExit(-2000, 800), 1);
  assert.equal(heroExit(100, 800), 0);
  assert.equal(heroExit(0, 0), 0);
});

test('readSceneColors trims values', async () => {
  const { readSceneColors } = await import('../../assets/js/hero-scene.js');
  const vals = { '--scene-bg': ' #000 ', '--scene-line': '#111', '--scene-core': '#222',
                 '--scene-particle': '#333', '--scene-grid': '#444',
                 '--trail-a': ' #555 ', '--cursor-light': '#666 ' };
  assert.deepStrictEqual(readSceneColors(n => vals[n]),
    { bg: '#000', line: '#111', core: '#222', particle: '#333', grid: '#444', leafAlt: '#555', sun: '#666' });
});

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} !~ ${b}`);
const D = Math.PI / 180;

test('parallaxTarget', async () => {
  const { parallaxTarget } = await import('../../assets/js/hero-scene.js');
  let r = parallaxTarget(0, 0, 12);
  near(r.rx, 0); near(r.ry, 0);
  near(parallaxTarget(0.5, 0, 12).ry, 12 * D);
  r = parallaxTarget(-0.5, 0.5, 12);
  near(r.ry, -12 * D); near(r.rx, 12 * D);
  const a = parallaxTarget(3, -3, 12);
  const b = parallaxTarget(0.5, -0.5, 12);
  near(a.rx, b.rx); near(a.ry, b.ry);
});

test('insideRect is inclusive', async () => {
  const { insideRect } = await import('../../assets/js/hero-scene.js');
  const r = { left: 0, top: 0, right: 10, bottom: 10 };
  assert.equal(insideRect(5, 5, r), true);
  assert.equal(insideRect(10, 10, r), true);
  assert.equal(insideRect(11, 5, r), false);
});
