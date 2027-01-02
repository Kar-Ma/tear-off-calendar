// Tear interaction controller: pointer and keyboard input -> paper simulation -> WebGL
// overlay, sound and haptics. Knows nothing about dates or persistence; main.js supplies
// callbacks.
//
// Lifecycle of one sheet:
//   idle (2D canvas)  --pointerdown-->  held (sim runs, overlay visible, 2D top hidden)
//   held --release, binding intact--> settling --> idle (overlay hidden, 2D shown)
//   held --release, binding partly broken--> settling --> hanging (static overlay)
//   any --last binding point breaks--> onTorn() fires immediately, the new top sheet is
//        drawn in 2D underneath, and the old sheet becomes the *falling* sheet: it stays
//        in your hand until you let go, then falls until it leaves the window.
// Two simulations can run at once: the falling sheet and the next sheet, which you may
// grab straight away. (Until 2 Nov the loop only stepped one of them, so grabbing the
// next sheet while the last was still falling froze it in your hand.)
// The animation loop only runs while something is moving.
import { createPaper } from './physics.js';

const SETTLE_SPEED = 4; // px/s
const SETTLE_DEVIATION = 0.8; // px
const FALL_TIMEOUT = 3.5; // s after detaching
const SCREEN_FALL_TIMEOUT = 8; // ... when the sheet has the whole screen to fall across
const PREWARM_MS = 20000; // a hovered but untouched renderer is freed after this
const LEAVE_MS = 5000; // ... or this long after the pointer leaves
// The paper is always simulated at this width (about the calendar's size when the tear
// was tuned) and drawn scaled to the sheet on screen, so a calendar resized larger or
// smaller tears, curls and falls exactly the same (owner asked for resizing, 24 Dec 2026).
// Everything that meets the screen converts with `scaleOf`: pointer positions on the way
// in; the view, the overlay and the fall's floor on the way out.
export const SIM_WIDTH = 600;
// Screen px per simulation px for a sheet drawn at `rect`.
export const scaleOf = (sim, rect) => rect.width / sim.width || 1;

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
  // Optional: something that can draw a moving sheet beyond the window (the Mac app's
  // screen-wide overlay, docs/TEAR.md). The simulation stays here; only the drawing
  // moves, from the moment a sheet is grabbed until it lies still again or has fallen out
  // of sight. prepare(canvas) gets a sheet's picture ready ahead of a grab;
  // begin(canvas) => an id, or 0 if it won't take the sheet; frame(id, sim, rect, front)
  // sends the sheet's shape and returns true once the overlay is showing it; floor() is
  // the y (in viewport px) below which a sheet is out of sight; end(id) lets it go.
  overlay = null,
}) {
  let sim = null; // the current top sheet (null when flat and idle)
  let hanging = false; // sim is part torn and at rest: drawn, not stepped
  let falling = null; // a torn-off sheet still on screen
  let held = null; // whichever of sim / falling the pointer holds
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
      width: SIM_WIDTH,
      height: (SIM_WIDTH * r.height) / r.width,
      seed: seedFor(),
      locked: locked(),
      params: window.DAYLEAF_PAPER,
    });
  }

  // Prepare the current sheet for interaction. False if there is no WebGL.
  function start() {
    if (!view.ensure()) return false;
    if (!sim || sim.locked !== locked()) {
      offOverlay(sim);
      sim = newSim();
    }
    if (window.DAYLEAF_DEBUG) window.DAYLEAF_DEBUG.sim = sim; // dev: inspect the live sheet
    hanging = false;
    quiet = 0;
    sim.canvas = sheet();
    view.setSheet(sim.canvas, sim.cols, sim.rows);
    toOverlay(sim);
    topCanvas.style.visibility = 'hidden';
    view.show();
    audio.begin();
    kick();
    return true;
  }

  function kick() {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  // A sheet in motion is drawn by the overlay, if there is one and it takes it. Until the
  // overlay says it shows the sheet (`onScreen`), the window keeps drawing it: no gap.
  function toOverlay(s) {
    if (!overlay || s.overlayId) return;
    s.overlayId = overlay.begin(s.canvas) || 0;
    s.onScreen = false;
  }
  function offOverlay(s) {
    if (!s?.overlayId) return;
    overlay.end(s.overlayId);
    s.overlayId = 0;
    s.onScreen = false;
  }

  // The falling sheet is finished with, wherever it was being drawn.
  function dropFalling() {
    offOverlay(falling);
    falling = null;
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
    // WebKit's frame timestamp is the frame's start, which can be earlier than the
    // performance.now() taken when the loop was kicked off; a zero or negative step
    // turned the simulation into NaN and no sheet could be torn after that (found with a
    // stress test of 25 tears in the Mac app). Clamp to a sane range.
    const dt = Math.min(0.05, Math.max(1 / 240, (now - last) / 1000));
    last = Math.max(last, now);
    const r = rect();
    const ev = { broke: [], damage: 0, detached: false, speed: 0 };
    const merge = e => {
      ev.broke.push(...e.broke);
      ev.damage += e.damage;
      ev.detached ||= e.detached;
      ev.speed = Math.max(ev.speed, e.speed);
      return e;
    };

    if (falling) merge(falling.step(dt));
    if (sim && !hanging) {
      if (script) script(dt);
      const e = merge(sim.step(dt));
      if (e.detached) {
        // Torn off. A sheet still falling from before is dropped (its slot is reused).
        dropFalling();
        view.detach();
        falling = sim;
        falling.releasedAt = null;
        sim = null;
        script = null;
        onTorn({ all: tearAll });
        tearAll = false;
        topCanvas.style.visibility = 'visible';
        overlay?.prepare(sheet()); // the next sheet's picture, while this one falls
      } else {
        quiet = e.speed < SETTLE_SPEED ? quiet + 1 : 0;
      }
    }
    // Belt and braces: a simulation that has gone non-finite is dropped rather than left
    // to block every later tear.
    if (sim && !sim.ok()) {
      if (held === sim) held = null;
      offOverlay(sim);
      sim = null;
      script = null;
      topCanvas.style.visibility = 'visible';
    }
    if (falling && !falling.ok()) {
      if (held === falling) held = null;
      dropFalling();
    }
    audio.update(ev, dt);
    haptics(ev);
    for (const s of [sim, falling])
      if (s?.overlayId) s.onScreen = overlay.frame(s.overlayId, s, r, s === falling) || s.onScreen;
    view.draw(sim, falling, r, !!sim?.onScreen, !!falling?.onScreen);

    // The falling sheet is done once it has left the window (or the screen, when the
    // overlay draws it), or a while after release.
    if (falling && falling !== held) {
      falling.releasedAt ??= falling.time;
      const floor = falling.onScreen
        ? overlay.floor()
        : (view.floor?.() ?? window.innerHeight + 20);
      const limit = falling.onScreen ? SCREEN_FALL_TIMEOUT : FALL_TIMEOUT;
      if (
        falling.top() * scaleOf(falling, r) + r.top > floor ||
        falling.time - falling.releasedAt > limit
      )
        dropFalling();
    }
    // The sheet on the pad settles flat, or stays hanging if part torn.
    if (sim && !hanging && sim !== held && !script) {
      const intact = sim.brokenFraction() === 0;
      const dev = sim.deviation();
      if (intact && (dev < SETTLE_DEVIATION || (quiet > 20 && dev < 4))) {
        offOverlay(sim);
        sim = null;
      } else if (quiet > 20) hanging = true;
    }

    if (falling || (sim && !hanging) || script) raf = requestAnimationFrame(frame);
    else stop();
  }

  // Nothing moves any more: hand back to the 2D canvas unless a part-torn sheet hangs.
  function stop() {
    audio.end();
    quiet = 0;
    if (sim) {
      view.draw(sim, null, rect()); // hanging: keep the static overlay
      offOverlay(sim); // ... in the window: nothing outside it stays up at rest
      return;
    }
    view.hide();
    topCanvas.style.visibility = 'visible';
    view.scheduleRelease();
  }

  // Drop everything in motion and show the 2D sheet.
  function clear() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    pointerId = null;
    held = null;
    script = null;
    dropFalling();
    offOverlay(sim);
    sim = null;
    hanging = false;
    tearAll = false;
    stop();
  }

  // Keep a hanging, partly torn sheet aligned if the page scrolls.
  window.addEventListener(
    'scroll',
    () => {
      if (sim && hanging && !raf && view.visible) view.draw(sim, null, rect());
    },
    { passive: true },
  );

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
    const commit = sim && !sim.locked && sim.brokenFraction() >= sim.params.assistFraction;
    const all = tearAll;
    clear();
    if (commit) onTorn({ all });
  }

  // A resize changes the sheet's size on screen; let a hanging partial tear heal rather
  // than be redrawn at the new size.
  window.addEventListener('resize', () => {
    if (sim && hanging && !raf) clear();
  });

  // --- Pointer input -------------------------------------------------------------------

  // Hovering prewarms the renderer so a grab starts without a hitch. ensure() cancels any
  // pending release, so if nothing is moving, schedule one again: hovering alone must never
  // keep WebGL alive (Codex review, 3 Nov 2026: it stayed up indefinitely). A tear started
  // from here calls ensure() again and cancels this release.
  const idle = () => !sim && !falling && !raf && !script && pointerId === null;
  host.addEventListener('pointerenter', () => {
    if (reducedMotion() || !view.ensure()) return;
    overlay?.prepare(sheet());
    if (idle()) view.scheduleRelease(PREWARM_MS);
  });
  host.addEventListener('pointerleave', () => {
    if (idle()) view.scheduleRelease(LEAVE_MS);
  });

  host.addEventListener('pointerdown', e => {
    if (e.button !== 0 || pointerId !== null || script) return;
    if (reducedMotion()) {
      if (locked()) onLockedTug();
      else onTorn({ all: false });
      return;
    }
    if (!start()) {
      sim = null;
      if (locked()) onLockedTug();
      else onTorn({ all: false });
      return;
    }
    const r = rect();
    const k = scaleOf(sim, r);
    sim.grabAt((e.clientX - r.left) / k, (e.clientY - r.top) / k);
    held = sim;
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
    if (e.pointerId !== pointerId || !held) return;
    const r = rect();
    const k = scaleOf(held, r);
    held.drag((e.clientX - r.left) / k, (e.clientY - r.top) / k);
  });

  const up = e => {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    held?.release();
    held = null;
    if (sim || falling) kick();
  };
  host.addEventListener('pointerup', up);
  host.addEventListener('pointercancel', up);
  host.addEventListener('lostpointercapture', up);

  // --- Scripted tear (button, Enter/Space, catch-up) -----------------------------------

  // A hand-like pull from the lower right: lift, then draw down and a little left, and
  // keep pulling (up to 2.5 s) until the sheet comes off.
  function scriptedPull(all) {
    if (pointerId !== null || script) return;
    tearAll = all;
    if (reducedMotion()) {
      if (locked()) onLockedTug();
      else {
        onTorn({ all });
        tearAll = false;
      }
      return;
    }
    if (!start()) {
      sim = null;
      if (locked()) onLockedTug();
      else onTorn({ all });
      tearAll = false;
      return;
    }
    const s = sim;
    const w = s.width;
    const h = s.height;
    const gx = w * 0.97;
    const gy = h * 0.97;
    if (s.locked) onLockedTug();
    s.grabAt(gx, gy);
    let t = 0;
    const duration = s.locked ? 0.45 : 0.9;
    script = dt => {
      t += dt;
      const f = Math.min(1, t / duration);
      const ease = f * f * (3 - 2 * f);
      // Lift first (upwards and towards the viewer), then pull down and left.
      const lift = Math.sin(Math.min(1, f * 1.6) * Math.PI) * h * 0.18;
      const more = Math.max(0, t - duration) * h * 0.5; // still attached: pull further
      const dx = -w * 0.18 * ease;
      const dy = (s.locked ? h * 0.08 : h * 0.6 * ease + more) - lift;
      s.drag(gx + dx, gy + dy);
      if ((f >= 1 && s.locked) || t > 2.5) {
        script = null;
        s.release();
      }
    };
  }

  return {
    tear: (all = false) => scriptedPull(all),
    busy: () => !!(pointerId !== null || script || falling || (sim && raf)),
    // The sheet content changed (date, language, undo, size): drop any partial tear and
    // any sheet still falling.
    reset() {
      if (pointerId !== null || script) return false;
      if (sim || falling) clear();
      return true;
    },
    dispose() {
      view.release();
    },
  };
}
