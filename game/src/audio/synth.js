// Sound, synthesised on the spot with WebAudio: no files, no samples. Every voice is
// built from an oscillator or a noise burst through a filter, so an impact's weight
// and material pick its pitch and its body.

/** A silent stand-in used before the first gesture, and in screenshot modes. */
function mutedAudio() {
  const nothing = () => {};
  return { ready: false, resume: nothing, thud: nothing, snap: nothing, blast: nothing, click: nothing, place: nothing, launch: nothing, fanfare: nothing, failure: nothing, thrusterGain: nothing };
}

/** Build the sound bank. It stays muted until resume() runs on a real gesture. */
export function createAudio() {
  const Ctor = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Ctor) return mutedAudio();
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let lastThud = -1;

  const ensure = () => {
    if (ctx) return ctx;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    const frames = Math.floor(ctx.sampleRate * 0.5);
    noiseBuffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let seed = 12345;
    for (let i = 0; i < frames; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      data[i] = (seed / 0x3fffffff) - 1;
    }
    return ctx;
  };

  /** A filtered burst of noise: the body of every knock and snap. */
  const noise = (when, duration, type, frequency, gain, q = 1) => {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0, when);
    envelope.gain.linearRampToValueAtTime(gain, when + 0.004);
    envelope.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    source.connect(filter).connect(envelope).connect(master);
    source.start(when);
    source.stop(when + duration + 0.02);
  };

  /** A pitched tone with a decay, for thumps, chimes and the fail buzz. */
  const tone = (when, duration, from, to, gain, type = 'sine') => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), when + duration);
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0, when);
    envelope.gain.linearRampToValueAtTime(gain, when + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(envelope).connect(master);
    osc.start(when);
    osc.stop(when + duration + 0.02);
  };

  let thrusterNode = null;
  let thrusterGainNode = null;

  const api = {
    ready: false,
    /** Start the context on a real gesture, and spin up the rocket loop. */
    resume() {
      ensure();
      if (ctx.state === 'suspended') ctx.resume();
      api.ready = true;
      if (!thrusterNode) {
        thrusterNode = ctx.createBufferSource();
        thrusterNode.buffer = noiseBuffer;
        thrusterNode.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 760;
        thrusterGainNode = ctx.createGain();
        thrusterGainNode.gain.value = 0;
        thrusterNode.connect(filter).connect(thrusterGainNode).connect(master);
        thrusterNode.start();
      }
    },
    /** An impact: heavier knocks are lower and longer, stone duller than steel. */
    thud(weight, material) {
      if (!api.ready || weight < 0.05) return;
      const now = ctx.currentTime;
      if (now - lastThud < 0.022) return;
      lastThud = now;
      const heavy = Math.min(1, weight);
      const base = material === 'stone' ? 88 : material === 'pine' ? 180 : 130;
      tone(now, 0.1 + heavy * 0.22, base * (1.4 - heavy * 0.5), base * 0.5, 0.12 + heavy * 0.3);
      noise(now, 0.05 + heavy * 0.12, 'lowpass', 300 + heavy * 1400, 0.1 + heavy * 0.3);
      if (material === 'steel' && heavy > 0.3) noise(now + 0.01, 0.2, 'bandpass', 2600, 0.1 * heavy, 7);
    },
    /** A bolt letting go: a bright metallic crack. */
    snap() {
      if (!api.ready) return;
      const now = ctx.currentTime;
      noise(now, 0.16, 'bandpass', 3100, 0.26, 9);
      tone(now, 0.1, 900, 240, 0.12, 'triangle');
    },
    /** A charge going off. */
    blast() {
      if (!api.ready) return;
      const now = ctx.currentTime;
      noise(now, 0.7, 'lowpass', 900, 0.55);
      tone(now, 0.5, 120, 32, 0.4, 'sawtooth');
    },
    /** Toolbar and menu clicks. */
    click() {
      if (!api.ready) return;
      noise(ctx.currentTime, 0.04, 'highpass', 2400, 0.13);
    },
    /** A part bolted on. */
    place() {
      if (!api.ready) return;
      const now = ctx.currentTime;
      noise(now, 0.07, 'bandpass', 1500, 0.18, 4);
      tone(now, 0.08, 420, 300, 0.1, 'triangle');
    },
    /** The launch horn. */
    launch() {
      if (!api.ready) return;
      const now = ctx.currentTime;
      tone(now, 0.5, 180, 300, 0.18, 'square');
      tone(now + 0.08, 0.5, 240, 420, 0.14, 'square');
    },
    /** Contract complete. */
    fanfare() {
      if (!api.ready) return;
      const now = ctx.currentTime;
      [523, 659, 784, 1047].forEach((hz, i) => tone(now + i * 0.1, 0.42, hz, hz, 0.16, 'triangle'));
    },
    /** Contract failed. */
    failure() {
      if (!api.ready) return;
      const now = ctx.currentTime;
      tone(now, 0.5, 200, 90, 0.2, 'sawtooth');
      tone(now + 0.14, 0.5, 150, 70, 0.16, 'sawtooth');
    },
    /** Hold the rocket loop at a level, 0 to 1. */
    thrusterGain(level) {
      if (!api.ready || !thrusterGainNode) return;
      thrusterGainNode.gain.setTargetAtTime(level * 0.28, ctx.currentTime, 0.05);
    },
  };
  return api;
}
