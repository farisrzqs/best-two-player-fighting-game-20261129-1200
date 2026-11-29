// Procedural sound with WebAudio: no audio files at all. A punch is a filtered noise
// burst over a falling sine thud, a block is a short tick, a whiffed strike whooshes,
// the knockout bell rings with stacked harmonics, and a simple bass line loops under
// the fight. The context only starts after the first key press or click, as browsers
// require; screenshot scenes stay silent.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let bassStep = 0;
  let nextBassAt = 0;
  const BASS_LINE = [55, 55, 65.4, 55, 49, 55, 73.4, 82.4];

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      nextBassAt = ctx.currentTime + 0.1;
      return true;
    } catch {
      return false;
    }
  }

  function noiseBurst(seconds, filterFreq, gainValue, sweepTo) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, ctx.currentTime + seconds);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    src.connect(filter).connect(gain).connect(master);
    src.start();
  }

  function tone(freqFrom, freqTo, seconds, type, gainValue, delay = 0) {
    const osc = ctx.createOscillator();
    osc.type = type;
    const start = ctx.currentTime + delay;
    osc.frequency.setValueAtTime(freqFrom, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), start + seconds);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  function play(kind) {
    if (muted || !ctx) return;
    if (kind === 'hit') {
      noiseBurst(0.09, 900, 0.5);
      tone(180, 55, 0.12, 'sine', 0.55);
    } else if (kind === 'heavy') {
      noiseBurst(0.16, 600, 0.7);
      tone(150, 40, 0.22, 'sine', 0.8);
    } else if (kind === 'block') {
      tone(1200, 700, 0.05, 'square', 0.16);
      noiseBurst(0.04, 2400, 0.12);
    } else if (kind === 'whoosh') {
      noiseBurst(0.12, 500, 0.14, 1600);
    } else if (kind === 'bell') {
      tone(880, 876, 0.9, 'sine', 0.4);
      tone(1320, 1316, 0.7, 'sine', 0.2);
      tone(1760, 1756, 0.5, 'sine', 0.12);
    } else if (kind === 'click') {
      tone(700, 500, 0.05, 'triangle', 0.2);
    } else if (kind === 'jump') {
      noiseBurst(0.08, 400, 0.06, 900);
    }
  }

  /** Call once per frame: keeps the bass loop rolling while a fight is on. */
  function updateMusic(fighting) {
    if (!ctx || muted || !fighting) return;
    while (nextBassAt < ctx.currentTime + 0.12) {
      const freq = BASS_LINE[bassStep % BASS_LINE.length];
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.16, nextBassAt);
      gain.gain.exponentialRampToValueAtTime(0.001, nextBassAt + 0.22);
      osc.connect(gain).connect(master);
      osc.start(nextBassAt);
      osc.stop(nextBassAt + 0.24);
      bassStep += 1;
      nextBassAt += 0.24;
    }
  }

  return {
    ensure,
    play,
    updateMusic,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() { return muted; },
  };
}
