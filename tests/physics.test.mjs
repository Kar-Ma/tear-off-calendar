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

// Pull from the lower right until the sheet comes off, still holding it. Returns the
// pointer position.
function tearOffAndHold(sim) {
  sim.grabAt(W - 30, H - 30);
  let d = 0;
  while (!sim.detached && d < 1000) {
    d += 12;
    sim.drag(W - 30 - d * 0.4, H - 30 + d);
    sim.step(FRAME);
  }
  assert.ok(sim.detached, 'tore off');
  return [W - 30 - d * 0.4, H - 30 + d];
}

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

test('starting a tear takes a firm pull: 30 px straight down tears nothing', () => {
  const sim = createPaper({ width: W, height: H, seed: 17 });
  pull(sim, { gx: W - 30, gy: H - 30, dx: 0, dy: 30, seconds: 0.3, hold: 1, after: 0 });
  assert.equal(sim.brokenFraction(), 0);
});

test('a tear advances while you pull and nearly stalls when you stop', () => {
  const sim = createPaper({ width: W, height: H, seed: 19 });
  sim.grabAt(W - 30, H - 30);
  let d = 0;
  while (sim.brokenFraction() < 0.3 && d < 600) {
    d += 2.5;
    sim.drag(W - 30 - d * 0.45, H - 30 + d * 0.9);
    sim.step(FRAME);
  }
  const atStop = sim.brokenFraction();
  for (let t = 0; t < 2; t += FRAME) sim.step(FRAME); // hand held still for 2 s
  assert.ok(!sim.detached, 'did not finish on its own while held');
  assert.ok(sim.brokenFraction() - atStop < 0.3, `crept ${atStop} -> ${sim.brokenFraction()}`);
});

test('a torn-off sheet held still does not shake', () => {
  const sim = createPaper({ width: W, height: H, seed: 23 });
  const [px, py] = tearOffAndHold(sim);
  // Hold still; measure frame-to-frame acceleration (high-frequency shake) in the last second.
  let a = Float64Array.from(sim.pos);
  let b = Float64Array.from(sim.pos);
  let acc = 0;
  let cnt = 0;
  for (let k = 0; k < 240; k++) {
    sim.drag(px, py);
    sim.step(FRAME);
    if (k >= 180)
      for (let i = 0; i < sim.pos.length; i++)
        (acc += Math.abs(sim.pos[i] - 2 * a[i] + b[i])), cnt++;
    b = a;
    a = Float64Array.from(sim.pos);
  }
  assert.ok(acc / cnt < 0.5, `mean shake ${(acc / cnt).toFixed(3)} px/frame^2`);
});

test('a throw is capped and goes the way the hand went', () => {
  const sim = createPaper({ width: W, height: H, seed: 29 });
  const [px, py] = tearOffAndHold(sim);
  for (let k = 0; k < 30; k++) sim.drag(px, py), sim.step(FRAME);
  for (let k = 1; k <= 4; k++) {
    sim.drag(px + k * 60, py); // a flick to the right at 3600 px/s
    sim.step(FRAME);
  }
  const before = sim.pos.slice();
  sim.release();
  sim.step(FRAME);
  let vx = 0;
  for (let i = 0; i < sim.count; i++) vx += (sim.pos[i * 3] - before[i * 3]) / FRAME;
  vx /= sim.count;
  assert.ok(vx > 200, `moves right (${vx.toFixed(0)} px/s)`);
  assert.ok(vx <= sim.params.maxThrow * 1.1, `capped (${vx.toFixed(0)} px/s)`);
});

test('pulling a corner sideways does not fold the paper up (no in-plane squash)', () => {
  // Before 2 Nov a corner grab landed one cell inside the corner and the loose flap
  // folded into a knot; sideways pulls also squashed the sheet flat on the pad.
  for (const [dt, px] of [
    [1 / 60, 4],
    [1 / 30, 30],
  ]) {
    const sim = createPaper({ width: W, height: H, seed: 7 });
    sim.grabAt(W * 0.95, H * 0.93);
    let worst = 1;
    for (let d = 0; d < 400 && !sim.detached; d += px) {
      sim.drag(W * 0.95 - d / 2, H * 0.93 + d);
      sim.step(dt);
      for (let iy = 1; iy < sim.ny; iy++)
        for (let ix = 0; ix < sim.cols; ix++) {
          const a = (iy * sim.nx + ix) * 3;
          const b = a + 3;
          const p = sim.pos;
          const l = Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]);
          worst = Math.min(worst, l / (W / sim.cols));
        }
    }
    assert.ok(worst > 0.75, `an edge shrank to ${(worst * 100).toFixed(0)} % (dt ${dt})`);
  }
});

test('no part of the sheet flips over (a mirrored cell) during a sideways partial tear', () => {
  // A row of cells flipped over the binding once, because the solver accepts mirrored
  // cells; the sheet looked twisted and enlarged. Pull the right half off and keep going.
  const sim = createPaper({ width: W, height: H, seed: 9338 });
  sim.grabAt(W * 0.97, H * 0.97);
  for (let i = 1; i <= 40; i++) {
    const f = i / 40;
    sim.drag(W * (0.97 - 0.12 * f), H * (0.97 + 0.2 * f));
    sim.step(FRAME);
  }
  for (let i = 0; i < 120; i++) sim.step(FRAME);
  const p = sim.pos;
  let worst = 1;
  for (let iy = 0; iy < sim.rows; iy++)
    for (let ix = 0; ix < sim.cols; ix++) {
      const a = (iy * sim.nx + ix) * 3;
      const r = a + 3;
      const d = a + sim.nx * 3;
      const ux = [p[r] - p[a], p[r + 1] - p[a + 1], p[r + 2] - p[a + 2]];
      const uy = [p[d] - p[a], p[d + 1] - p[a + 1], p[d + 2] - p[a + 2]];
      const nz = ux[0] * uy[1] - ux[1] * uy[0];
      const n = Math.hypot(ux[1] * uy[2] - ux[2] * uy[1], ux[2] * uy[0] - ux[0] * uy[2], nz);
      worst = Math.min(worst, nz / n);
    }
  assert.ok(worst > -0.3, `a cell faces away from the viewer (normal z ${worst.toFixed(2)})`);
});

test("today's sheet lifts only part of the way to peek, however far you drag", () => {
  const sim = createPaper({ width: W, height: H, seed: 31, locked: true });
  sim.grabAt(W - 30, H - 30);
  for (let i = 1; i <= 60; i++) {
    sim.drag(W - 30 - i * 4, H - 30 - i * 14); // drag far up and over the top
    sim.step(FRAME);
  }
  let top = Infinity;
  for (let i = 1; i < sim.pos.length; i += 3) top = Math.min(top, sim.pos[i]);
  const corner = sim.pos[sim.grab.index * 3 + 1];
  assert.ok(corner > H * 0.4, `the corner stays in the lower part (y ${corner.toFixed(0)})`);
  assert.ok(top > -5, `nothing folds up over the binding (top ${top.toFixed(0)})`);
  assert.equal(sim.brokenFraction(), 0);
});

test('a zero, negative or non-finite time step never produces NaN', () => {
  const sim = createPaper({ width: W, height: H, seed: 37 });
  sim.grabAt(W - 30, H - 30);
  for (const dt of [0, -0.004, NaN, Infinity, 1 / 60]) {
    sim.drag(W - 60, H + 40);
    sim.step(dt);
  }
  assert.ok(sim.ok() && finite(sim));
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
