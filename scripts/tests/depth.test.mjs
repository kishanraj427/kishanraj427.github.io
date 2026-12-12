import test from 'node:test';
import assert from 'node:assert/strict';
import { progress, pageProgress, staggered, columnIndex } from '../../assets/js/depth.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} !~ ${b}`);

test('progress: arriving', () => {
  near(progress(1000, 1400, 1000), -1);
  near(progress(875, 1300, 1000), -0.5);
  near(progress(2000, 2400, 1000), -1);
});

test('progress: at rest, including a tall block being read', () => {
  near(progress(750, 1200, 1000), 0);
  near(progress(-3000, 900, 1000), 0);
  near(progress(-200, 250, 1000), 0);
});

test('progress: leaving', () => {
  near(progress(-300, 125, 1000), 0.5);
  near(progress(-500, 0, 1000), 1);
  near(progress(-900, -500, 1000), 1);
});

test('progress: zero viewport gives 0, never NaN', () => {
  const v = progress(0, 0, 0);
  near(v, 0);
  assert.equal(Number.isNaN(v), false);
});

test('pageProgress', () => {
  near(pageProgress(0, 1000, 1000), 0);
  near(pageProgress(500, 2000, 1000), 0.5);
  near(pageProgress(5000, 2000, 1000), 1);
  assert.equal(Number.isNaN(pageProgress(0, 0, 0)), false);
});

test('staggered', () => {
  near(staggered(-1, 3), -1);
  near(staggered(0, 3), 0);
  near(staggered(-0.5, 0), -0.5);
  assert.ok(staggered(-0.5, 2) < -0.5);
  near(staggered(0.4, 5), 0.4);
});

test('columnIndex', () => {
  assert.deepStrictEqual(columnIndex([0, 0, 0, 100, 100]), [0, 1, 2, 0, 1]);
});
