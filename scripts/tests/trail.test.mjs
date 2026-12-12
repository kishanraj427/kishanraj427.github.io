import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnCount, stepParticle, MAX_PARTICLES } from '../../assets/js/trail.js';

const P = over => ({ x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0.01, life: 700, max: 700, ...over });

test('spawnCount', () => {
  assert.equal(spawnCount(2), 0);
  assert.equal(spawnCount(10), 1);
  assert.equal(spawnCount(30), 2);
  assert.equal(spawnCount(120), 3);
  assert.equal(spawnCount(500), 0); // a jump, e.g. re-entering the window
});

test('stepParticle expires', () => {
  assert.equal(stepParticle(P({ life: 10 }), 16, 'leaf'), null);
});

test('stepParticle clamps a huge dt (hidden tab)', () => {
  const r = stepParticle(P(), 5000, 'leaf');
  assert.equal(r.life, 650);
});

test('leaf mode falls and tumbles', () => {
  const r = stepParticle(P(), 16, 'leaf');
  assert.ok(r.vy > 0);
  assert.ok(r.rot > 0);
});

test('spark mode damps, with no gravity', () => {
  const r = stepParticle(P({ vx: 1 }), 16, 'spark');
  assert.ok(r.vx < 1);
  assert.equal(r.vy, 0);
});

test('MAX_PARTICLES', () => {
  assert.equal(MAX_PARTICLES, 40);
});
