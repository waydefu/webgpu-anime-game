// All sound is made here: sea, cicadas, the running train, bells, shutter. Starts with the first tap, as browsers ask for.
const createSound = () => {
  let ac = null, out = null, on = store.get('mute') !== '1', bed = {}, joint = 0, noise = null;
  const start = () => {
    if (ac) { ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); out = ac.createGain(); out.gain.value = on ? .8 : 0; out.connect(ac.destination);
    document.addEventListener('visibilitychange', () => document.hidden ? ac.suspend() : ac.resume());
    noise = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, q, rate = 1) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; s.playbackRate.value = rate; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(0, Math.random() * 3); return g; };
    const lfo = (p, f, a) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.value = a; o.connect(g).connect(p); o.start(); };
    const wave = (f, rate, r) => { const g = loop('lowpass', f, .4, r), m = ac.createGain(); g.disconnect(); g.connect(m).connect(out); m.gain.value = .55; lfo(m.gain, rate, .42); return g; };
    bed = { sea1: wave(620, .11, .8), sea2: wave(1500, .073, 1.1), rail: loop('lowpass', 170, .6, .7), hiss: loop('bandpass', 900, .5, 1), bug: loop('bandpass', 5200, 14, 1), bug2: loop('bandpass', 4300, 18, .9) };
    const buzz = ac.createGain(); buzz.gain.value = .5; bed.bug.disconnect(); bed.bug.connect(buzz).connect(out); lfo(buzz.gain, 7.3, .4);
  };
  const ping = (f, at, len, vol, type = 'sine') => { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .05); };
  const puff = (f, q, at, len, vol, type = 'bandpass') => { if (!ac) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + at; s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 3, len + .05); };
  return {
    start, get on() { return on; }, toggle() { on = !on; store.set('mute', on ? '0' : '1'); if (out) out.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .05); return on; },
    // inside: 0 open air, 1 in the train. near: how close the train is.
    mix(inside, speed, near, dt) {
      if (!ac) return; const t = ac.currentTime, set = (g, v) => g.gain.setTargetAtTime(v, t, .25), v = speed / 12;
      set(bed.sea1, mix(.34, .05, inside)); set(bed.sea2, mix(.10, .01, inside)); set(bed.bug, mix(.10, .012, inside)); set(bed.bug2, mix(.06, .006, inside)); set(bed.rail, v * near * .85); set(bed.hiss, v * near * .05);
      joint += speed * dt; if (joint > 12.5) { joint -= 12.5; for (const [a, k] of [[0, 1], [.17, .8]]) puff(210, 1.2, a * 12 / Math.max(speed, 3), .09, .5 * k * near); }
    },
    door() { puff(1400, .6, 0, .5, .10); puff(260, 1.5, .9, .14, .35); }, step(grass) { grass ? puff(1900, .7, 0, .12, .05) : puff(420, .9, 0, .07, .11); },
    chime() { [659, 523, 587, 392].forEach((f, i) => { ping(f, i * .42, 1.5, .10); ping(f * 2, i * .42, .9, .025); }); }, buzz() { for (const a of [0, .22]) ping(150, a, .16, .10, 'square'); }, tick() { ping(1250, 0, .05, .018); },
    shutter() { puff(3600, .8, 0, .05, .5); puff(1700, .9, .085, .07, .4); },
  };
};
