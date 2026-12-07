// Pitch Legends — every sound is synthesised in the browser with WebAudio:
// a thumped kick, a referee's whistle, a rising crowd cheer and a goal horn.
// No audio files, no network, nothing to download. The context only starts
// after a real user gesture, so the game never plays sound uninvited.

export function createSoundBank() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, duration, type, gainValue, slideTo) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noise(duration, filterFreq, gainValue, sweepTo) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, now + duration);
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
    source.stop(now + duration);
  }

  return {
    /** Call from a click or keypress: unlocks sound for the session. */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** A boot striking the ball: low thump plus a touch of noise. */
    kick() {
      if (!ensure()) return;
      tone(150, 0.09, 'sine', 0.5, 55);
      noise(0.05, 900, 0.18);
    },
    /** A harder strike for a shot. */
    shoot() {
      if (!ensure()) return;
      tone(120, 0.12, 'sine', 0.6, 45);
      noise(0.08, 1400, 0.22);
    },
    /** A soft trap: the ball caught under a boot. */
    trap() {
      if (!ensure()) return;
      noise(0.04, 500, 0.1);
    },
    /** A tackle: a short scuff. */
    tackle() {
      if (!ensure()) return;
      noise(0.09, 700, 0.2);
    },
    /** The referee's whistle: one blast, or three at full time. */
    whistle() {
      if (!ensure()) return;
      tone(2350, 0.28, 'square', 0.11);
      tone(2480, 0.28, 'square', 0.07);
    },
    /** A keeper's save: glove thud and a gasp from the stands. */
    save() {
      if (!ensure()) return;
      tone(180, 0.1, 'sine', 0.45, 70);
      noise(0.35, 1100, 0.12, 500);
    },
    /** The crowd rising: filtered noise swelling, then settling. */
    cheer() {
      if (!ensure()) return;
      noise(1.6, 900, 0.4, 2400);
      noise(1.1, 1400, 0.2, 2600);
    },
    /** A goal horn: three rising sawtooth notes. */
    horn() {
      if (!ensure()) return;
      tone(220, 0.5, 'sawtooth', 0.16, 330);
      tone(277, 0.5, 'sawtooth', 0.14, 415);
      tone(330, 0.7, 'sawtooth', 0.16, 494);
    },
  };
}
