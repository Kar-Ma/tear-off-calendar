// Paper sheet simulation for the tear.
//
// Pure JavaScript with no DOM or Three.js dependency, so it can be unit-tested in Node and
// profiled in isolation. docs/TEAR.md explains the model, the research it draws on and how
// to tune it. Short version:
//
//   - The sheet is a (cols+1) x (rows+1) particle grid integrated with position Verlet,
//     solved with XPBD distance constraints in many small substeps (one iteration per
//     substep, after Macklin et al., "Small Steps in Physics Simulation", 2019).
//   - Stretch constraints are effectively inextensible; shear and skip-one "bend"
//     constraints are compliant. A small out-of-plane smoothing term gives paper its
//     stiffness at small bending angles, where skip-one constraints are weak.
//   - The top row is the perforated binding. Each binding point carries a strength with
//     random jitter (fibre variability) and accumulates damage while its constraints are
//     strained beyond a threshold. A broken neighbour multiplies damage (stress
//     concentration at the crack tip), so the tear runs along the binding as a front,
//     from the side you pull hardest towards the other side.
//   - The grabbed particle is kinematic and follows the pointer exactly. Its target is
//     limited to how far the paper can physically reach from the intact binding, plus a
//     small overshoot. The overshoot is what strains the binding; when the sheet is
//     locked (today's sheet) the overshoot is tiny and the binding cannot break, so you
//     can lift and peek but not tear.
//   - After the last binding point breaks the sheet falls under gravity with quadratic
//     air drag along the surface normal, which produces the float and flutter of a
//     falling sheet.
//
// Units: CSS pixels. Origin at the sheet's top-left corner, x right, y down, z towards
// the viewer. The pad surface is z = 0.

export const PAPER_DEFAULTS = {
  cols: 24,
  rows: 17,
  substeps: 10,
  gravity: 2600, // px/s^2 (exaggerated slightly for snappy desktop scale)
  wallLean: 0.12, // fraction of gravity pressing the attached sheet against the pad
  shearCompliance: 2e-6,
  bendCompliance: 2e-5,
  stiffness: 0.18, // out-of-plane smoothing per substep (paper rigidity)
  damping: 1.6, // linear velocity damping, 1/s
  airDrag: 0.0011, // quadratic drag along the normal, 1/px
  contactFriction: 0.35,
  tearStrain: 0.03, // strain at which binding fibres start failing
  tearRate: 300, // damage per second per unit of excess strain
  crackBoost: 2.4, // multiplier next to an already broken binding point
  edgeBoost: 1.6, // free edges concentrate stress too
  strengthJitter: 0.45,
  overshoot: 0.14, // how far past full reach the grab may pull, as a fraction of reach
  lockedOvershoot: 0.012,
  lockedGive: 28, // px of rubber-band give when tugging today's sheet downwards
  liftPerPixel: 0.45, // how much the grabbed point lifts towards the viewer while dragging
  maxLift: 0.32, // as a fraction of sheet height
  assistFraction: 0.5, // after release, a sheet this torn finishes tearing under its weight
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
  for (let ix = 0; ix < nx; ix++) {
    w[idx(ix, 0)] = 0;
    pinStrength[ix] = locked ? Infinity : 1 + (rand() * 2 - 1) * P.strengthJitter;
  }

  // Constraints.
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
      if (ix < cols - 1) add(idx(ix, iy), idx(ix + 2, iy), P.bendCompliance);
      if (iy < rows - 1) add(idx(ix, iy), idx(ix, iy + 2), P.bendCompliance);
    }
  const C = {
    a: Int32Array.from(ca),
    b: Int32Array.from(cb),
    rest: Float64Array.from(crest),
    comp: Float64Array.from(ccomp),
    strain: new Float64Array(ca.length),
  };
  // Constraints touching each binding point, for strain measurement.
  const pinConstraints = Array.from({ length: nx }, () => []);
  for (let c = 0; c < C.a.length; c++) {
    if (C.comp[c] !== 0) continue; // only the stiff stretch constraints carry the load
    const a = C.a[c];
    const b = C.b[c];
    if (a < nx && b >= nx) pinConstraints[a].push(c);
    if (b < nx && a >= nx) pinConstraints[b].push(c);
  }

  const normals = new Float64Array(n * 3);
  const grab = { index: -1, from: [0, 0, 0], to: [0, 0, 0], active: false };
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
    grab,
  };

  sim.brokenFraction = () => {
    let b = 0;
    for (let ix = 0; ix < nx; ix++) b += pinBroken[ix];
    return b / nx;
  };

  // Index of the grid particle nearest to a point on the flat sheet.
  sim.nearest = (x, y) => {
    const ix = Math.round(Math.min(1, Math.max(0, x / width)) * cols);
    const iy = Math.round(Math.min(1, Math.max(0, y / height)) * rows);
    return idx(ix, Math.max(1, iy));
  };

  sim.grabAt = (x, y) => {
    const i = sim.nearest(x, y);
    grab.index = i;
    grab.active = true;
    grab.origin = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    grab.from = grab.origin.slice();
    grab.to = grab.origin.slice();
    grab.pointer = [x, y];
    return i;
  };

  // Limit the target to what the paper can reach from the intact binding. Pulling away
  // from the binding makes paper go taut, so lift (z) is given up first; only then is the
  // target pulled back along the line to the binding point under most strain.
  function reachLimit(t) {
    const i = grab.index;
    const allowance = sim.locked ? P.lockedOvershoot : sim.assisted ? 0 : P.overshoot;
    for (let pass = 0; pass < 3; pass++) {
      let worst = 0;
      let wp = -1;
      let wmax = 0;
      for (let ix = 0; ix < nx; ix++) {
        if (pinBroken[ix]) continue;
        const p = ix * 3;
        const restLen = Math.hypot(rest[i * 3] - rest[p], rest[i * 3 + 1] - rest[p + 1]);
        const max = restLen * (1 + allowance);
        const len = Math.hypot(t[0] - pos[p], t[1] - pos[p + 1], t[2] - pos[p + 2]);
        if (len - max > worst) {
          worst = len - max;
          wp = p;
          wmax = max;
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

  // Move the grabbed point towards a pointer position given in flat sheet coordinates.
  sim.drag = (x, y) => {
    if (!grab.active) return;
    const [ox, oy] = grab.pointer;
    let dx = x - ox;
    let dy = y - oy;
    if (sim.locked && dy > 0) {
      // Today's sheet resists a downward tug with a short rubber band instead of
      // buckling; lifting a corner upwards to peek stays free.
      const R = P.lockedGive;
      const m = Math.hypot(dx, dy);
      const k = (R * Math.tanh(m / R)) / m;
      dx *= k;
      dy *= k;
    }
    const moved = Math.hypot(dx, dy);
    const lift = Math.min(P.maxLift * height, moved * P.liftPerPixel);
    const t = [dx + grab.origin[0], dy + grab.origin[1], lift];
    grab.to = sim.detached ? t : reachLimit(t);
  };

  sim.release = () => {
    if (!grab.active) return;
    grab.active = false;
    if (!sim.detached && sim.brokenFraction() >= P.assistFraction) sim.assisted = true;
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

  // Advance by dt seconds. Returns events for sound, haptics and the controller.
  sim.step = dtIn => {
    const dt = Math.min(dtIn, 1 / 30);
    const S = P.substeps;
    const h = dt / S;
    const g = P.gravity;
    const ev = { broke: [], damage: 0, detached: false, speed: 0 };
    computeNormals();
    const from = grab.from;
    const to = grab.to;
    const lean = sim.detached ? 0 : P.wallLean;
    const stiff = sim.detached ? P.stiffness * 0.35 : P.stiffness;
    const tearStrain = sim.assisted ? P.tearStrain * 0.25 : P.tearStrain;

    for (let s = 1; s <= S; s++) {
      // Integrate.
      const damp = Math.max(0, 1 - P.damping * h);
      for (let i = 0; i < n; i++) {
        if (w[i] === 0) continue;
        const o = i * 3;
        let vx = (pos[o] - prev[o]) * damp;
        let vy = (pos[o + 1] - prev[o + 1]) * damp;
        let vz = (pos[o + 2] - prev[o + 2]) * damp;
        // Quadratic drag along the normal (velocities in px per substep -> px/s).
        const vn = (vx * normals[o] + vy * normals[o + 1] + vz * normals[o + 2]) / h;
        const drag = -P.airDrag * vn * Math.abs(vn) * h * h;
        prev[o] = pos[o];
        prev[o + 1] = pos[o + 1];
        prev[o + 2] = pos[o + 2];
        pos[o] += vx + drag * normals[o];
        pos[o + 1] += vy + g * h * h + drag * normals[o + 1];
        pos[o + 2] += vz - lean * g * h * h + drag * normals[o + 2];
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
      const h2 = h * h;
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
      }

      // Paper rigidity: pull each particle's z towards its neighbours' average.
      for (let iy = 1; iy < ny; iy++)
        for (let ix = 0; ix < nx; ix++) {
          const i = idx(ix, iy);
          if (w[i] === 0 || i === grabbed) continue;
          let sum = 0;
          let cnt = 0;
          if (ix > 0) (sum += pos[(i - 1) * 3 + 2]), cnt++;
          if (ix < cols) (sum += pos[(i + 1) * 3 + 2]), cnt++;
          sum += pos[(i - nx) * 3 + 2];
          cnt++;
          if (iy < rows) (sum += pos[(i + nx) * 3 + 2]), cnt++;
          pos[i * 3 + 2] += (sum / cnt - pos[i * 3 + 2]) * stiff;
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

      // Binding damage and fracture.
      if (!sim.detached) {
        for (let ix = 0; ix < nx; ix++) {
          if (pinBroken[ix]) continue;
          let strain = 0;
          for (const c of pinConstraints[ix]) strain = Math.max(strain, C.strain[c]);
          const excess = strain - tearStrain;
          if (excess <= 0) continue;
          let boost = 1;
          if (ix === 0 || ix === cols) boost *= P.edgeBoost;
          if ((ix > 0 && pinBroken[ix - 1]) || (ix < cols && pinBroken[ix + 1]))
            boost *= P.crackBoost;
          const d = excess * P.tearRate * boost * h;
          pinDamage[ix] += d;
          ev.damage += d;
          if (pinDamage[ix] >= pinStrength[ix]) {
            pinBroken[ix] = 1;
            w[idx(ix, 0)] = 1;
            ev.broke.push(ix);
          }
        }
        if (ev.broke.length && sim.brokenFraction() === 1) {
          sim.detached = true;
          sim.detachedAt = sim.time;
          ev.detached = true;
        }
      }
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

  // Largest distance of any particle from its flat rest position.
  sim.deviation = () => {
    let m = 0;
    for (let i = 0; i < n * 3; i += 3)
      m = Math.max(m, Math.hypot(pos[i] - rest[i], pos[i + 1] - rest[i + 1], pos[i + 2]));
    return m;
  };

  // Lowest on-screen extent of the sheet (largest y), used to know when it has fallen away.
  sim.top = () => {
    let m = Infinity;
    for (let i = 1; i < n * 3; i += 3) m = Math.min(m, pos[i]);
    return m;
  };

  return sim;
}
