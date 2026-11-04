// The tear controller (src/tear.js) driven in Node with minimal DOM stubs: checks the
// lifecycle across consecutive tears, which the physics tests cannot see.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const W = 660;
const H = 468;
let frames = [];
let now = 0;
let skew = 0; // ms by which performance.now() runs ahead of frame timestamps
const listeners = {};
const on = target => (type, fn) => (listeners[target + type] ||= []).push(fn);
globalThis.window = { addEventListener: on('window'), innerHeight: 900 };
globalThis.document = { addEventListener: on('document'), hidden: false };
globalThis.performance = { now: () => now + skew };
globalThis.requestAnimationFrame = cb => frames.push(cb) && frames.length;
globalThis.cancelAnimationFrame = () => {};

const { createTearController } = await import('../src/tear.js');

function harness() {
  const host = {
    handlers: {},
    addEventListener(t, fn) {
      this.handlers[t] = fn;
    },
    setPointerCapture() {},
  };
  const draws = [];
  const view = {
    visible: false,
    setSheet() {},
    detach() {},
    show() {
      this.visible = true;
    },
    hide() {
      this.visible = false;
    },
    draw: (a, f) => draws.push({ active: a, falling: f, ay: a?.pos[a.grab.index * 3 + 1] }),
    releaseIn: null, // ms of the pending release, null if none
    alive: false,
    ensure() {
      this.releaseIn = null; // like the real view: ensure() cancels a pending release
      return (this.alive = true);
    },
    scheduleRelease(ms = 20000) {
      this.releaseIn = ms;
    },
    release() {
      this.alive = false;
      this.releaseIn = null;
    },
  };
  const audio = { begin() {}, update() {}, end() {} };
  let day = 0;
  const torn = [];
  const ctl = createTearController({
    host,
    paper: {
      getBoundingClientRect: () => ({
        left: 0,
        top: 100,
        right: W,
        bottom: 100 + H,
        width: W,
        height: H,
      }),
    },
    topCanvas: { style: {} },
    view,
    audio,
    seedFor: () => day * 31 + 7,
    sheet: () => ({}),
    locked: () => false,
    reducedMotion: () => false,
    onTorn: () => torn.push(++day),
    onLockedTug() {},
    haptic() {},
  });
  const ev = (x, y) => ({
    button: 0,
    pointerId: 1,
    clientX: x,
    clientY: y + 100,
    preventDefault() {},
  });
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++) {
      const q = frames;
      frames = [];
      q.forEach(cb => cb(now)); // a frame's timestamp is its start
      now += 1000 / 60;
    }
  };
  // A pull from the lower right that tears a sheet off, ending with the pointer at (x, y).
  const tearOff = () => {
    host.handlers.pointerdown(ev(W - 20, H - 20));
    let d = 0;
    while (torn.length === tornBefore() && d < 1200) {
      d += 15;
      host.handlers.pointermove(ev(W - 20 - d * 0.4, H - 20 + d));
      tick();
    }
  };
  let base = 0;
  const tornBefore = () => base;
  return { host, view, draws, torn, ev, tick, ctl, tearOff, mark: () => (base = torn.length) };
}

test('you can grab and tear the next sheet while the last one is still falling', () => {
  const h = harness();
  h.mark();
  h.tearOff();
  assert.equal(h.torn.length, 1, 'first sheet torn');
  h.host.handlers.pointerup(h.ev(300, 700));
  h.tick(5); // the first sheet is falling now

  // Grab the next sheet straight away and pull it: it must move in hand every frame.
  h.mark();
  h.host.handlers.pointerdown(h.ev(W - 20, H - 20));
  const y0 = (h.tick(1), h.draws.at(-1).ay);
  for (let k = 1; k <= 400 && h.torn.length === 1; k++) {
    h.host.handlers.pointermove(h.ev(W - 20 - k * 6, H - 20 + k * 15));
    h.tick();
    const last = h.draws.at(-1);
    assert.ok(last.active || h.torn.length === 2, `frame ${k}: the sheet in hand is drawn`);
  }
  assert.equal(h.torn.length, 2, 'second sheet torn while/after the first fell');
  assert.ok(
    h.draws.some(d => d.active && d.ay > y0 + 20),
    'the sheet in hand moved',
  );
  h.host.handlers.pointerup(h.ev(300, 900));
  h.tick(60 * 5);
  assert.equal(h.ctl.busy(), false, 'idle again');
});

test('after a tear, the overlay hands back to the 2D sheet once everything has fallen', () => {
  const h = harness();
  h.mark();
  h.tearOff();
  h.host.handlers.pointerup(h.ev(300, 700));
  h.tick(60 * 5);
  assert.equal(h.view.visible, false, 'overlay hidden');
  assert.equal(h.ctl.busy(), false, 'controller idle');
  assert.equal(frames.length, 0, 'no animation loop at rest');
});

test('frame timestamps earlier than the moment a tear started do not break the paper', () => {
  // WebKit passes the frame's start time, which can precede the performance.now() taken
  // when a grab kicked off the loop. A negative step once turned the simulation into NaN
  // and nothing could be torn afterwards.
  skew = 4;
  try {
    const h = harness();
    for (let n = 1; n <= 6; n++) {
      h.mark();
      h.tearOff();
      assert.equal(h.torn.length, n, `tear ${n} went through`);
      h.host.handlers.pointerup(h.ev(300, 900));
      h.tick(n % 2 ? 10 : 400); // sometimes grab the next while this one falls
    }
    h.tick(60 * 5);
    assert.equal(h.ctl.busy(), false, 'idle again');
  } finally {
    skew = 0;
  }
});

test('hovering without tearing never keeps WebGL alive', () => {
  // Codex review, 3 Nov 2026: pointerenter created the renderer and cancelled its release,
  // and nothing scheduled another, so a hover alone kept WebGL up indefinitely.
  const h = harness();
  h.host.handlers.pointerenter();
  assert.ok(h.view.alive, 'prewarmed on hover');
  assert.ok(h.view.releaseIn > 0, 'release scheduled while hovering');
  h.host.handlers.pointerleave();
  assert.ok(h.view.releaseIn > 0 && h.view.releaseIn <= 5000, 'released soon after leaving');

  // Hover after a completed tear: the post-tear release must survive another hover.
  h.mark();
  h.tearOff();
  h.host.handlers.pointerup(h.ev(300, 900));
  h.tick(60 * 5);
  assert.equal(h.ctl.busy(), false);
  h.host.handlers.pointerenter();
  assert.ok(h.view.releaseIn > 0, 'a hover does not cancel the release for good');

  // But hovering during a tear must not schedule a release under the moving sheet.
  h.host.handlers.pointerdown(h.ev(W - 20, H - 20));
  h.host.handlers.pointermove(h.ev(W - 30, H));
  h.tick();
  h.view.releaseIn = null;
  h.host.handlers.pointerleave();
  assert.equal(h.view.releaseIn, null, 'no release while a sheet is in hand');
  h.host.handlers.pointerup(h.ev(W - 30, H));
  h.tick(60 * 5);
});
