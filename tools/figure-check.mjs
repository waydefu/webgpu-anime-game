// Measures how the figure moves and compares it with the studies the numbers come from. Usage: node tools/figure-check.mjs local/hikari.bin
import fs from 'fs';
const src = new URL('../source/src/', import.meta.url), code = ['math', 'sea/motion'].map(f => fs.readFileSync(new URL(f + '.js', src), 'utf8')).join('\n');
const { createMotion } = new Function(code + '\nreturn { createMotion };')(), b = fs.readFileSync(process.argv[2]), HD = JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0))), J = HD.joints;
let bad = 0; const check = (name, v, lo, hi, unit = '') => { const ok = v >= lo && v <= hi; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${+v.toFixed(3)} ${unit} (${lo} to ${hi})`); };
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); }, wind = t => Math.min(1, Math.max(0, .42 + .26 * Math.sin(t * .31) + .18 * Math.sin(t * .83 + 1.3) + .12 * Math.sin(t * 2.1 + .4))) ** 1.3;
const dt = 1 / 240, you = [.4, 1.54, 2.2];

{ // Half an hour with the player in front of her.
  const m = createMotion(J, 5, HD.moves), o = m.out, N = 1800 / dt, close = [], cop = [[], []], com = [[], []], breath = [], breaths = [], you_ = [], U = []; let was = 0, t0 = 0, shut = 0, full = 0, up = 0, inAt = 0, outAt = 0, pb = 0, rising = false, lookAt = 0, look = 'away', foot = 0, finite = true, skirt = 0, stretch = 0; const len0 = {}, toes = [null, null], acts = []; let smiles = 0, glance = 0, sm = '', ac = '', same = 0, blinkIn = 0;
  for (let i = 0; i < N; i++) {
    const t = i * dt; m.update(dt, wind(t), you, 0); const c = o.weights.close;
    if (c > .01 && was <= .01) { t0 = t; shut = 0; } if (c > shut) shut = c; if (c <= .01 && was > .01) { close.push([t0, t - t0, shut]); } was = c;
    if (i % 8 === 0) for (let k = 0; k < 2; k++) { cop[k].push(o.cop[k]); com[k].push(o.com[k]); }
    if (o.breath > pb && !rising) { if (inAt) breaths.push([t - inAt, (outAt - inAt) / (t - inAt)]); inAt = t; rising = true; } else if (o.breath < pb && rising) { outAt = t; rising = false; } pb = o.breath;
    if (o.look !== look) { if (look === 'you') you_.push(t - lookAt); look = o.look; lookAt = t; }
    o.feet.forEach((f, k) => { const j = m.joint(k ? 'rightToes' : 'leftToes'); if (f.u < 1) toes[k] = null; else if (!toes[k]) toes[k] = [...j]; else foot = Math.max(foot, Math.hypot(j[0] - toes[k][0], j[1] - toes[k][1], j[2] - toes[k][2])); }); U.push(o.speed);
    if (o.smile && !sm) smiles++; if (o.smile && o.look !== 'you') glance++; if (o.smile && o.weights.close > .01) blinkIn++; sm = o.smile; if (o.act && o.act !== ac) { if (acts.length && acts[acts.length - 1][0] === o.act) same++; acts.push([o.act, t]); } ac = o.act;
    for (let k = o.skin.length - 24; k < o.skin.length; k += 4) skirt = Math.max(skirt, Math.hypot(o.skin[k], o.skin[k + 1])); for (let k = 0; k < o.skin.length; k += 97) if (!Number.isFinite(o.skin[k])) finite = false;
  }
  const gaps = close.slice(1).map((c, i) => c[0] - close[i][0]), sorted = [...gaps].sort((a, b) => a - b);
  check('blinks a minute', close.length / 30, 15.5, 18.5); check('length of a blink', mean(close.map(c => c[1])) * 1000, 285, 305, 'ms'); check('blinks that stay a little open', close.filter(c => c[2] < .74).length / close.length, .31, .45); check('gaps: mean over median, above 1 = long tail', mean(gaps) / sorted[gaps.length >> 1], 1.02, 1.5);
  check('breaths a minute', breaths.length / 30, 15.7, 17.7); check('share of breathing in', mean(breaths.map(x => x[1])), .40, .42);
  const win = (a, s) => { const n = s * 30, r = []; for (let i = 0; i + n <= a.length; i += n) { const p = a.slice(i, i + n); r.push(Math.max(...p) - Math.min(...p)); } return mean(r); }; // 30 samples a second
  let path = 0; for (let i = 1; i < cop[0].length; i++) path += Math.hypot(cop[0][i] - cop[0][i - 1], cop[1][i] - cop[1][i - 1]);
  check('pressure, side to side', win(cop[0], 30), 10.6, 21, 'mm'); check('pressure, front to back', win(cop[1], 30), 11.7, 23.3, 'mm'); check('speed of the pressure', path / 1800, 8.5, 10.5, 'mm/s'); check('body over pressure', sd(com[1]) / sd(cop[1]), .5, .95);
  check('changes of posture a minute', o.shifts / 30, 1.5, 2.5); check('time she meets your eyes', mean(you_), 3, 3.6, 's'); check('a foot on the ground stays put', foot * 1110, 0, 2, 'mm'); check('smiles in half an hour with nothing to smile about', smiles, 1, 1); check('looks away or blinks while smiling', glance + blinkIn, 0, 0); check('small things a minute (off for now)', acts.length / 30, 0, 0); check('mean wind', mean(U), 3.2, 4, 'm/s'); check('strongest wind', U.reduce((a, b) => Math.max(a, b)), 5, 5.6, 'm/s'); check('furthest tilt of the skirt', skirt * 57.3, 1, 9.01, 'degrees'); check('all numbers finite', +finite, 1, 1);
}
{ // One look at 40 degrees to the side, without wind.
  const m = createMotion(J, 3, HD.moves), o = m.out, at = 40 * Math.PI / 180, p = [2 * Math.sin(at), 1.3, 2 * Math.cos(at)]; let t = 0, e0 = 0, h0 = 0, h1 = 0, e1 = 0, H = null, s0 = 0;
  while (o.look !== 'you') { H = [...o.head]; s0 = o.gaze[0]; m.update(dt, .4, p, 0); t += dt; } const want = .77 * 22, d = want - H[0];
  for (let k = 0; k < 2 / dt; k++) { if (!e0 && Math.abs(o.gaze[0] - s0) > .02 * Math.abs(40 - s0)) e0 = t; if (!e1 && Math.abs(40 - o.gaze[0]) < .4) e1 = t; if (!h0 && Math.abs(o.head[0] - H[0]) > .02 * Math.abs(d)) h0 = t; if (!h1 && Math.abs(o.head[0] - want) < .02 * Math.abs(d)) h1 = t; if (k === Math.round(1.2 / dt)) check('head for a look at 40 degrees', o.head[0], 16.4, 17.5, 'degrees'); m.update(dt, .4, p, 0); t += dt; }
  check('head starts after the eyes', (h0 - e0) * 1000, 27, 110, 'ms'); check('turn of the head against 13.0 x degrees + 228', (h1 - h0) * 1000 / (228 + 13 * Math.abs(d)), .7, 1.05);
}
{ // The two smiles.
  for (const [kind, all, top] of [['small', 2.02, .6], ['big', 2.89, .6]]) {
    const m = createMotion(J, 3, HD.moves), o = m.out; for (let i = 0; i < 2000; i++) m.update(dt, 0, null, 0); m.smile(kind); let t = 0, a = {}, shut = 0, eyes = 0;
    for (; t < 6; t += dt) { m.update(dt, 0, null, 0); const w = o.weights; if (!a.m0 && w.mouthSmile > .002) a.m0 = t; if (!a.m1 && w.mouthSmile > .998 * top) a.m1 = t; if (a.m1 && w.mouthSmile > .998 * top) a.m2 = t; if (w.mouthSmile > .002) a.m3 = t; if (!a.e0 && w.eyeSmile > .002) a.e0 = t; shut = Math.min(shut, w.mouthShut); eyes = Math.max(eyes, w.eyeSmile); }
    check(kind + ' smile, rise', a.m1 - a.m0, .4, .52, 's'); check(kind + ' smile, fall', a.m3 - a.m2, .5, .7, 's'); check(kind + ' smile, in all', a.m3 - a.m0, all - .15, all + .05, 's'); check(kind + ' smile, the mouth is shut', -shut, .47, .501); check(kind + ' smile, eyes closed into arcs', eyes, kind === 'big' ? 1 : 0, kind === 'big' ? 1 : 0); if (kind === 'big') check('eyes after the mouth is up', a.e0 - a.m1, .5, .7, 's');
  }
}
{ // Four metres and a stop. Joints are in her own axes; `w` puts them on the ground. A toe joint lower than 4.2 cm is on the ground.
  const m = createMotion(J, 3, HD.moves), o = m.out, K = 1.11, yaw = .3, w = n => { const j = m.joint(n), c = Math.cos(o.at[2]), s = Math.sin(o.at[2]); return [K * (c * j[0] + s * j[2]) + o.at[0], K * j[1], K * (c * j[2] - s * j[0]) + o.at[1]]; };
  for (let i = 0; i < 480; i++) m.update(dt, .3, null, yaw);
  // How far the chest leans ahead and how high the face looks (degrees, seen from her side): walking she should hold herself as she stands, not stoop.
  const leanOf = (a, b) => { const p = w(a), q = w(b); return Math.atan2((q[0] - p[0]) * Math.sin(yaw) + (q[2] - p[2]) * Math.cos(yaw), q[1] - p[1]) * 57.3; }, face = () => { const h = w('head'), l = w('leftEye'), r = w('rightEye'), e = l.map((x, i) => (x + r[i]) / 2 - h[i]); return Math.atan2(e[1], e[0] * Math.sin(yaw) + e[2] * Math.cos(yaw)) * 57.3; }, bearing = () => [leanOf('upperChest', 'neck'), face()], standLean = bearing(), walkLean = [];
  m.go(4 * Math.sin(yaw), 4 * Math.cos(yaw));
  const fw = v => v[0] * Math.sin(yaw) + v[2] * Math.cos(yaw), sd = v => v[0] * Math.cos(yaw) - v[2] * Math.sin(yaw), land = [], head = [], down = [0, 0], hold = [null, null], ang = (a, b, c) => { const u = a.map((x, i) => x - b[i]), v = c.map((x, i) => x - b[i]); return Math.acos((u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / Math.hypot(...u) / Math.hypot(...v)) * 57.3; };
  let slip = 0, knee = 0, hipF = 0, hipB = 0, short = 0, sink = 9, vmax = 0, steady = 0, on = 0, slow = 0, still = 0, px = null, arm = [0, 0], jump = 0;
  for (let t = 0; t < 10; t += dt) {
    m.update(dt, .3, null, yaw); short = Math.max(short, o.short); const full = o.pace > .75; vmax = Math.max(vmax, o.pace);
    ['left', 'right'].forEach((s, k) => {
      const toe = w(s + 'Toes'), hip = w(s + 'UpperLeg'), kn = w(s + 'LowerLeg'), an = w(s + 'Foot'), now = toe[1] < .042; sink = Math.min(sink, toe[1]);
      if (now) { if (!hold[k]) { hold[k] = toe; if (o.walking) land.push([t, fw(toe), sd(toe), Math.atan2(sd(toe) - sd(an), fw(toe) - fw(an))]); } else slip = Math.max(slip, Math.hypot(toe[0] - hold[k][0], toe[2] - hold[k][2])); } else hold[k] = null;
      if (full) { steady++; if (now) on++; knee = Math.max(knee, 180 - ang(hip, kn, an)); const th = Math.atan2(fw(kn) - fw(hip), hip[1] - kn[1]) * 57.3; hipF = Math.max(hipF, th); hipB = Math.min(hipB, th); const h = w(s + 'Hand'), sh = w(s + 'UpperArm'), q = Math.atan2(fw(h) - fw(sh), sh[1] - h[1]) * 57.3; arm = [Math.max(arm[0], q), Math.min(arm[1], q)]; }
    });
    if (full) walkLean.push(bearing());
    const hd = w('head'); if (full) head.push(hd[1]); if (px) jump = Math.max(jump, Math.hypot(...hd.map((x, i) => x - px[i])) / dt); px = hd; if (!slow && vmax > .76 && o.pace < .75) slow = t; if (o.walking) still = t;
  }
  const L = land.filter(x => x[0] > 1.3 && x[0] < slow), gap = L.slice(1).map((x, i) => x[0] - L[i][0]), len = L.slice(1).map((x, i) => x[1] - L[i][1]), wide = L.slice(1).map((x, i) => Math.abs(x[2] - L[i][2]));
  // [M] the recording (dataset-2 walk_normal_004, Bandai Namco Research), her legs being .833 of the actor's: these ranges are what it gives, so that a change shows.
  // An ordinary walk, not a catwalk: the feet some 8-12 cm apart side to side, 100-120 steps a minute.
  check('a step takes', mean(gap), .53, .58, 's'); check('a step is', mean(len), .47, .53, 'm'); check('speed', vmax, .86, .94, 'm/s'); check('feet apart, side to side', mean(wide) * 100, 8, 13, 'cm'); check('toes turned out, at most', Math.max(...L.map(x => Math.abs(x[3]))) * 57.3, 5, 20, 'degrees');
  check('a toe joint is on the ground', on / steady, .45, .65); check('a foot on the ground slides', slip * 1000, 0, 12, 'mm'); check('lowest toe joint', sink * 1000, 37, 41, 'mm'); check('leg too short for its step', short * 1000, 0, 4, 'mm'); check('head up and down', (Math.max(...head) - Math.min(...head)) * 100, 1.5, 5.2, 'cm');
  check('knee bends', knee, 40, 78, 'degrees'); check('thigh ahead', hipF, 20, 40, 'degrees'); check('thigh behind', -hipB, 3, 24, 'degrees'); check('arm ahead', arm[0], 5, 35, 'degrees'); check('arm behind', -arm[1], 0, 25, 'degrees'); check('from slowing down to both feet still', still - slow, .5, 1.5, 's'); check('arrives', Math.hypot(o.at[0] - 4 * Math.sin(yaw), o.at[1] - 4 * Math.cos(yaw)) * 1000, 0, 1, 'mm'); check('fastest head', jump, .8, 1.3, 'm/s'); check('chest leans further ahead than standing', mean(walkLean.map(x => x[0])) - standLean[0], -3, 3, 'degrees'); check('face turned further down than standing', standLean[1] - mean(walkLean.map(x => x[1])), -3, 3, 'degrees');
  console.log('     measured:', JSON.stringify({ gap: +mean(gap).toFixed(3), len: +mean(len).toFixed(3), wide: +(mean(wide) * 100).toFixed(1), toes: +(Math.max(...L.map(x => Math.abs(x[3]))) * 57.3).toFixed(1), on: +(on / steady).toFixed(3), head: +((Math.max(...head) - Math.min(...head)) * 100).toFixed(2), knee: +knee.toFixed(1), hipF: +hipF.toFixed(1), hipB: +hipB.toFixed(1), arm: arm.map(x => +x.toFixed(1)), steps: L.length }));
}
{ // Hair let go from the side in still air: turn her quickly, then watch the swing die away.
  const m = createMotion(J, 3, HD.moves), o = m.out; for (let i = 0; i < 400; i++) m.update(dt, 0, null, 0);
  for (const [i, name, f] of [[2, 'side lock, 22 cm', 1.48 * Math.sqrt(18 / (22 * 1.11))], [0, 'braid, 68 cm', 1.48 * Math.sqrt(18 / (68 * 1.11))]]) {
    const c = o.hair[i]; for (let k = 0; k < 2400; k++) m.update(dt, 0, null, 0); const rest = c.r[1]; c.r[1] = rest + .05; c.v[1] = 0; const peaks = []; let a = 0, b = 0;
    for (let k = 0; k < 3000 && peaks.length < 3; k++) { m.update(dt, 0, null, 0); const x = c.r[1] - rest; if (b > a && b >= x && b > .0004) peaks.push([k * dt, b]); a = b; b = x; }
    check(name + ', swings a second', 1 / (peaks[1][0] - peaks[0][0]), f * .9, f * 1.1); check(name + ', kept each swing', peaks[1][1] / peaks[0][1], .28, .42);
  }
}
{ // The first meeting (motion.js, Meeting): the player walks in along the platform and stops, or keeps after her.
  const DEG = Math.PI / 180;
  const run = (seed, from, to, speed) => {
    const m = createMotion(J, seed, HD.moves), o = m.out, dt = 1 / 60, p = [...from]; let near = 9, s = 0, sea = null;
    for (let i = 0; i < 25 / dt; i++) {
      const d = [to[0] - p[0], to[1] - p[1]], l = Math.hypot(...d), st = Math.min(l, speed * dt); const box = (x, z) => Math.abs(x - o.at[0]) < .36 && Math.abs(z - o.at[1]) < .36, nx = l > 1e-6 ? p[0] + d[0] / l * st : p[0], nz = l > 1e-6 ? p[1] + d[1] / l * st : p[1]; if (!box(nx, nz) || box(p[0], p[1])) { p[0] = nx; p[1] = nz; } // as main.js: she is in the way
      const was = s; s = m.meet(dt, p); if (was < 2 && s === 2) sea = Math.abs(Math.atan2(Math.sin(o.at[2] - Math.PI), Math.cos(o.at[2] - Math.PI))) / DEG; m.update(dt, 0, [p[0], 1.54, p[1]], .25); near = Math.min(near, Math.hypot(p[0] - o.at[0], p[1] - o.at[1]));
    }
    const face = Math.atan2(p[0] - o.at[0], p[1] - o.at[1]), off = Math.abs(Math.atan2(Math.sin(face - o.at[2]), Math.cos(face - o.at[2]))) / DEG;
    return { s, at: o.at, near, off, sea };
  };
  for (const [name, from, to, edge] of [['from the right', [6, -2], [2.4, -1.5], [-2.5, -1.9]], ['from the left', [-6, -2], [-2.4, -1.5], [3.3, -1.8]]]) {
    const r = run(7, from, to, 1.1);
    check(`meeting ${name}: reaches the edge (m off)`, Math.hypot(r.at[0] - edge[0], r.at[1] - edge[1]), 0, .15);
    check(`meeting ${name}: turns to the player (degrees off)`, r.off, 0, 12);
  }
  const r = run(7, [4, 0], [-2.5, -1.75], 1.9); // the player hurries to where she is going, and is stopped by her as in the game
  check('meeting, player in her way: closest (m)', r.near, .6, 9);
  check('meeting, player in her way: done, facing the player (degrees off)', r.s === 3 ? r.off : 99, 0, 12);
  check('meeting, player in her way: still looks at the sea first (degrees off)', r.sea ?? 99, 0, 8);
}
console.log(bad ? bad + ' out of range' : 'all in range'); process.exit(bad ? 1 : 0);
