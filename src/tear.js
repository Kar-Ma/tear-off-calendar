// Tear interaction controller: pointer and keyboard input -> paper simulation -> WebGL
// overlay, sound and haptics. Knows nothing about dates or persistence; main.js supplies
// callbacks.
//
// Lifecycle of one sheet:
//   idle (2D canvas)  --pointerdown-->  held (sim runs, overlay visible, 2D top hidden)
//   held --release, binding intact--> settling --> idle (overlay hidden, 2D shown)
//   held --release, binding partly broken--> settling --> hanging (static overlay)
//   any --last binding point breaks--> onTorn() fires immediately, the new top sheet is
//        drawn in 2D underneath, and the old sheet keeps falling in the overlay until it
//        leaves the window --> idle
// The animation loop only runs while something is moving.
import { createPaper } from './physics.js';

const SETTLE_SPEED = 4; // px/s
const SETTLE_DEVIATION = 0.8; // px
const FALL_TIMEOUT = 3.5; // s after detaching

export function createTearController({
  host, // element receiving pointer input (covers the sheet)
  paper, // element whose rect is the sheet's on-screen rect
  topCanvas, // 2D canvas showing the current sheet at rest
  view, // tear-view
  audio, // tear audio
  seedFor, // () => integer seed for the current sheet's binding strengths
  sheet, // () => rendered canvas of the current sheet (cut along its tear line)
  locked, // () => true if the current sheet must not tear (today's sheet)
  reducedMotion, // () => boolean
  onTorn, // ({ all }) => void, commit the tear
  onLockedTug, // () => void, explain why today's sheet does not tear
  haptic, // (kind) => void
}) {
  let sim = null; // simulation of the current top sheet (null when flat and idle)
  let falling = null; // detached simulation still on screen
  let pointerId = null;
  let script = null; // scripted pull for button/keyboard
  let raf = 0;
  let last = 0;
  let quiet = 0;
  let lastHaptic = 0;
  let tearAll = false;

  const rect = () => paper.getBoundingClientRect();

  function newSim() {
    const r = rect();
    // `window.DAYLEAF_PAPER` (normally unset) overrides PAPER_DEFAULTS for live tuning in
    // the browser preview; see docs/TEAR.md.
    return createPaper({
      width: r.width,
      height: r.height,
      seed: seedFor(),
      locked: locked(),
      params: window.DAYLEAF_PAPER,
    });
  }

  function start() {
    if (!view.ensure()) return false;
    const s = sim;
    view.setSheet(sheet(), s.cols, s.rows);
    topCanvas.style.visibility = 'hidden';
    view.show();
    audio.begin();
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
    return true;
  }

  function haptics(ev) {
    const now = performance.now();
    if (ev.detached) haptic('snap');
    else if (ev.broke.length && now - lastHaptic > 45) {
      haptic('tick');
      lastHaptic = now;
    }
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const r = rect();
    const active = falling || sim;

    if (script && sim) script(dt);

    if (active) {
      const ev = active.step(dt);
      audio.update(ev, dt);
      haptics(ev);
      if (ev.detached && active === sim) {
        falling = sim;
        sim = null;
        script = null;
        onTorn({ all: tearAll });
        tearAll = false;
        topCanvas.style.visibility = 'visible';
      }
      view.draw(active, r);
    }

    // Decide whether to keep animating.
    if (falling) {
      const gone = falling.top() + r.top > window.innerHeight + 20;
      if (gone || falling.time - falling.detachedAt > FALL_TIMEOUT) {
        falling = null;
        finishMotion();
        return;
      }
    } else if (sim && !sim.grab.active && !script) {
      quiet = sim.lastSpeed < SETTLE_SPEED ? quiet + 1 : 0;
      const intact = sim.brokenFraction() === 0;
      const dev = sim.deviation();
      if (intact && (dev < SETTLE_DEVIATION || (quiet > 20 && dev < 4))) {
        sim = null;
        finishMotion();
        return;
      }
      if (quiet > 20) {
        // Partly torn and at rest: leave it hanging on the static overlay.
        finishMotion(true);
        return;
      }
    }
    raf = requestAnimationFrame(frame);
  }

  function finishMotion(keepOverlay = false) {
    audio.end();
    quiet = 0;
    if (keepOverlay) return;
    view.hide();
    topCanvas.style.visibility = 'visible';
    view.scheduleRelease();
  }

  // Keep a hanging, partly torn sheet aligned if the page scrolls or resizes.
  function redrawStatic() {
    if (sim && !raf && view.visible) view.draw(sim, rect());
  }
  window.addEventListener('scroll', redrawStatic, { passive: true });

  // WebKit stops animation frames entirely while the window is hidden or fully covered
  // (found in the Mac app). Without this, a tear in progress would freeze with the top
  // sheet hidden. If the window stays hidden, settle the outcome: a sheet that was at
  // least half torn comes off (gravity would have finished it), anything less heals.
  // Brief hides (a screenshot tool, a Space switch) must not cancel a tear in hand, so
  // wait a moment first; frames simply resume if the window comes back.
  let hiddenTimer = 0;
  document.addEventListener('visibilitychange', () => {
    clearTimeout(hiddenTimer);
    if (document.hidden) hiddenTimer = setTimeout(settleHidden, 600);
  });
  function settleHidden() {
    if (!document.hidden || !(sim || falling || script)) return;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    pointerId = null;
    script = null;
    falling = null;
    if (sim && sim.brokenFraction() >= sim.params.assistFraction) {
      sim = null;
      onTorn({ all: tearAll });
    } else sim = null;
    tearAll = false;
    finishMotion();
  }
  window.addEventListener('resize', () => {
    if (sim && !raf) {
      // A resize changes the sheet's pixel size; let a partial tear heal rather than distort.
      sim = null;
      finishMotion();
    }
  });

  // Record each step's average speed on the simulation for settle detection.
  function track(s) {
    const raw = s.step;
    s.step = dt => {
      const ev = raw(dt);
      s.lastSpeed = ev.speed;
      return ev;
    };
    return s;
  }

  // --- Pointer input -------------------------------------------------------------------

  host.addEventListener('pointerenter', () => {
    if (!reducedMotion()) view.ensure();
  });

  host.addEventListener('pointerdown', e => {
    if (e.button !== 0 || pointerId !== null || script) return;
    if (reducedMotion()) {
      if (locked()) onLockedTug();
      else onTorn({ all: false });
      return;
    }
    if (!sim || sim.locked !== locked()) sim = track(newSim());
    if (!start()) {
      sim = null;
      if (locked()) onLockedTug();
      else onTorn({ all: false });
      return;
    }
    const r = rect();
    sim.grabAt(e.clientX - r.left, e.clientY - r.top);
    if (sim.locked) onLockedTug();
    pointerId = e.pointerId;
    e.preventDefault();
    try {
      host.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic events (tests, automation) have no capturable pointer; moves still arrive.
    }
  });

  host.addEventListener('pointermove', e => {
    if (e.pointerId !== pointerId) return;
    const r = rect();
    const target = sim || falling;
    if (!target) return;
    if (target === sim) sim.drag(e.clientX - r.left, e.clientY - r.top);
    else if (falling.grab.active) falling.drag(e.clientX - r.left, e.clientY - r.top);
  });

  const up = e => {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    sim?.release();
    falling?.release();
    if (!raf && (sim || falling)) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };
  host.addEventListener('pointerup', up);
  host.addEventListener('pointercancel', up);
  host.addEventListener('lostpointercapture', up);

  // --- Scripted tear (button, Enter/Space, catch-up) -----------------------------------

  // A hand-like pull from the lower right: lift, then draw down and to the left.
  function scriptedPull(all) {
    if (pointerId !== null || script || falling) return;
    tearAll = all;
    if (reducedMotion()) {
      if (locked()) onLockedTug();
      else {
        onTorn({ all });
        tearAll = false;
      }
      return;
    }
    if (!sim || sim.locked !== locked()) sim = track(newSim());
    if (!start()) {
      sim = null;
      if (locked()) onLockedTug();
      else onTorn({ all });
      tearAll = false;
      return;
    }
    const w = sim.width;
    const h = sim.height;
    const gx = w * 0.93;
    const gy = h * 0.92;
    const isLocked = sim.locked;
    if (isLocked) onLockedTug();
    sim.grabAt(gx, gy);
    let t = 0;
    const duration = isLocked ? 0.45 : 0.9;
    script = dt => {
      t += dt;
      const f = Math.min(1, t / duration);
      const ease = f * f * (3 - 2 * f);
      // Lift first (upwards and towards the viewer), then pull down and left.
      const lift = Math.sin(Math.min(1, f * 1.6) * Math.PI) * h * 0.18;
      const dx = -w * 0.32 * ease;
      const dy = (isLocked ? h * 0.08 : h * 0.75) * ease - lift;
      if (sim) sim.drag(gx + dx, gy + dy);
      if (f >= 1) {
        script = null;
        sim?.release();
      }
    };
  }

  return {
    tear: (all = false) => scriptedPull(all),
    busy: () => !!(pointerId !== null || script || falling || (sim && raf)),
    // The sheet content changed (date, language, undo, size): drop any partial tear.
    reset() {
      if (pointerId !== null || script || falling) return false;
      if (sim) {
        sim = null;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        finishMotion();
      }
      return true;
    },
    dispose() {
      view.release();
    },
  };
}
