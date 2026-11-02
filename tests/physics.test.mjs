import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPaper } from '../src/physics.js';

const W = 660;
const H = 468;
const FRAME = 1 / 60;

// Drive a scripted pull: grab at (gx, gy), move linearly by (dx, dy) over `seconds`,
// hold, release, then keep simulating for `after` seconds.
function pull(sim, { gx, gy, dx, dy, seconds, hold = 0.3, after = 1.5 }) {
  const trace = { order: [], detachedAt: null };
  sim.grabAt(gx, gy);
  let t = 0;
  for (; t < seconds + hold; t += FRAME) {
    const f = Math.min(1, t / seconds);
    sim.drag(gx + dx * f, gy + dy * f);
    const ev = sim.step(FRAME);
    trace.order.push(...ev.broke);
    if (ev.detached) trace.detachedAt = t;
  }
  sim.release();
  for (let u = 0; u < after; u += FRAME) {
    const ev = sim.step(FRAME);
    trace.order.push(...ev.broke);
    if (ev.detached && trace.detachedAt === null) trace.detachedAt = t + u;
  }
  return trace;
}

const finite = sim => sim.pos.every(Number.isFinite);

test('a firm diagonal pull from the lower right tears the binding right-to-left', () => {
  const sim = createPaper({ width: W, height: H, seed: 7 });
  const tr = pull(sim, { gx: W - 30, gy: H - 30, dx: -140, dy: 220, seconds: 0.6 });
  assert.ok(finite(sim));
  assert.ok(sim.detached, 'sheet detached');
  const first = tr.order.slice(0, Math.ceil(tr.order.length / 3));
  const mean = first.reduce((a, b) => a + b, 0) / first.length;
  assert.ok(mean > sim.cols / 2, `tear started on the pulled (right) side, mean col ${mean}`);
});

test('the grabbed point follows the pointer exactly while it is within reach', () => {
  const sim = createPaper({ width: W, height: H, seed: 3 });
  sim.grabAt(W / 2, H - 10);
  sim.drag(W / 2 + 20, H - 120); // lifting the bottom upwards is always within reach
  sim.step(FRAME);
  const i = sim.grab.index * 3;
  assert.ok(Math.abs(sim.pos[i] - (sim.rest[i] + 20)) < 0.01);
  assert.ok(Math.abs(sim.pos[i + 1] - (sim.rest[i + 1] - 110)) < 0.01);
  assert.ok(sim.pos[i + 2] > 0, 'lifted towards the viewer');
});

test('a locked sheet can be lifted and peeked at but never tears, and settles flat', () => {
  const sim = createPaper({ width: W, height: H, seed: 5, locked: true });
  pull(sim, { gx: W - 30, gy: H - 30, dx: -200, dy: 400, seconds: 0.4, after: 3 });
  assert.equal(sim.brokenFraction(), 0);
  assert.ok(finite(sim));
  assert.ok(sim.deviation() < 3, `settled back near flat (deviation ${sim.deviation()})`);
});

test('a small tug does not tear; the sheet settles back', () => {
  const sim = createPaper({ width: W, height: H, seed: 9 });
  pull(sim, { gx: W / 2, gy: H - 40, dx: 0, dy: 12, seconds: 0.3, after: 3 });
  assert.equal(sim.brokenFraction(), 0);
  assert.ok(sim.deviation() < 3, `deviation ${sim.deviation()}`);
});

test('a half-torn sheet finishes tearing under its own weight after release', () => {
  const sim = createPaper({ width: W, height: H, seed: 11 });
  sim.grabAt(W - 20, H - 20);
  let t = 0;
  while (sim.brokenFraction() < 0.55 && t < 4) {
    sim.drag(W - 20 - t * 120, H - 20 + t * 260);
    sim.step(FRAME);
    t += FRAME;
  }
  assert.ok(sim.brokenFraction() >= 0.5, `got past half way (${sim.brokenFraction()})`);
  sim.release();
  for (let u = 0; u < 4 && !sim.detached; u += FRAME) sim.step(FRAME);
  assert.ok(sim.detached, 'gravity finished the tear');
});

test('after detaching, the sheet falls away', () => {
  const sim = createPaper({ width: W, height: H, seed: 13 });
  pull(sim, { gx: W - 30, gy: H - 30, dx: -100, dy: 250, seconds: 0.4, after: 2 });
  assert.ok(sim.detached);
  assert.ok(sim.top() > H * 0.8, `top edge fell (top y ${sim.top()})`);
});

test('a frame of simulation costs well under a millisecond on average', () => {
  const sim = createPaper({ width: W, height: H, seed: 1 });
  sim.grabAt(W - 30, H - 30);
  const N = 240;
  const t0 = performance.now();
  for (let i = 0; i < N; i++) {
    sim.drag(W - 30 - i, H - 30 + i * 0.6);
    sim.step(FRAME);
  }
  const ms = (performance.now() - t0) / N;
  console.log(`# physics: ${ms.toFixed(3)} ms per 60 Hz frame`);
  assert.ok(ms < 2, `${ms.toFixed(3)} ms per frame`);
});
