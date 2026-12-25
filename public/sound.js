// The theatre's sounds, made on the device so there is nothing to download. Only the host's device
// plays them unless somebody switches theirs on: five phones laughing out of time is a racket.
const Sound = (() => {
  const KEY = 'fvf-sound';
  let ctx = null;
  let chosen = null;
  try { chosen = JSON.parse(localStorage.getItem(KEY)); } catch { /* no storage: ask again next time */ }
  const on = (host) => (chosen === null ? !!host : chosen);
  function toggle(host) {
    chosen = !on(host);
    try { localStorage.setItem(KEY, JSON.stringify(chosen)); } catch { /* it lasts until the page closes */ }
    if (chosen) unlock();
    else if (ctx) { ctx.close(); ctx = null; }
    return chosen;
  }
  // A phone only lets a page make a noise after it has been tapped.
  function unlock() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!ctx) ctx = new Audio();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  let hiss = null;
  function noise(c) {
    if (hiss && hiss.sampleRate === c.sampleRate) return hiss;
    hiss = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return hiss;
  }
  // One shaped burst: from silence to loud and away again.
  function burst(c, out, source, at, length, loud, attack = 0.01) {
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(loud, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    source.connect(g).connect(out);
    source.start(at, source.buffer ? Math.random() : undefined);
    source.stop(at + length + 0.02);
    return g;
  }
  const hissing = (c, type, hz, q = 1) => {
    const n = c.createBufferSource();
    n.buffer = noise(c);
    n.loop = true;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    n.connect(f);
    return { start: (t, o) => n.start(t, o), stop: (t) => n.stop(t), connect: (x) => f.connect(x), buffer: true, f };
  };
  const tone = (c, type, hz) => { const o = c.createOscillator(); o.type = type; o.frequency.value = hz; return o; };

  const PLAY = {
    // Heavy curtains swishing open.
    curtain(c, out, t) {
      const n = hissing(c, 'bandpass', 500, 0.7);
      n.f.frequency.setValueAtTime(350, t);
      n.f.frequency.exponentialRampToValueAtTime(1700, t + 0.5);
      burst(c, out, n, t, 0.7, 0.22, 0.18);
    },
    drum(c, out, t, length = 1.9) {
      for (let at = 0; at < length; at += 0.055) burst(c, out, hissing(c, 'bandpass', 240 + Math.random() * 60, 1.2), t + at, 0.09, 0.05 + 0.2 * (at / length), 0.004);
    },
    // Ba-dum tish.
    sting(c, out, t) {
      for (const [at, hz] of [[0, 190], [0.16, 130]]) {
        const o = tone(c, 'sine', hz);
        o.frequency.setValueAtTime(hz, t + at);
        o.frequency.exponentialRampToValueAtTime(hz / 2, t + at + 0.16);
        burst(c, out, o, t + at, 0.2, 0.7, 0.004);
      }
      burst(c, out, hissing(c, 'highpass', 5200, 0.5), t + 0.36, 0.7, 0.3, 0.004);
    },
    // A dozen people going ha ha ha, each in their own time.
    laugh(c, out, t) {
      for (let v = 0; v < 12; v++) {
        const hz = v % 2 ? 210 + Math.random() * 130 : 110 + Math.random() * 60;
        const every = 0.15 + Math.random() * 0.07;
        const start = t + Math.random() * 0.45;
        const has = 5 + Math.floor(Math.random() * 6);
        const mouth = c.createGain();
        mouth.gain.value = 0.5;
        for (const [f, loud] of [[hz > 200 ? 950 : 750, 1], [hz > 200 ? 1500 : 1150, 0.6], [2700, 0.2]]) {
          const b = c.createBiquadFilter();
          b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 6;
          const g = c.createGain(); g.gain.value = loud;
          mouth.connect(b).connect(g).connect(out);
        }
        for (let h = 0; h < has; h++) {
          const at = start + h * every;
          const fall = 1 - h * 0.05;
          const o = tone(c, 'sawtooth', hz * fall);
          o.frequency.setValueAtTime(hz * fall * 1.15, at);
          o.frequency.exponentialRampToValueAtTime(hz * fall * 0.85, at + every * 0.7);
          burst(c, mouth, o, at, every * 0.8, 0.28 * (1 - h / (has + 3)), 0.02);
          burst(c, mouth, hissing(c, 'highpass', 900, 0.4), at, every * 0.4, 0.08, 0.01);
        }
      }
    },
    applause(c, out, t, length = 2.4) {
      for (let i = 0; i < 150; i++) {
        const at = Math.random() * length;
        burst(c, out, hissing(c, 'bandpass', 900 + Math.random() * 1500, 1.4), t + at, 0.05, 0.16 * (1 - at / (length * 1.15)), 0.002);
      }
    },
    fanfare(c, out, t) {
      for (const [at, hz, len] of [[0, 392, 0.16], [0.17, 392, 0.12], [0.3, 523, 0.18], [0.5, 659, 0.18], [0.7, 784, 0.8]]) {
        for (const m of [1, 1.004, 0.5]) burst(c, out, tone(c, 'sawtooth', hz * m), t + at, len + 0.1, 0.09, 0.02);
      }
    }
  };
  // Balanced by measuring them, so that nothing drowns out the laugh.
  const LOUD = { curtain: 2, drum: 5, sting: 0.7, laugh: 6, applause: 3.5, fanfare: 1.6 };
  function play(name, delay = 0, ...more) {
    if (!ctx || ctx.state !== 'running') return;
    const out = ctx.createGain();
    out.gain.value = LOUD[name];
    const squash = ctx.createDynamicsCompressor();
    out.connect(squash).connect(ctx.destination);
    PLAY[name](ctx, out, ctx.currentTime + 0.02 + Math.max(0, delay), ...more);
  }
  return { on, toggle, unlock, play, PLAY, LOUD };
})();
