// Synthesised sound only: no audio files. A kick thump, a referee whistle and
// a goal cheer, all built from oscillators and filtered noise. The context is
// created lazily on the first sound (after a user gesture), and everything is
// a no-op when sound is muted or the browser has no audio.
export function createSound() {
  let ctx = null;
  let muted = false;

  function audio() {
    if (muted) return null;
    try {
      if (ctx === null) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') void ctx.resume();
      return ctx;
    } catch {
      return null;
    }
  }

  function tone(freq, dur, type, gain, when = 0) {
    const ac = audio();
    if (ac === null) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, gain, freq, when = 0) {
    const ac = audio();
    if (ac === null) return;
    const t0 = ac.currentTime + when;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(ac.destination);
    src.start(t0);
  }

  return {
    kick() {
      tone(140, 0.09, 'sine', 0.25);
      noise(0.06, 0.12, 900);
    },
    whistle(long = false) {
      tone(2350, long ? 0.5 : 0.18, 'square', 0.05);
      tone(2350, long ? 0.5 : 0.18, 'square', 0.05, long ? 0.6 : 0.22);
    },
    goal() {
      tone(523, 0.12, 'triangle', 0.2);
      tone(659, 0.12, 'triangle', 0.2, 0.1);
      tone(784, 0.22, 'triangle', 0.22, 0.2);
      noise(0.9, 0.1, 1400, 0.05);
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
  };
}
