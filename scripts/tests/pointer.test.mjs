import test from 'node:test';
import assert from 'node:assert/strict';
import { tiltFor, tiltEnabled } from '../../assets/js/pointer.js';

// Normalise -0 so deepStrictEqual doesn't distinguish it from 0.
const z = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === 0 ? 0 : v]));

test('tiltFor centre is flat', () => {
  assert.deepStrictEqual(z(tiltFor(0.5, 0.5, 10)), { rx: 0, ry: 0, tx: 0, ty: 0 });
});

test('tiltFor right edge', () => {
  assert.deepStrictEqual(z(tiltFor(1, 0.5, 10)), { rx: 0, ry: 10, tx: 0.5, ty: 0 });
});

test('tiltFor top edge', () => {
  assert.deepStrictEqual(z(tiltFor(0.5, 0, 10)), { rx: 10, ry: 0, tx: 0, ty: -0.5 });
});

test('tiltFor bottom edge', () => {
  assert.deepStrictEqual(z(tiltFor(0.5, 1, 10)), { rx: -10, ry: 0, tx: 0, ty: 0.5 });
});

test('tiltFor clamps inputs', () => {
  assert.deepStrictEqual(z(tiltFor(2, -1, 10)), { rx: 10, ry: 10, tx: 0.5, ty: -0.5 });
});

test('tiltEnabled only when nothing blocks it', () => {
  assert.equal(tiltEnabled({ focusWithin: true, coarse: false, reduced: false }), false);
  assert.equal(tiltEnabled({ focusWithin: false, coarse: false, reduced: false }), true);
  assert.equal(tiltEnabled({ focusWithin: false, coarse: true, reduced: false }), false);
  assert.equal(tiltEnabled({ focusWithin: false, coarse: false, reduced: true }), false);
});
