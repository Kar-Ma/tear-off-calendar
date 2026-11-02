// Paper sheet simulation for the tear.
//
// Pure JavaScript with no DOM or Three.js dependency, so it can be unit-tested in Node and
// profiled in isolation. docs/TEAR.md explains the model, the research it draws on and how
// to tune it. Short version:
//
//   - The sheet is a (cols+1) x (rows+1) particle grid integrated with position Verlet,
//     solved with XPBD constraints in many small substeps (one iteration per substep,
//     after Macklin et al., "Small Steps in Physics Simulation", 2019).
//   - Stretch constraints are inextensible and shear constraints nearly so. Bending uses
//     a discrete curvature constraint on every run of three particles along a row or
//     column (p[i-1] - 2 p[i] + p[i+1] = 0 at rest). Unlike the usual skip-one distance
//     "bend" springs, it resists bending from the very first degree, so the sheet makes
//     the large smooth curls of stiff paper instead of the small wrinkles of cloth.
//   - The top row is the perforated binding. While the sheet is held, the load on each
//     binding point is how far the hand has pulled beyond what the paper can reach from
//     that point (a pull "force" for a mouse, which has none). A point fails once its
//     load has exceeded its threshold for long enough. Thresholds carry random jitter
//     (fibre variability) and drop sharply next to an already broken point (stress
//     concentration at the crack tip): starting a tear takes a firm pull, running it
//     along the binding takes much less, and it only advances while you keep pulling.
//   - The grabbed particle is kinematic and follows the pointer exactly while the paper
//     can reach it. Beyond that it gives only a few pixels (a soft limit), so a pull
//     against the binding shows as the sheet holding back, not as stretching.
//   - When nobody holds it, a part-torn sheet hangs from its remaining binding; once it
//     was released at least half torn, its weight finishes the tear (solver strain).
//   - After the last binding point breaks the sheet falls under gravity with quadratic
//     air drag along the surface normal, which produces the float and flutter of a
//     falling sheet. A throw takes the hand's smoothed velocity, capped.
//
// Units: CSS pixels. Origin at the sheet's top-left corner, x right, y down, z towards
// the viewer. The pad surface is z = 0.

export const PAPER_DEFAULTS = {
  cols: 24,
  rows: 17,
  substeps: 16,
  gravity: 2400, // px/s^2
  wallLean: 0.12, // fraction of gravity pressing the attached sheet against the pad
  shearCompliance: 2e-6,
  bendCompliance: 1.2e-5, // curvature compliance: lower is stiffer paper
  damping: 1.6, // linear velocity damping, 1/s
  holdDamping: 8, // extra damping while the sheet is held (attached or torn off), 1/s
  airDrag: 0.0007, // quadratic drag along the normal while falling free, 1/px
  contactFriction: 0.35,
  // Tearing while held (loads are pixels of pull beyond the paper's reach).
  tearLoad: 45, // load at which an intact binding point starts to fail
  crackTip: 0.35, // threshold multiplier next to a broken point
  edgeTip: 0.8, // threshold multiplier at the two outer points
  pullGain: 3, // damage per threshold-unit of further pull while overloaded; fails at 1
  creepRate: 0.6, // damage per second per threshold-unit of excess load, held still
  strengthJitter: 0.3,
  give: 22, // px the grabbed point may be pulled past the paper's reach (soft limit)
  lockedGive: 28, // px of rubber-band give when tugging today's sheet downwards
  peekReach: 0.55, // how far today's sheet lifts to peek, fraction of its height
  // Tearing under the sheet's own weight, after release.
  tearStrain: 0.03, // solver strain at which binding fibres fail
  strainRate: 300, // damage per second per unit of excess strain
  assistFraction: 0.5, // after release, a sheet this torn finishes tearing under its weight
  liftPerPixel: 0.4, // how much the grabbed point lifts towards the viewer while dragging
  maxLift: 0.25, // as a fraction of sheet height
  buckle: 0.5, // nudge (per px of compression) that starts compressed paper buckling
  edgeSnap: 2, // cells: a grab this close to a side or the bottom takes the edge itself
  holdLift: 0.12, // how far a torn-off sheet is held off the pad, fraction of sheet height
  maxThrow: 1600, // px/s cap on the velocity a torn-off sheet is thrown with
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createPaper({ width, height, seed = 1, locked = false, params = {} }) {
  const P = { ...PAPER_DEFAULTS, ...params };
  const { cols, rows } = P;
  const nx = cols + 1;
  const ny = rows + 1;
  const n = nx * ny;
  const pos = new Float64Array(n * 3);
  const prev = new Float64Array(n * 3);
  const rest = new Float64Array(n * 3);
  const w = new Float64Array(n).fill(1);
  const idx = (ix, iy) => iy * nx + ix;

  for (let iy = 0; iy < ny; iy++)
    for (let ix = 0; ix < nx; ix++) {
      const i = idx(ix, iy) * 3;
      rest[i] = (ix / cols) * width;
      rest[i + 1] = (iy / rows) * height;
      rest[i + 2] = 0;
    }
  pos.set(rest);
  prev.set(rest);

  // Binding (top row): infinite mass until broken.
  const rand = mulberry32(seed);
  const pinStrength = new Float64Array(nx);
  const pinDamage = new Float64Array(nx);
  const pinBroken = new Uint8Array(nx);
  const pinLoad = new Float64Array(nx); // px of pull beyond reach, while held
  const pinLoadSeen = new Float64Array(nx); // load at the previous step
  for (let ix = 0; ix < nx; ix++) {
    w[idx(ix, 0)] = 0;
    pinStrength[ix] = locked ? Infinity : 1 + (rand() * 2 - 1) * P.strengthJitter;
  }

  // Distance constraints: stretch (inextensible) and shear.
  const ca = [];
  const cb = [];
  const crest = [];
  const ccomp = [];
  const add = (a, b, comp) => {
    ca.push(a);
    cb.push(b);
    crest.push(Math.hypot(rest[b * 3] - rest[a * 3], rest[b * 3 + 1] - rest[a * 3 + 1], 0));
    ccomp.push(comp);
  };
  for (let iy = 0; iy < ny; iy++)
    for (let ix = 0; ix < nx; ix++) {
      if (ix < cols) add(idx(ix, iy), idx(ix + 1, iy), 0);
      if (iy < rows) add(idx(ix, iy), idx(ix, iy + 1), 0);
      if (ix < cols && iy < rows) {
        add(idx(ix, iy), idx(ix + 1, iy + 1), P.shearCompliance);
        add(idx(ix + 1, iy), idx(ix, iy + 1), P.shearCompliance);
      }
    }
  const C = {
    a: Int32Array.from(ca),
    b: Int32Array.from(cb),
    rest: Float64Array.from(crest),
    comp: Float64Array.from(ccomp),
    strain: new Float64Array(ca.length),
  };

  // Curvature constraints: (a, b, c) consecutive along a row or a column. They also act
  // across the binding row: an earlier version skipped them there (a "hinge"), and the
  // first row of cells could then flip over the binding, mirrored, which every distance
  // constraint accepts; the sheet looked twisted and enlarged.
  const ta = [];
  const tb = [];
  const tc = [];
  for (let iy = 0; iy < ny; iy++)
    for (let ix = 1; ix < cols; ix++) {
      ta.push(idx(ix - 1, iy));
      tb.push(idx(ix, iy));
      tc.push(idx(ix + 1, iy));
    }
  for (let ix = 0; ix < nx; ix++)
    for (let iy = 1; iy < rows; iy++) {
      ta.push(idx(ix, iy - 1));
      tb.push(idx(ix, iy));
      tc.push(idx(ix, iy + 1));
    }
  const T = { a: Int32Array.from(ta), b: Int32Array.from(tb), c: Int32Array.from(tc) };

  // Stretch constraints from each binding point into the sheet, for strain measurement.
  const pinConstraints = Array.from({ length: nx }, () => []);
  for (let c = 0; c < C.a.length; c++) {
    if (C.comp[c] !== 0) continue; // only the stretch constraints carry the load
    const a = C.a[c];
    const b = C.b[c];
    if (a < nx && b >= nx) pinConstraints[a].push(c);
    if (b < nx && a >= nx) pinConstraints[b].push(c);
  }

  const normals = new Float64Array(n * 3);
  const grab = {
    index: -1,
    from: [0, 0, 0],
    to: [0, 0, 0],
    hand: [0, 0, 0], // where the pointer is, before any reach limit
    vel: [0, 0, 0], // smoothed velocity of the hand, px/s
    active: false,
  };
  let lastH = 1 / 600;
  const sim = {
    params: P,
    width,
    height,
    cols,
    rows,
    nx,
    ny,
    count: n,
    pos,
    rest,
    locked,
    detached: false,
    assisted: false,
    time: 0,
    detachedAt: 0,
    pinBroken,
    pinLoad,
    grab,
  };

  sim.brokenFraction = () => {
    let b = 0;
    for (let ix = 0; ix < nx; ix++) b += pinBroken[ix];
    return b / nx;
  };

  // Index of the grid particle nearest to a point on the flat sheet.
  // Within `edgeSnap` cells of a side or the bottom it snaps onto that edge: fingers
  // pinch the edge, and a grab one cell inside left a loose flap that folded up.
  sim.nearest = (x, y) => {
    const fx = Math.min(1, Math.max(0, x / width)) * cols;
    const fy = Math.min(1, Math.max(0, y / height)) * rows;
    let ix = Math.round(fx);
    let iy = Math.round(fy);
    if (fx < P.edgeSnap) ix = 0;
    else if (fx > cols - P.edgeSnap) ix = cols;
    if (fy > rows - P.edgeSnap) iy = rows;
    return idx(ix, Math.max(1, iy));
  };

  sim.grabAt = (x, y) => {
    const i = sim.nearest(x, y);
    grab.index = i;
    grab.active = true;
    grab.origin = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    grab.from = grab.origin.slice();
    grab.to = grab.origin.slice();
    grab.hand = grab.origin.slice();
    grab.vel = [0, 0, 0];
    grab.pointer = [x, y];
    return i;
  };

  // Measure how hard the hand pulls on each intact binding point (its distance beyond
  // the paper's reach from that point) and limit the target to what the paper can reach
  // plus a soft `give`. Pulling away from the binding makes paper go taut, so lift (z)
  // is given up first; only then is the target pulled back along the line to the binding
  // point under most strain.
  function reachLimit(t) {
    const i = grab.index;
    const give = sim.locked ? 3 : P.give;
    const allowed = new Float64Array(nx);
    for (let ix = 0; ix < nx; ix++) {
      if (pinBroken[ix]) {
        pinLoad[ix] = 0;
        continue;
      }
      const p = ix * 3;
      const restLen = Math.hypot(rest[i * 3] - rest[p], rest[i * 3 + 1] - rest[p + 1]);
      const len = Math.hypot(t[0] - pos[p], t[1] - pos[p + 1], t[2] - pos[p + 2]);
      const load = Math.max(0, len - restLen);
      pinLoad[ix] = load;
      allowed[ix] = restLen + give * Math.tanh(load / give);
    }
    for (let pass = 0; pass < 3; pass++) {
      let worst = 0;
      let wp = -1;
      let wmax = 0;
      for (let ix = 0; ix < nx; ix++) {
        if (pinBroken[ix]) continue;
        const p = ix * 3;
        const len = Math.hypot(t[0] - pos[p], t[1] - pos[p + 1], t[2] - pos[p + 2]);
        if (len - allowed[ix] > worst) {
          worst = len - allowed[ix];
          wp = p;
          wmax = allowed[ix];
        }
      }
      if (wp < 0) break;
      const dx = t[0] - pos[wp];
      const dy = t[1] - pos[wp + 1];
      const planar = dx * dx + dy * dy;
      if (planar < wmax * wmax) {
        t[2] = pos[wp + 2] + Math.sqrt(wmax * wmax - planar); // keep in-plane, lower the lift
      } else {
        const k = wmax / Math.sqrt(planar);
        t[0] = pos[wp] + dx * k;
        t[1] = pos[wp + 1] + dy * k;
        t[2] = pos[wp + 2];
      }
    }
    return t;
  }

  // Move the hand to a pointer position given in flat sheet coordinates.
  sim.drag = (x, y) => {
    if (!grab.active) return;
    const [ox, oy] = grab.pointer;
    let dx = x - ox;
    let dy = y - oy;
    if (sim.locked) {
      // Today's sheet resists a downward tug with a short rubber band instead of
      // buckling, and can be lifted only part of the way to peek: folding it right over
      // looked as if it had come off (owner, 2 Nov). Sideways and upward moves ease out
      // towards `peekReach` of the sheet's height.
      const soft = (v, R) => R * Math.tanh(v / R);
      const reach = P.peekReach * height;
      dx = soft(dx, reach);
      dy = dy > 0 ? soft(dy, P.lockedGive) : soft(dy, reach);
    }
    const moved = Math.hypot(dx, dy);
    const lift = sim.detached
      ? P.holdLift * height // a torn-off sheet is held up off the pad, towards you
      : Math.min(P.maxLift * height, moved * P.liftPerPixel);
    grab.hand = [dx + grab.origin[0], dy + grab.origin[1], lift];
    // A torn-off sheet follows the hand through a short low-pass in step(), so uneven
    // pointer event timing does not shake it.
    if (!sim.detached) grab.to = reachLimit(grab.hand.slice());
  };

  // Let go. A torn-off sheet leaves with the hand's smoothed velocity (capped), and the
  // sheet's internal wobble is mostly discarded, so a throw goes where the hand went.
  sim.release = () => {
    if (!grab.active) return;
    grab.active = false;
    if (sim.detached) {
      let [vx, vy, vz] = grab.vel;
      const m = Math.hypot(vx, vy);
      if (m > P.maxThrow) {
        vx *= P.maxThrow / m;
        vy *= P.maxThrow / m;
      }
      vz = Math.max(-300, Math.min(300, vz));
      let mx = 0;
      let my = 0;
      let mz = 0;
      for (let o = 0; o < n * 3; o += 3) {
        mx += pos[o] - prev[o];
        my += pos[o + 1] - prev[o + 1];
        mz += pos[o + 2] - prev[o + 2];
      }
      mx /= n;
      my /= n;
      mz /= n;
      const h = lastH;
      for (let o = 0; o < n * 3; o += 3) {
        prev[o] = pos[o] - (vx * h + 0.3 * (pos[o] - prev[o] - mx));
        prev[o + 1] = pos[o + 1] - (vy * h + 0.3 * (pos[o + 1] - prev[o + 1] - my));
        prev[o + 2] = pos[o + 2] - (vz * h + 0.3 * (pos[o + 2] - prev[o + 2] - mz));
      }
    } else if (sim.brokenFraction() >= P.assistFraction) sim.assisted = true;
  };

  function computeNormals() {
    for (let iy = 0; iy < ny; iy++)
      for (let ix = 0; ix < nx; ix++) {
        const l = idx(Math.max(0, ix - 1), iy) * 3;
        const r = idx(Math.min(cols, ix + 1), iy) * 3;
        const u = idx(ix, Math.max(0, iy - 1)) * 3;
        const d = idx(ix, Math.min(rows, iy + 1)) * 3;
        const ax = pos[r] - pos[l];
        const ay = pos[r + 1] - pos[l + 1];
        const az = pos[r + 2] - pos[l + 2];
        const bx = pos[d] - pos[u];
        const by = pos[d + 1] - pos[u + 1];
        const bz = pos[d + 2] - pos[u + 2];
        // With x right, y down and z towards the viewer, (+x) x (+y) = +z: the front.
        const nx_ = ay * bz - az * by;
        const ny_ = az * bx - ax * bz;
        const nz_ = ax * by - ay * bx;
        const len = Math.hypot(nx_, ny_, nz_) || 1;
        const o = idx(ix, iy) * 3;
        normals[o] = nx_ / len;
        normals[o + 1] = ny_ / len;
        normals[o + 2] = nz_ / len;
      }
  }

  function breakPin(ix, ev) {
    pinBroken[ix] = 1;
    pinLoad[ix] = 0;
    w[idx(ix, 0)] = 1;
    ev.broke.push(ix);
  }

  const tipOf = ix => (ix > 0 && pinBroken[ix - 1]) || (ix < cols && pinBroken[ix + 1]);

  // Advance by dt seconds. Returns events for sound, haptics and the controller.
  sim.step = dtIn => {
    // Never step by zero, a negative or a non-finite time (that produced NaN everywhere).
    const dt = Number.isFinite(dtIn) && dtIn > 0 ? Math.min(dtIn, 1 / 30) : 1 / 240;
    const S = P.substeps;
    const h = dt / S;
    lastH = h;
    const g = P.gravity;
    const ev = { broke: [], damage: 0, detached: false, speed: 0 };
    computeNormals();

    if (grab.active) {
      if (sim.detached) {
        // Hanging from the hand: follow it through a 25 ms low-pass.
        const k = 1 - Math.exp(-dt / 0.025);
        for (let j = 0; j < 3; j++) grab.to[j] = grab.from[j] + (grab.hand[j] - grab.from[j]) * k;
      }
      for (let j = 0; j < 3; j++)
        grab.vel[j] = grab.vel[j] * 0.6 + ((grab.to[j] - grab.from[j]) / dt) * 0.4;
    }
    const from = grab.from;
    const to = grab.to;

    // Held: each intact binding point under more load than it can bear accumulates
    // damage, mostly in proportion to how much further the hand pulls (so the tear
    // advances as you pull and nearly stalls when you stop) plus a slow creep. It fails
    // at 1. Thresholds drop next to a break (the crack tip).
    if (grab.active && !sim.detached) {
      for (let ix = 0; ix < nx; ix++) {
        if (pinBroken[ix]) continue;
        const rise = Math.max(0, pinLoad[ix] - pinLoadSeen[ix]);
        pinLoadSeen[ix] = pinLoad[ix];
        let thr = P.tearLoad * pinStrength[ix];
        if (ix === 0 || ix === cols) thr *= P.edgeTip;
        if (tipOf(ix)) thr *= P.crackTip;
        const excess = pinLoad[ix] - thr;
        if (excess <= 0) continue;
        const d = (P.pullGain * Math.min(rise, excess) + P.creepRate * excess * dt) / P.tearLoad;
        pinDamage[ix] += d;
        ev.damage += d;
      }
      for (let ix = 0; ix < nx; ix++) if (!pinBroken[ix] && pinDamage[ix] >= 1) breakPin(ix, ev);
    }

    const lean = sim.detached ? 0 : P.wallLean;
    const holding = grab.active; // held paper settles quickly: no swinging or fluttering
    const damp = Math.max(0, 1 - (P.damping + (holding ? P.holdDamping : 0)) * h);
    const tearStrain = sim.assisted ? P.tearStrain * 0.25 : P.tearStrain;
    // Air drag only for a sheet falling free. While held it made the paper flutter as if
    // in a strong wind (owner, 2 Nov).
    const airDrag = sim.detached && !grab.active ? P.airDrag : 0;
    const h2 = h * h;
    const bendAlpha = P.bendCompliance / h2;

    for (let s = 1; s <= S; s++) {
      // Integrate.
      for (let i = 0; i < n; i++) {
        if (w[i] === 0) continue;
        const o = i * 3;
        const vx = (pos[o] - prev[o]) * damp;
        const vy = (pos[o + 1] - prev[o + 1]) * damp;
        const vz = (pos[o + 2] - prev[o + 2]) * damp;
        // Quadratic drag along the normal (velocities in px per substep -> px/s).
        const vn = (vx * normals[o] + vy * normals[o + 1] + vz * normals[o + 2]) / h;
        const drag = -airDrag * vn * Math.abs(vn) * h2;
        prev[o] = pos[o];
        prev[o + 1] = pos[o + 1];
        prev[o + 2] = pos[o + 2];
        pos[o] += vx + drag * normals[o];
        pos[o + 1] += vy + g * h2 + drag * normals[o + 1];
        pos[o + 2] += vz - lean * g * h2 + drag * normals[o + 2];
      }

      // Kinematic grab, interpolated across substeps so fast pointer moves stay smooth.
      if (grab.active) {
        const o = grab.index * 3;
        const f = s / S;
        prev[o] = pos[o];
        prev[o + 1] = pos[o + 1];
        prev[o + 2] = pos[o + 2];
        pos[o] = from[0] + (to[0] - from[0]) * f;
        pos[o + 1] = from[1] + (to[1] - from[1]) * f;
        pos[o + 2] = from[2] + (to[2] - from[2]) * f;
      }
      const grabbed = grab.active ? grab.index : -1;

      // XPBD distance constraints, one iteration per substep.
      for (let c = 0; c < C.a.length; c++) {
        const a = C.a[c];
        const b = C.b[c];
        const wa = a === grabbed ? 0 : w[a];
        const wb = b === grabbed ? 0 : w[b];
        const ws = wa + wb;
        const oa = a * 3;
        const ob = b * 3;
        const dx = pos[ob] - pos[oa];
        const dy = pos[ob + 1] - pos[oa + 1];
        const dz = pos[ob + 2] - pos[oa + 2];
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const err = len - C.rest[c];
        C.strain[c] = err / C.rest[c];
        if (ws === 0 || len < 1e-9) continue;
        const k = -err / (ws + C.comp[c] / h2) / len;
        pos[oa] -= dx * k * wa;
        pos[oa + 1] -= dy * k * wa;
        pos[oa + 2] -= dz * k * wa;
        pos[ob] += dx * k * wb;
        pos[ob + 1] += dy * k * wb;
        pos[ob + 2] += dz * k * wb;
        // Compressed paper buckles out of its plane, and with the pad behind it, only
        // towards the viewer. Lying exactly flat on z = 0 it is perfectly symmetric, so
        // nothing would ever start the buckle and it would squash in-plane instead. A
        // compressed pair still lying on the pad gets a tiny nudge (at most 1.5 px)
        // towards the viewer; the constraints then buckle it physically. Only while held
        // and attached: a released sheet must settle back flat.
        if (err < 0 && grab.active && !sim.detached) {
          const pop = -err * P.buckle;
          if (pos[oa + 2] < 1.5) pos[oa + 2] += Math.min(pop, 1.5 - pos[oa + 2]) * wa;
          if (pos[ob + 2] < 1.5) pos[ob + 2] += Math.min(pop, 1.5 - pos[ob + 2]) * wb;
        }
      }

      // XPBD curvature constraints: C = p_a - 2 p_b + p_c, per axis, gradient (1, -2, 1).
      for (let t = 0; t < T.a.length; t++) {
        const a = T.a[t];
        const b = T.b[t];
        const c = T.c[t];
        const wa = a === grabbed ? 0 : w[a];
        const wb = b === grabbed ? 0 : w[b];
        const wc = c === grabbed ? 0 : w[c];
        const ws = wa + 4 * wb + wc;
        if (ws === 0) continue;
        const inv = 1 / (ws + bendAlpha);
        const oa = a * 3;
        const ob = b * 3;
        const oc = c * 3;
        for (let j = 0; j < 3; j++) {
          const l = -(pos[oa + j] - 2 * pos[ob + j] + pos[oc + j]) * inv;
          pos[oa + j] += wa * l;
          pos[ob + j] -= 2 * wb * l;
          pos[oc + j] += wc * l;
        }
      }

      // The pad: paper cannot pass behind the stack.
      for (let i = 0; i < n; i++) {
        const o = i * 3;
        if (pos[o + 2] < 0) {
          pos[o + 2] = 0;
          prev[o] += (pos[o] - prev[o]) * P.contactFriction;
          prev[o + 1] += (pos[o + 1] - prev[o + 1]) * P.contactFriction;
          if (prev[o + 2] < 0) prev[o + 2] = 0;
        }
      }

      // Not held: binding points fail under the sheet's own weight only when strained
      // past `tearStrain` (a quarter of it once released at least half torn).
      if (!sim.detached && !grab.active) {
        for (let ix = 0; ix < nx; ix++) {
          if (pinBroken[ix]) continue;
          let strain = 0;
          for (const c of pinConstraints[ix]) strain = Math.max(strain, C.strain[c]);
          const excess = strain - tearStrain;
          if (excess <= 0) continue;
          let boost = 1;
          if (ix === 0 || ix === cols) boost /= P.edgeTip;
          if (tipOf(ix)) boost /= P.crackTip;
          const d = (excess * P.strainRate * boost * h) / pinStrength[ix];
          pinDamage[ix] += d;
          ev.damage += d;
          if (pinDamage[ix] >= 1) breakPin(ix, ev);
        }
      }
    }

    if (!sim.detached && ev.broke.length && sim.brokenFraction() === 1) {
      sim.detached = true;
      sim.detachedAt = sim.time;
      ev.detached = true;
      grab.hand = grab.to.slice();
    }

    // Average speed in px/s (for rustle sound and settle detection).
    let sp = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      sp += Math.hypot(pos[o] - prev[o], pos[o + 1] - prev[o + 1], pos[o + 2] - prev[o + 2]);
    }
    ev.speed = sp / n / h;
    grab.from = grab.to.slice();
    sim.time += dt;
    return ev;
  };

  // False if any coordinate has gone non-finite (the controller then drops the sheet).
  sim.ok = () => {
    for (let i = 0; i < n * 3; i++) if (!Number.isFinite(pos[i])) return false;
    return true;
  };

  // Largest distance of any particle from its flat rest position.
  sim.deviation = () => {
    let m = 0;
    for (let i = 0; i < n * 3; i += 3)
      m = Math.max(m, Math.hypot(pos[i] - rest[i], pos[i + 1] - rest[i + 1], pos[i + 2]));
    return m;
  };

  // Highest on-screen point of the sheet (smallest y), used to know when it has fallen away.
  sim.top = () => {
    let m = Infinity;
    for (let i = 1; i < n * 3; i += 3) m = Math.min(m, pos[i]);
    return m;
  };

  return sim;
}
