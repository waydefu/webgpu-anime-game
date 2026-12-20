// All sound is made here, nothing is recorded: breakers, breeze, leaves, cicadas, a kite, the wind bell, the train, the level crossing.
// Starts with the first tap, as browsers ask for. `start` can be given a context and a clock, so that a test can render to a file.
const createSound = () => {
  let ac = null, out = null, on = store.get('mute') !== '1', clock = null, bed = {}, noise = null, crackle = null, cicada = null, song = null, sky = null, car = null, echo = null, sea = null, yawC = 1, yawS = 0;
  let waveAt = 0, songAt = 0, kiteAt = 0, bellAt = 0, stroke = -1, was = 0;
  // Where the eight axles are, seen from the middle of the first car, and which rail each of them is on.
  const AXLES = [4.42, 2.78, -3.53, -5.17, -7.19, -8.83, -15.14, -16.78], RAIL = 12.5, onRail = AXLES.map(a => Math.floor(a / RAIL)); let odo = 0;
  const now = () => clock ? clock() : ac.currentTime, any = (a, b) => a + (b - a) * Math.random();
  const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const filter = (type, f, q, to) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const side = (p, to) => { const s = ac.createStereoPanner(); s.pan.value = Math.max(-1, Math.min(1, p)); s.connect(to); return s; };
  const buffer = (s, f) => { const n = ac.sampleRate * s | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); f(d, n, ac.sampleRate); return b; };
  // An endless layer: a looped buffer through a filter. Returns its volume and its pitch.
  const layer = (b, type, f, q, to, pan = 0) => { const g = gain(0, pan ? side(pan, to) : to), h = filter(type, f, q, g), s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.connect(h); s.start(0, Math.random() * b.duration); return { g: g.gain, f: h.frequency }; };
  const tone = (type, f, to) => { const o = ac.createOscillator(), g = gain(0, to); o.type = type; o.frequency.value = f; o.connect(g); o.start(); return { g: g.gain, f: o.frequency }; };

  const start = (ctx, time) => {
    if (ac) { ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!ctx && !A) return; ac = ctx || new A(); clock = time || null;
    const press = ac.createDynamicsCompressor(); press.threshold.value = -14; press.ratio.value = 3; press.connect(ac.destination); out = gain(on ? 1.3 : 0, press);
    if (!ctx) document.addEventListener('visibilitychange', () => document.hidden ? ac.suspend() : ac.resume());
    noise = buffer(5, (d, n) => { for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; });
    // Leaves and grass: many tiny clicks whose density comes and goes.
    crackle = buffer(5, (d, n, r) => { let e = 0; for (let i = 0; i < n; i++) { const a = .5 + .5 * Math.sin(i / r * 2 * Math.PI * 1.2 + 2 * Math.sin(i / r * 2 * Math.PI * .4)); if (Math.random() < .010 * a * a) e = Math.random(); e *= .985; d[i] = (Math.random() * 2 - 1) * (e * .9 + .06 * a); } });
    // Large brown cicada: a dense rattle of clicks, about a hundred a second, that rings at 5 to 6 kHz.
    cicada = buffer(4, (d, n, r) => { for (let i = 0; i < n; i++) { const t = i / r, p = t * 104 % 1, w = .75 + .25 * Math.sin(t * Math.PI); d[i] = (Math.sin(2 * Math.PI * 5300 * t + 1.5 * Math.sin(2 * Math.PI * 416 * t)) * .6 + (Math.random() * 2 - 1) * .5) * Math.exp(-p * 5) * w; } });
    // Robust cicada, "min min min miiin": four to five pulses, then a long falling one.
    song = buffer(6.4, (d, n, r) => { let ph = 0; for (let i = 0; i < n; i++) { const t = i / r, last = t > 4.6, u = last ? (t - 4.6) / 1.8 : t / .92 % 1, e = last ? Math.min(1, u * 8) * (1 - u) ** 1.2 : Math.min(1, u * 7) * Math.min(1, (1 - u) * 4.5) * (.45 + .55 * Math.min(1, t / 2)), f = 4050 + (last ? -420 * u : 150 * Math.sin(u * Math.PI)); ph += f / r * 2 * Math.PI; d[i] = (Math.sin(ph) + .45 * Math.sin(ph * 1.26) + .2 * Math.sin(ph * 1.5)) * e * (.55 + .45 * Math.sin(2 * Math.PI * 172 * t)) * .5; } });
    // Open air is heard through the walls of the train: `sky` closes when one sits inside.
    const open = filter('lowpass', 18000, .5, out); sky = gain(1, open); bed.wall = open.frequency; car = gain(1, out); sea = side(0, sky);
    const room = ac.createConvolver(), ir = ac.createBuffer(2, ac.sampleRate * 1.6, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2; } room.buffer = ir; room.connect(gain(.16, open)); echo = gain(1, room);
    Object.assign(bed, {
      far: layer(noise, 'lowpass', 260, .3, sea, -.5), far2: layer(noise, 'lowpass', 420, .3, sea, .5), wind: layer(noise, 'bandpass', 380, .7, sky, -.35), wind2: layer(noise, 'bandpass', 620, 1.1, sky, .4), leaf: layer(crackle, 'highpass', 2600, .4, sky, .3), leaf2: layer(crackle, 'bandpass', 4200, .5, sky, -.4),
      bug: layer(cicada, 'bandpass', 5600, 1.2, sky, .55), bug2: layer(cicada, 'bandpass', 4800, 1.5, sky, -.65),
      roll: layer(noise, 'lowpass', 150, .7, car), rush: layer(noise, 'bandpass', 700, .5, car), rattle: layer(crackle, 'bandpass', 1900, 1.4, car), gear: tone('sawtooth', 60, filter('lowpass', 520, .8, car)), gear2: tone('triangle', 180, car), hum: tone('triangle', 120, car), brake: layer(noise, 'bandpass', 2750, 34, car),
    });
    waveAt = now() + .5; songAt = now() + 6; kiteAt = now() + 18;
  };
  // Short sounds. `at` = seconds from now.
  const ping = (f, at, len, vol, type = 'sine', to = car, rise = .004) => { if (!ac) return null; const o = ac.createOscillator(), g = ac.createGain(), t = now() + at; o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + rise); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(to); o.start(t); o.stop(t + len + .05); return o; };
  const puff = (f, q, at, len, vol, type = 'bandpass', to = car, rise = .003, f1 = 0) => { if (!ac) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), t = now() + at; s.buffer = noise; b.type = type; b.frequency.setValueAtTime(f, t); if (f1) b.frequency.exponentialRampToValueAtTime(f1, t + len); b.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + rise); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b).connect(g).connect(to); s.start(t, Math.random() * 3); s.stop(t + len + .05); };
  // One breaker: it draws itself up, falls, and runs back hissing over the stones.
  const breaker = v => { const p = side(any(-.7, .7), sea), k = any(.8, 1.25); puff(170, .5, 0, 4.2 * k, .50 * v, 'lowpass', p, 2.3 * k, 520); puff(620, .4, 2.0 * k, 2.4, .58 * v, 'bandpass', p, .22, 1500); puff(1900, .3, 2.15 * k, 3.6 * k, .24 * v, 'bandpass', p, .5, 3400); puff(5200, .4, 2.5 * k, 5 * k, .060 * v, 'highpass', p, 1.1); };
  // A kite circling over the bay: one long falling whistle, then a trill.
  const kite = () => { const p = side(any(-.8, .8), sky), e = gain(.8, echo), t = now(), o = ac.createOscillator(), g = ac.createGain(), f = o.frequency; p.connect(e); f.setValueAtTime(2500, t); f.linearRampToValueAtTime(3150, t + .22); f.linearRampToValueAtTime(2350, t + 1.15); for (let i = 0; i < 9; i++) { const a = t + 1.25 + i * .125; f.linearRampToValueAtTime(2650 - i * 40, a); f.linearRampToValueAtTime(2150 - i * 45, a + .0625); } g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.030, t + .12); g.gain.setValueAtTime(.030, t + 1.1); g.gain.linearRampToValueAtTime(0, t + 2.5); o.connect(g).connect(p); o.start(t); o.stop(t + 2.6); };
  const furin = v => { const f = any(2480, 2620); for (const [m, a, l] of [[1, 1, 2.2], [2.32, .42, 1.1], [4.1, .16, .4]]) { ping(f * m, 0, l, .050 * v * a, 'sine', sky, .001); ping(f * m * 1.003, 0, l, .022 * v * a, 'sine', echo, .001); } };
  const knock = (v, at = 0) => { puff(150, 1.1, at, .20, .75 * v, 'lowpass'); puff(1150, 1.4, at, .06, .22 * v); puff(2600, 1.2, at, .03, .10 * v); };
  return {
    start, get on() { return on; }, toggle() { on = !on; store.set('mute', on ? '0' : '1'); if (out) out.gain.setTargetAtTime(on ? 1.3 : 0, ac.currentTime, .05); return on; },
    // inside: 1 in the closed train, 0 in the open. dx = metres from the listener to the middle of the first car. sx, z = the listener, seen from the station.
    mix(inside, speed, dx, yaw, sx, z, wind, crossing, time, dt) {
      if (!ac) return; const t = now(), set = (p, v, s = .18) => p.setTargetAtTime(v, t, s), v = speed / 12, rail = Math.abs(dx + 6) < 9 ? 1 : 1 / (1 + ((Math.abs(dx + 6) - 9) / 16) ** 2), air = 1 - inside, pull = (speed - was) / Math.max(dt, .001); was = speed; yawC = Math.cos(yaw); yawS = Math.sin(yaw);
      const heard = rail * (inside > .05 ? 1 : .62), at = Math.abs(sx) < 80 ? 1 : 0;
      set(bed.wall, 900 * 20 ** air); set(sky.gain, mix(.34, 1, air)); set(sea.pan, -yawS * .55);
      set(bed.far.g, .16); set(bed.far2.g, .14); set(bed.wind.g, .045 + .22 * wind * wind); set(bed.wind.f, 260 + 380 * wind); set(bed.wind2.g, .10 * wind * wind); set(bed.wind2.f, 420 + 700 * wind);
      const near = z > 4 ? 1 : .45; set(bed.leaf.g, (.05 + .50 * wind) * near); set(bed.leaf2.g, (.04 + .38 * wind) * near);
      set(bed.bug.g, .040 * (1 - .4 * wind)); set(bed.bug2.g, .028);
      set(bed.roll.g, .62 * v * heard); set(bed.roll.f, 90 + 130 * v); set(bed.rush.g, .13 * v * v * heard); set(bed.rattle.g, .17 * v * inside); set(bed.hum.g, .010 * inside);
      const work = Math.min(1, Math.max(0, pull * 1.1)); set(bed.gear.g, (.020 * Math.min(1, v * 4) + .10 * work) * heard, .3); set(bed.gear.f, 34 + speed * 17, .08); set(bed.gear2.g, (.006 * v + .022 * work) * heard, .3); set(bed.gear2.f, 102 + speed * 51, .08); set(bed.brake.g, pull < -.4 && speed < 3.4 && speed > .15 ? .16 * heard * speed / 3.4 : 0, .12);
      // Wheels over the joints of the rails, axle by axle.
      odo += speed * dt; for (let i = 0; i < 8; i++) { const k = Math.floor((odo + AXLES[i]) / RAIL); if (k !== onRail[i]) { onRail[i] = k; if (speed > .3) { const d = Math.abs(dx + AXLES[i]), a = heard * Math.min(1, .25 + v * .8) / (1 + d * d * .03); if (a > .02) { puff(i % 2 ? 165 : 190, 1.3, 0, .13, .8 * a); puff(i % 2 ? 1300 : 1500, 1.6, 0, .045, .42 * a); } } } }
      if (t > waveAt) { waveAt = t + any(3.4, 6.4); breaker(any(.6, 1)); }
      if (t > songAt) { songAt = t + any(11, 21); const s = ac.createBufferSource(), g = gain(any(.030, .055), side(any(-.8, .8), sky)); s.buffer = song; s.playbackRate.value = any(.95, 1.05); s.connect(g); g.connect(echo); s.start(t); }
      if (t > kiteAt) { kiteAt = t + any(38, 75); kite(); }
      const d2 = (sx - BELL[0]) ** 2 + (z - BELL[2]) ** 2; if (at && wind > .50 && t > bellAt && Math.random() < dt * (wind - .42) * 5) { bellAt = t + .35; furin(Math.min(1, .35 + wind) / (1 + d2 * .06)); }
      const q = Math.floor(time * 2.1); if (crossing && q !== stroke) { const e = 1 / (1 + ((sx - 26) / 15) ** 2), p = side((26 - sx) * yawC / Math.max(6, Math.abs(26 - sx)) * .8, sky); for (const [m, a] of [[1, .10], [1.52, .05], [2.76, .035], [4.1, .014]]) ping((q % 2 ? 706 : 668) * m, 0, .42 / Math.sqrt(m), a * e, 'sine', p, .002); } stroke = q;
    },
    // Compressed air, the leaf rolling on its track, and the knock at the end.
    door(open) { puff(3800, .5, 0, .42, .10, 'highpass', car, .01); knock(.20, .16); puff(330, .8, .22, open ? 1.5 : 2.05, .20, 'bandpass', car, .25); puff(1500, 1, .25, open ? 1.3 : 1.8, .030, 'bandpass', car, .25); if (open) { knock(.28, 1.82); } else { knock(.85, 2.30); knock(.28, 2.43); puff(3400, .5, 2.5, .5, .09, 'highpass', car, .02); } },
    air() { puff(2600, .4, 0, 1.1, .10, 'highpass', car, .02, 5200); puff(500, .6, 0, .5, .12, 'bandpass', car, .02); },
    horn() { for (const [f, v] of [[311, .050], [370, .050], [622, .014]]) for (const at of [0, .34]) { const o = ping(f, at, at ? .62 : .24, v, 'sawtooth', bed.horn ||= filter('lowpass', 1500, .6, sky), .03); if (o) o.detune.setValueAtTime(any(-5, 5), 0); } },
    step(ground) { const k = any(.86, 1.16), v = any(.8, 1.1); if (ground === 1) { puff(2100 * k, .6, 0, .16, .070 * v, 'bandpass', sky, .02); puff(3900 * k, .5, .05, .12, .035 * v, 'bandpass', sky, .02); } else if (ground === 2) { puff(135 * k, 1.4, 0, .12, .34 * v); puff(760 * k, 1.2, 0, .04, .07 * v); } else { puff(230 * k, .9, 0, .07, .16 * v, 'bandpass', sky); puff(1900 * k, .7, .012, .05, .040 * v, 'bandpass', sky); } },
    chime() { [659, 523, 587, 392].forEach((f, i) => { for (const [m, a, l] of [[1, .085, 1.7], [2, .026, 1.1], [3.01, .012, .6]]) { ping(f * m, i * .46, l, a); ping(f * m, i * .46, l, a * .5, 'sine', echo || car); } }); }, buzz() { for (const a of [0, .22]) ping(150, a, .16, .08, 'square'); }, tick() { ping(1250, 0, .05, .018); },
    shutter() { puff(3600, .8, 0, .05, .5); puff(1700, .9, .085, .07, .4); },
  };
};
