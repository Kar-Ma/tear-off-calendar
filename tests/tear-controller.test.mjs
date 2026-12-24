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

// `size` scales the sheet's rect on screen (the calendar resized), 1 being W x H.
function harness({ overlay = null, size = 1 } = {}) {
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
    draw: (a, f, _rect, activeElsewhere = false, fallingElsewhere = false) =>
      draws.push({
        active: a,
        falling: f,
        ay: a?.pos[a.grab.index * 3 + 1],
        activeElsewhere,
        fallingElsewhere,
      }),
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
        right: W * size,
        bottom: 100 + H * size,
        width: W * size,
        height: H * size,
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
    overlay,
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

// --- The screen-wide overlay (the Mac app draws a moving sheet beyond the window) --------

// Stands in for the overlay: it "shows" a sheet from its third frame on, and its screen
// ends at `floor` (viewport px), far below the window's 900.
function fakeOverlay({ floor = 2400 } = {}) {
  const o = {
    prepared: 0,
    begun: [],
    ended: [],
    sent: [],
    live: new Map(),
    prepare: () => o.prepared++,
    begin(canvas) {
      o.begun.push(canvas);
      o.live.set(o.begun.length, 0);
      return o.begun.length;
    },
    frame(id, sim, rect, front) {
      assert.ok(o.live.has(id), 'no frame for a sheet that was ended or never begun');
      o.live.set(id, o.live.get(id) + 1);
      o.sent.push({ id, front, top: sim.top() + rect.top });
      return o.live.get(id) >= 3;
    },
    floor: () => floor,
    end(id) {
      o.ended.push(id);
      o.live.delete(id);
    },
  };
  return o;
}

test('a grabbed sheet goes to the overlay, and the window draws it until the overlay does', () => {
  const overlay = fakeOverlay();
  const h = harness({ overlay });
  h.host.handlers.pointerdown(h.ev(W - 20, H - 20));
  assert.equal(overlay.begun.length, 1, 'handed over at the grab, not at the tear');
  h.host.handlers.pointermove(h.ev(W - 40, H - 60));
  h.tick(2);
  assert.equal(h.draws.at(-1).activeElsewhere, false, 'the window still draws it: no gap');
  h.tick(2);
  assert.equal(h.draws.at(-1).activeElsewhere, true, 'the overlay has it now');
  assert.ok(overlay.sent.every(f => f.id === 1 && !f.front));
});

test('a sheet let go untorn leaves the overlay when it lies flat again', () => {
  const overlay = fakeOverlay();
  const h = harness({ overlay });
  h.host.handlers.pointerdown(h.ev(W - 20, H - 20));
  h.host.handlers.pointermove(h.ev(W - 40, H - 60));
  h.tick(5);
  h.host.handlers.pointerup(h.ev(W - 40, H - 60));
  h.tick(400);
  assert.equal(h.torn.length, 0);
  assert.deepEqual(overlay.ended, [1]);
  assert.equal(overlay.live.size, 0, 'nothing stays up at rest');
  assert.equal(h.view.visible, false);
});

test('a torn sheet falls to the bottom of the screen, not of the window', () => {
  const overlay = fakeOverlay();
  const h = harness({ overlay });
  h.tearOff();
  assert.equal(overlay.begun.length, 1, 'the same sheet, not handed over again when it tears');
  assert.equal(overlay.prepared, 1, "the next sheet's picture is made ready while this one falls");
  h.host.handlers.pointerup(h.ev(W - 300, H + 300));
  h.tick(240);
  const fall = overlay.sent.filter(f => f.id === 1 && f.front);
  assert.ok(fall.length > 0, 'the falling sheet passes in front');
  const lowest = Math.max(...fall.map(f => f.top));
  assert.ok(lowest > window.innerHeight + 200, `it fell past the window (top at ${lowest})`);
  assert.deepEqual(overlay.ended, [1], 'and was let go once out of sight');
  assert.equal(overlay.live.size, 0);
});

test('the sheet in hand and the falling sheet are both in the overlay', () => {
  const overlay = fakeOverlay();
  const h = harness({ overlay });
  h.tearOff();
  h.host.handlers.pointerup(h.ev(W - 300, H + 300));
  h.tick(3);
  h.host.handlers.pointerdown(h.ev(W - 20, H - 20)); // the next sheet, straight away
  h.tick(4);
  assert.deepEqual([...overlay.live.keys()], [1, 2]);
  const last = h.draws.at(-1);
  assert.ok(last.activeElsewhere && last.fallingElsewhere);
  h.host.handlers.pointerup(h.ev(W - 20, H - 20));
  h.tick(600);
  assert.equal(overlay.live.size, 0, 'both let go in the end');
});

test('an overlay that will not take a sheet is never sent one', () => {
  const overlay = { ...fakeOverlay(), begin: () => 0, frame: () => assert.fail('frame sent') };
  const h = harness({ overlay });
  h.tearOff();
  h.host.handlers.pointerup(h.ev(W - 300, H + 300));
  h.tick(240);
  assert.equal(h.torn.length, 1);
  assert.ok(h.draws.every(d => !d.activeElsewhere && !d.fallingElsewhere));
});

test('a calendar resized smaller or larger tears exactly the same', () => {
  // The same pull, as fractions of the sheet, at three sizes: the paper is simulated at one
  // size whatever the sheet's size on screen (SIM_WIDTH in src/tear.js), so the sheet must
  // come off on the same frame, having moved the same way.
  const pull = size => {
    const h = harness({ size });
    const at = (x, y) => h.ev(x * W * size, y * H * size);
    const path = [];
    h.host.handlers.pointerdown(at(0.96, 0.95));
    let frame = 0;
    while (!h.torn.length && frame < 400) {
      frame++;
      h.host.handlers.pointermove(at(0.96 - frame * 0.004, 0.95 + frame * 0.012));
      h.tick();
      path.push(h.draws.at(-1).ay ?? null);
    }
    return { frame, path, torn: h.torn.length };
  };
  const base = pull(1);
  assert.equal(base.torn, 1, 'the pull tears the sheet off');
  for (const size of [0.6, 1.8]) {
    const other = pull(size);
    assert.equal(other.frame, base.frame, `torn on the same frame at ${size}x`);
    other.path.forEach((y, i) => {
      if (y === null || base.path[i] === null) return;
      assert.ok(
        Math.abs(y - base.path[i]) < 0.01,
        `frame ${i} at ${size}x: ${y} vs ${base.path[i]}`,
      );
    });
  }
});
