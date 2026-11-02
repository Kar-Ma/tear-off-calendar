// Procedural paper-tear sound. No recordings: everything is shaped noise.
//
// What paper tearing sounds like: a dense, bright, rough hiss made of thousands of tiny
// fibre breaks per second, unpitched, with almost nothing below ~1 kHz. Its loudness and
// brightness follow how fast the tear runs: a slow pull is a sparse, crackly zip, a yank
// a brighter rip. (docs/TEAR.md has the research notes.)
//
// How it is made:
//   - Rip texture: one 2 s buffer synthesised once when sound is first used: white noise
//     multiplied by a dense train of tiny decaying impulses (~900 per second, log-normal
//     heights: "crackling noise"), high-passed at ~1.2 kHz and gently low-passed. While
//     the binding is breaking it plays in a loop through a high-pass filter; gain and
//     cutoff follow the simulated damage rate, and it stops ~150 ms after the tear stops.
//   - Perforation pops: each binding point that breaks adds one short broadband tick.
//   - Snap: the final break adds a short bright burst of the texture.
//
// History (owner's hand tests, 2 Nov): a continuous noise bed and a rustle started on grab
// and sounded like wind howling, so nothing plays unless paper is breaking. The next
// version, sparse power-law clicks through narrow (resonant) band-pass filters plus a low
// thump on the snap, "sounded like wood breaking"; resonance and low end are what made it
// woody, so this version is broadband and bright.
//
// Resource rules: the AudioContext is created lazily on the first tear with sound on
// (it needs a user gesture anyway), the loop exists only while paper is breaking, and the
// context is suspended two seconds after the last sound so the audio hardware can sleep.

const MAX_POPS_PER_FRAME = 4;

// A standard normal sample (Box-Muller).
const gauss = () =>
  Math.sqrt(-2 * Math.log(Math.random() + 1e-12)) * Math.cos(2 * Math.PI * Math.random());

// White noise x dense decaying micro-impulses, band-limited to the paper range.
function ripTexture(ctx) {
  const sr = ctx.sampleRate;
  const buf = ctx.createBuffer(1, sr * 2, sr);
  const d = buf.getChannelData(0);
  const hpA = 1 / (1 + (2 * Math.PI * 1200) / sr); // one-pole high-pass ~1.2 kHz
  const lpA = 1 - Math.exp((-2 * Math.PI * 9000) / sr); // one-pole low-pass ~9 kHz
  const decay = Math.exp(-1 / (0.006 * sr)); // impulses fade over ~6 ms
  let env = 0;
  let next = 0;
  let hpX = 0;
  let hpY = 0;
  let lp = 0;
  for (let i = 0; i < d.length; i++) {
    if (i >= next) {
      env = Math.max(env, 0.25 * Math.exp(0.7 * gauss())); // mostly small, a few prominent
      next = i + Math.floor(sr * (0.0002 + Math.random() * 0.002)); // ~900 per second
    }
    env *= decay;
    const x = (Math.random() * 2 - 1) * (0.12 + env);
    hpY = hpA * (hpY + x - hpX);
    hpX = x;
    lp += (hpY - lp) * lpA;
    d[i] = lp;
  }
  let peak = 0;
  for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  for (let i = 0; i < d.length; i++) d[i] /= peak || 1;
  return buf;
}

export function createTearAudio() {
  let ctx = null;
  let master = null;
  let texture = null;
  let idleTimer = null;
  let rip = null; // { src, filter, gain, quietSince }
  let rate = 0; // smoothed damage per second

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);
      texture = ripTexture(ctx);
    }
    clearTimeout(idleTimer);
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  function startRip() {
    const src = ctx.createBufferSource();
    src.buffer = texture;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1400;
    filter.Q.value = 0.5; // no resonance: resonance is what sounded woody
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master);
    src.start(0, Math.random() * 1.8);
    rip = { src, filter, gain, quietSince: null };
  }

  function stopRip() {
    if (!rip) return;
    const t = ctx.currentTime;
    rip.gain.gain.cancelScheduledValues(t);
    rip.gain.gain.setTargetAtTime(0, t, 0.02);
    rip.src.stop(t + 0.15);
    rip = null;
  }

  // A short burst of the texture: a perforation pop or (louder, longer) the final snap.
  function burst(amp, dur, cutoff) {
    const t = ctx.currentTime + Math.random() * 0.01;
    const src = ctx.createBufferSource();
    src.buffer = texture;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = cutoff;
    f.Q.value = 0.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.0008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random() * 1.9, dur + 0.02);
  }

  return {
    enabled: false,

    begin() {
      if (this.enabled) ensure();
    },

    // Called once per animation frame with the physics step's events.
    update(ev, dt = 1 / 60) {
      if (!this.enabled || !ctx || ctx.state === 'closed') return;
      const t = ctx.currentTime;
      rate += (ev.damage / Math.max(dt, 1e-3) - rate) * 0.5;
      if (ev.damage > 0 && !rip) startRip();
      if (rip) {
        // Loudness and brightness follow the tear speed (measured: a slow pull is ~30
        // damage/s, a medium one ~90, a yank ~500).
        const level = 0.5 * (1 - Math.exp(-rate / 120));
        rip.gain.gain.setTargetAtTime(level, t, 0.012);
        rip.filter.frequency.setTargetAtTime(1200 + Math.min(1800, rate * 4), t, 0.03);
        rip.src.playbackRate.setTargetAtTime(0.85 + Math.min(0.35, rate / 1200), t, 0.05);
        if (ev.damage > 0) rip.quietSince = null;
        else if (rip.quietSince === null) rip.quietSince = t;
        else if (t - rip.quietSince > 0.15) stopRip();
      }
      const pops = Math.min(ev.broke.length, MAX_POPS_PER_FRAME);
      for (let i = 0; i < pops; i++) burst(0.18 + Math.random() * 0.12, 0.006, 1800);
      if (ev.detached) this.snap();
    },

    snap() {
      if (!this.enabled || !ctx) return;
      burst(0.45, 0.035, 2200);
      burst(0.25, 0.02, 3500);
    },

    end() {
      if (!ctx) return;
      stopRip();
      rate = 0;
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => ctx && ctx.state === 'running' && ctx.suspend(), 2000);
    },
  };
}
