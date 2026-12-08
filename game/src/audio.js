// A tiny WebAudio synth: every sound is an oscillator blip or a noise thock
// shaped by hand. The context starts on the first user gesture only, and M
// mutes. No audio files, nothing loaded.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freqA, freqB, seconds, type, gain) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqB), t + seconds);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  function thock(seconds, gain) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start(t);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    flipper() { thock(0.05, 0.25); },
    bumper() { tone(660, 220, 0.12, 'square', 0.16); },
    sling() { thock(0.09, 0.4); tone(180, 90, 0.08, 'triangle', 0.2); },
    target() { tone(880, 660, 0.09, 'triangle', 0.2); },
    lane() { tone(520, 780, 0.1, 'sine', 0.22); },
    spinner() { tone(1200, 900, 0.03, 'square', 0.07); },
    launch() { tone(200, 700, 0.18, 'sawtooth', 0.12); },
    ramp() {
      [523, 659, 784, 1046].forEach((f, i) => {
        setTimeout(() => tone(f, f, 0.14, 'sine', 0.2), i * 70);
      });
    },
    drain() { tone(500, 60, 0.5, 'sawtooth', 0.16); },
    frenzy() {
      [392, 523, 659, 784, 659, 784, 1046].forEach((f, i) => {
        setTimeout(() => tone(f, f * 1.01, 0.13, 'square', 0.14), i * 80);
      });
    },
    bonus() { tone(700, 990, 0.1, 'sine', 0.18); },
    gameOver() { tone(392, 130, 0.7, 'triangle', 0.2); },
  };
}
