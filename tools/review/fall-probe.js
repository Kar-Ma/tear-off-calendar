// Probe for the screen-wide overlay (FallOverlay in native/Dayleaf.swift; docs/TEAR.md):
// a sheet in motion is drawn across the whole screen instead of being cut off by the
// calendar's window. Run it with
//
//   tools/review/build-review.sh tools/review/fall-probe.js
//
// It switches on practice mode (so every sheet tears and no progress is saved). Then it
// does two things:
//
// - It tears a sheet every few seconds with synthetic PointerEvents, cycling through
//   `PULLS`. A real pointer on the sheet stops these for `HANDS_OFF` ms, so tearing by
//   hand is never interrupted.
// - It watches every sheet in motion and records the sharp folds ("crumples"): how sharp,
//   where on the sheet, and whether the sheet was attached, in hand or falling. The last
//   few are in each PROBE line of the log, so an odd-looking tear can be looked up.
(() => {
  const EVERY = 6000; // ms between scripted pulls
  const HANDS_OFF = 60000; // ms without scripted pulls after a real pointer touched the sheet
  const SHARP = 0.8; // a fold this sharp is recorded (0 is flat; 1 is about 60° in one cell)
  // Each pull starts at a bottom corner (`left`), draws the pointer `dx`, `dy` (fractions
  // of the sheet) in `steps` moves 12 ms apart, holds for `hold` ms, and lets go after a
  // last flick of `flick` (fractions of the sheet, in one move).
  const PULLS = [
    { name: 'plain pull down', left: false, dx: -0.18, dy: 0.6, steps: 40, hold: 0, flick: [0, 0] },
    { name: 'thrown right', left: true, dx: 0.3, dy: 0.5, steps: 22, hold: 0, flick: [0.12, 0] },
    { name: 'thrown left', left: false, dx: -0.35, dy: 0.5, steps: 22, hold: 0, flick: [-0.12, 0] },
    {
      name: 'held, then dropped',
      left: false,
      dx: -0.1,
      dy: 0.65,
      steps: 45,
      hold: 900,
      flick: [0, 0],
    },
    {
      name: 'thrown up and right',
      left: true,
      dx: 0.3,
      dy: 0.45,
      steps: 20,
      hold: 0,
      flick: [0.1, -0.15],
    },
  ];
  window.DAYLEAF_DEBUG ??= {};
  const host = document.querySelector('#canvasHost');
  const S = (window.__fall ??= {
    n: 0,
    last: 0,
    busy: false,
    hand: -Infinity,
    folds: [],
    tears: 0,
  });

  if (!S.watching) {
    S.watching = true;
    host.addEventListener('pointerdown', e => e.isTrusted && (S.hand = performance.now()), true);
    // The sharpest fold of the sheet now: the second difference of neighbouring grid
    // points, in cells, with where it is.
    const sharpest = sim => {
      const { nx, ny, pos: p } = sim;
      const sx = sim.width / sim.cols;
      const sy = sim.height / sim.rows;
      const second = (a, o, c, unit) =>
        Math.hypot(
          p[a] - 2 * p[o] + p[c],
          p[a + 1] - 2 * p[o + 1] + p[c + 1],
          p[a + 2] - 2 * p[o + 2] + p[c + 2],
        ) / unit;
      let best = { fold: 0 };
      for (let iy = 0; iy < ny; iy++)
        for (let ix = 0; ix < nx; ix++) {
          const o = (iy * nx + ix) * 3;
          let fold = 0;
          if (ix > 0 && ix < nx - 1) fold = second(o - 3, o, o + 3, sx);
          if (iy > 0 && iy < ny - 1) fold = Math.max(fold, second(o - nx * 3, o, o + nx * 3, sy));
          if (fold > best.fold) best = { fold, ix, iy, z: p[o + 2] };
        }
      return best;
    };
    let seen = null;
    let record = null;
    const watch = () => {
      requestAnimationFrame(watch);
      const sim = window.DAYLEAF_DEBUG.sim;
      if (!sim) return;
      if (sim !== seen) {
        seen = sim;
        record = null;
      }
      const now = sharpest(sim);
      if (now.fold < SHARP || (record && now.fold <= record.fold)) return;
      const g = sim.grab;
      if (!record) S.folds.push((record = {}));
      Object.assign(record, {
        tear: S.tears + 1,
        fold: +now.fold.toFixed(2),
        state: !sim.detached ? 'attached' : g.active ? 'in hand' : 'falling',
        cellsFromGrab:
          g.index < 0
            ? null
            : Math.round(
                Math.hypot(now.ix - (g.index % sim.nx), now.iy - Math.floor(g.index / sim.nx)),
              ),
        onWall: now.z < 1,
        handSpeed: Math.round(Math.hypot(g.vel[0], g.vel[1])),
        by: performance.now() - S.hand < 3000 ? 'hand' : 'script',
      });
      if (S.folds.length > 40) S.folds.shift();
    };
    requestAnimationFrame(watch);
    let day = window.dayleaf.snapshot().day;
    setInterval(() => {
      const d = window.dayleaf.snapshot().day;
      if (d !== day) S.tears++;
      day = d;
    }, 100);
  }

  const report = () => JSON.stringify({ tears: S.tears, folds: S.folds.slice(-6) });
  const now = performance.now();
  const ready = !S.busy && now > 3000 && now - S.last > EVERY && now - S.hand > HANDS_OFF;
  if (window.__fallPause || !ready) return report();

  if (window.dayleaf.snapshot().mode !== 'practice') document.querySelector('#practice').click();
  const pull = PULLS[S.n % PULLS.length];
  S.n++;
  S.last = now;
  S.busy = true;
  const r = document.querySelector('#paper').getBoundingClientRect();
  const wait = ms => new Promise(f => setTimeout(f, ms));
  const send = (type, x, y) =>
    host.dispatchEvent(
      new PointerEvent(type, {
        clientX: r.left + x * r.width,
        clientY: r.top + y * r.height,
        pointerId: 1,
        bubbles: true,
        button: 0,
        buttons: 1,
        pointerType: 'mouse',
        isPrimary: true,
      }),
    );
  (async () => {
    const x0 = pull.left ? 0.04 : 0.96;
    const y0 = 0.95;
    send('pointerenter', x0, y0);
    await wait(150); // as a hand would: hover, then grab
    send('pointerdown', x0, y0);
    let x = x0;
    let y = y0;
    for (let i = 1; i <= pull.steps; i++) {
      x = x0 + (pull.dx * i) / pull.steps;
      y = y0 + (pull.dy * i) / pull.steps;
      send('pointermove', x, y);
      await wait(12);
    }
    if (pull.hold) await wait(pull.hold);
    x += pull.flick[0];
    y += pull.flick[1];
    send('pointermove', x, y);
    await wait(12);
    send('pointerup', x, y);
    S.busy = false;
  })();
  return report();
})();
