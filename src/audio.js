// Procedural paper-tear sound. No recordings: everything is shaped noise.
//
// Model (docs/TEAR.md has the research notes):
//   - Paper fracture is heard as a stream of tiny clicks, one per burst of fibre
//     breakage ("crackling noise"). Acoustic-emission studies of paper find the energies
//     of these events follow a power law (exponent ~1.8), so most clicks are faint and a
//     few are loud. We emit short band-passed noise grains whose amplitudes are drawn
//     from that distribution, at a rate proportional to the simulated binding damage.
//   - Each binding point that breaks gives a slightly larger grain; the final break gives
//     a "snap" with a small low thump of the sheet coming free.
//   - A continuous band-passed noise bed follows the tear speed, so a slow pull sounds
//     like a slow zip and a yank sounds like a rip.
//   - A low, quiet rustle follows how fast the sheet itself is moving (the fall).
//
// Resource rules: the AudioContext is created lazily on the first tear with sound on
// (it needs a user gesture anyway), loops exist only while a sheet is moving, and the
// context is suspended two seconds after the last sound so the audio hardware can sleep.

const ALPHA = 1.8; // power-law exponent of crackle energies
const MAX_GRAINS_PER_FRAME = 8;

export function createTearAudio() {
  let ctx = null;
  let master = null;
  let noise = null;
  let bed = null;
  let rustle = null;
  let idleTimer = null;
  let rate = 0; // smoothed damage rate

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.8;
      master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    clearTimeout(idleTimer);
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  function loop(type, freq, q) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master);
    src.start(0, Math.random() * 1.5);
    return { src, filter, gain };
  }

  function stopLoop(l) {
    if (!l) return;
    const t = ctx.currentTime;
    l.gain.gain.cancelScheduledValues(t);
    l.gain.gain.setTargetAtTime(0, t, 0.05);
    l.src.stop(t + 0.4);
  }

  function grain(amp, { low = 2200, high = 7000, dur = 0.004 + Math.random() * 0.01 } = {}) {
    const t = ctx.currentTime + Math.random() * 0.012;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = low + Math.random() * (high - low);
    f.Q.value = 0.7 + Math.random() * 2.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.0006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random() * 1.9, dur + 0.02);
  }

  // Power-law amplitude: inverse CDF of p(E) ~ E^-ALPHA, clamped.
  const crackleAmp = base => Math.min(0.6, base * Math.pow(1 - Math.random(), -1 / (ALPHA - 1)));

  return {
    enabled: false,

    begin() {
      if (!this.enabled || !ensure()) return;
      if (!bed) bed = loop('bandpass', 2400, 0.9);
      if (!rustle) rustle = loop('lowpass', 900, 0.5);
    },

    // Called once per animation frame with the physics step's events.
    update(ev, dt) {
      if (!this.enabled || !ctx || !bed) return;
      const t = ctx.currentTime;
      rate += (ev.damage / Math.max(dt, 1e-3) - rate) * 0.35;
      bed.gain.gain.setTargetAtTime(Math.min(0.32, rate * 0.016), t, 0.02);
      bed.filter.frequency.setTargetAtTime(1800 + Math.min(2600, rate * 90), t, 0.03);
      rustle.gain.gain.setTargetAtTime(Math.min(0.09, ev.speed / 9000), t, 0.05);
      // Crackle grains, Poisson-ish around the expected count for this frame.
      const expected = ev.damage * 2.2;
      let count = Math.floor(expected) + (Math.random() < expected % 1 ? 1 : 0);
      count = Math.min(count, MAX_GRAINS_PER_FRAME);
      for (let i = 0; i < count; i++) grain(crackleAmp(0.035));
      for (let i = 0; i < Math.min(ev.broke.length, 3); i++)
        grain(crackleAmp(0.08), { dur: 0.012 });
      if (ev.detached) this.snap();
    },

    snap() {
      if (!this.enabled || !ctx) return;
      for (let i = 0; i < 5; i++) grain(crackleAmp(0.12), { low: 1500, high: 6000, dur: 0.02 });
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const t = ctx.currentTime;
      o.frequency.setValueAtTime(140, t);
      o.frequency.exponentialRampToValueAtTime(60, t + 0.08);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + 0.12);
    },

    end() {
      if (!ctx) return;
      stopLoop(bed);
      stopLoop(rustle);
      bed = rustle = null;
      rate = 0;
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => ctx && ctx.state === 'running' && ctx.suspend(), 2000);
    },
  };
}
