// How the figure moves. Numbers only: no GPU, no DOM, so tools/figure-check.mjs can measure it.
// Every number is marked: [M] measured in a study, [V] counted from a published game or film, [D] derived from one of them, [F] chosen by feel because nothing was found.
// Section numbers in brackets group the numbers by subject; the studies themselves are cited in the comments where a number is used.
const FIG_SCALE = 1.11; // 150 cm barefoot, without the hat: the soles of the feet are 3 cm above the soles of the shoes, which are at 0
const windSpeed = w => 2.7 + 2.8 * w;   // [D] (7) m/s: sea breeze 3.6 on average, gusts 5.4
const qMul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qInv = q => [-q[0], -q[1], -q[2], q[3]];
const qRot = (q, v) => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };
const qVec = (x, y, z) => { const a = Math.hypot(x, y, z); if (a < 1e-9) return [0, 0, 0, 1]; const s = Math.sin(a / 2) / a; return [x * s, y * s, z * s, Math.cos(a / 2)]; };
const qArc = (a, b) => { const c = cross(a, b), w = dot3(a, b) + Math.sqrt(dot3(a, a) * dot3(b, b)), l = Math.hypot(...c, w); return [c[0] / l, c[1] / l, c[2] / l, w / l]; };
const qMix = (a, b, t) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, q = a.map((x, i) => x + (b[i] * s - x) * t), l = Math.hypot(...q); return q.map(x => x / l); };
// The turn that takes the pair of directions (u0, b0) to (u1, b1). The second of each pair need only lie on the right side of the first.
const qPair = (u0, b0, u1, b1) => {
  const base = (u, b) => { const x = norm(u), z = norm(cross(x, b)); return [x, cross(z, x), z]; }, A = base(u0, b0), B = base(u1, b1), m = (i, j) => B[0][i] * A[0][j] + B[1][i] * A[1][j] + B[2][i] * A[2][j];
  const a = m(0, 0), b = m(1, 1), c = m(2, 2), q = a + b + c > 0 ? [m(2, 1) - m(1, 2), m(0, 2) - m(2, 0), m(1, 0) - m(0, 1), 1 + a + b + c] : a > b && a > c ? [1 + a - b - c, m(0, 1) + m(1, 0), m(0, 2) + m(2, 0), m(2, 1) - m(1, 2)] : b > c ? [m(0, 1) + m(1, 0), 1 + b - a - c, m(1, 2) + m(2, 1), m(0, 2) - m(2, 0)] : [m(0, 2) + m(2, 0), m(1, 2) + m(2, 1), 1 + c - a - b, m(1, 0) - m(0, 1)], l = Math.hypot(...q);
  return q.map(x => x / l);
};
const jerk = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); }; // smoothest way from 0 to 1
const bell = R => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.28319 * R());
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), DEG = Math.PI / 180;

const createMotion = (joints, seed = 11, moves = null) => {
  const R = rng(seed), n = joints.length, up = joints.map(j => j[1]), rest = joints.map(j => j.slice(2, 5)), id = Object.fromEntries(joints.map((j, i) => [j[0], i]));
  const step = rest.map((p, i) => up[i] < 0 ? p : p.map((x, k) => x - rest[up[i]][k])), rot = joints.map(() => [0, 0, 0, 1]), rw = joints.map(() => [0, 0, 0, 1]), pw = rest.map(p => [...p]), move = {}, puff = {};
  const skin = new Float32Array((n * 3 + 7) * 4), weights = { close: 0, eyeSmile: 0, eyeSoft: 0, mouthSmile: 0, browSmile: 0, mouthShut: 0, browJoy: 0 }, out = { skin, weights, look: 'away', gaze: [0, 0], head: [0, 0], eye: [0, 0], cop: [0, 0], com: [0, 0], load: .5, breath: 0, blinks: 0, shifts: 0, hair: null, skirt: null, speed: 0, ribbon: 0, blush: 0, smile: '', act: '', at: [0, 0, 0], pace: 0, walking: false, feet: null, short: 0 };
  let T = 0;

  // Blink (1) ------------------------------------------------------------------
  // [M] closing 41.6 ms, closed 73 ms, opening 185 ms; 38 % do not close all the way. [M] 17 a minute.
  // [M] short gaps are common and long ones rare; [F] how widely they spread (.55), and how far a half blink goes (.72).
  const SHUT = .0416, HOLD = .073, OPEN = .185, SPREAD = .55, GAP = 60 / 17 - SHUT - HOLD - OPEN; let blinkAt = 1.2, blinkTo = 1, blinkT = 9;
  const blink = () => { if (blinkT < SHUT + HOLD + OPEN) return; blinkT = 0; blinkTo = R() < .38 ? .72 : 1; out.blinks++; blinkAt = T + SHUT + HOLD + OPEN + Math.max(.15, GAP * Math.exp(SPREAD * bell(R) - SPREAD * SPREAD / 2)); };
  const lid = t => blinkTo * (t < SHUT ? sstep(0, SHUT, t) : t < SHUT + HOLD ? 1 : 1 - sstep(0, OPEN, t - SHUT - HOLD));

  // Looking (2) ----------------------------------------------------------------
  // [M] the eyes go first, the head 63 ms later; up to 18 degrees the head stays, beyond that it turns .77 of the rest.
  // [M] head 13.0 ms per degree + 228 ms, eyes 2.7 ms per degree + 37 ms; a turn of more than 33 degrees comes with a blink.
  // [M] meeting someone's eyes is comfortable for 3.3 +- .7 s. [F] for how long she then looks elsewhere (2.5 to 5 s), where to, and the same rule for up and down.
  // [F] She turns towards someone nearer than 6 m and less than 75 degrees to the side; further round she would have to step.
  const REACH = 6, SIDE = 75, headFor = a => Math.sign(a) * Math.max(0, Math.abs(a) - 18) * .77;
  const aside = [0, 0], g0 = [0, 0], h0 = [0, 0], goal = [0, 0], gaze = out.gaze, head = out.head; let lookEnd = 1.5, shiftT = 9, eyeDur = .04, headDur = .3, seen = false;
  const shift = (to, away, side) => {
    out.look = to; if (to === 'away') { aside[0] = clamp(away[0] + (R() < .5 ? -1 : 1) * (14 + 16 * R()), -40, 40); aside[1] = -6 + 8 * R(); if (side !== undefined) aside[0] = side; else if (plan) aside[0] *= .4; }
    g0[0] = gaze[0]; g0[1] = gaze[1]; h0[0] = head[0]; h0[1] = head[1]; shiftT = 0; const aim = to === 'you' ? away : aside;
    const d = Math.hypot(aim[0] - g0[0], aim[1] - g0[1]), hd = Math.hypot(headFor(aim[0]) - h0[0], headFor(aim[1]) - h0[1]);
    eyeDur = (37 + 2.7 * d) / 1000; headDur = (228 + 13 * hd) / 1000; if (d > 33) blink();
    lookEnd = T + (to === 'you' ? clamp(3.3 + .7 * bell(R), 1.9, 4.7) : 2.5 + 2.5 * R());
  };

  // Smile (6) --------------------------------------------------------------------
  // She does not smile at everyone who comes near: once, when she first notices the player, and when the story asks for it.
  // 'small': the mouth stays shut, the eyes hardly change. 'big': the same first, then the eyes close into arcs and the head dips.
  // [M] the mouth rises in .5 s and falls in .67 s; a polite smile lasts 2.0 s, a shy one 2.9 s in all. [V] .55 s between the small smile and the big one, which comes within .15 s. [F] the strengths.
  const RISE = .5, FALL = .67, SMALL = 2.02, BIG = 2.89, OVER = .15; let smileT = 99, smileLen = SMALL, asked = '', known = false;
  const mouth = t => jerk(t / RISE) * (1 - jerk((t - smileLen + FALL) / FALL)), arcs = t => smileLen < BIG ? 0 : jerk((t - RISE - .55) / OVER) * (1 - jerk((t - smileLen + FALL) / .3));
  // [M] a tilt of the head is sweetest at 17 degrees and .5 to 1 s. [F] how long it stays, and that it comes at about every third look.
  let tiltT = 99, tiltTo = 0, tilted = -99; const TILT = 17, tilt = t => jerk(t / .7) * (1 - jerk((t - 1.9) / .7));

  // Breath (4) ----------------------------------------------------------------------
  // [M] 16.7 a minute, 41 % of it breathing in; the chest goes 3 to 5 mm up and forward and 1 to 2 mm to each side, the belly forward only. [F] the belly's 2.3 mm, and 8 % difference from breath to breath.
  let breathT = 0, breathLen = 60 / 16.7;
  const inhale = u => u < .41 ? .5 - .5 * Math.cos(Math.PI * u / .41) : .5 + .5 * Math.cos(Math.PI * (u - .41) / .59);

  // Standing (5) -----------------------------------------------------------------------
  // [M] the centre of pressure wanders over 17.5 mm front to back and 15.8 mm side to side at 9 to 10 mm/s, between .15 and .5 Hz, the lower end for a normal stance.
  // [D] the body follows it less, the faster the less: an upside-down pendulum, body / pressure = k / (k + w*w), k = g / height of the centre of mass.
  const COM_H = .83, PEND = 9.81 / COM_H, sway = [8.1, 7.3].map(a => [.16, .24, .33, .45].map((f, i) => { const w = 6.28319 * f * (.94 + .12 * R()), k = a * [.36, .37, .37, .28][i]; return [k, w, R() * 6.28319, PEND / (PEND + w * w)]; }));
  // [M] about two changes of posture a minute, one leg can carry 80 %. [F] 1.4 s for a change, the tilt of the hips.
  // [V] where quiet girls stand: one foot a little in front, knees close. [F] how far: 3 cm each way, 12 cm between the ankles.
  let load0 = .5, load1 = .56, shiftAt = 12 + 12 * R(), loadT = 9, side = 1, lead = 1;

  // Walking (9) ------------------------------------------------------------------------------
  // [V] .667 s a step, a step of .39 of her height, both feet on one line, toes ahead, head up and down by 3 % of her height. [M] each foot is off the ground for 38 % of the time.
  // [M] she stops within .86 s; a calm turn of 180 degrees takes 3 s. [F] the first .8 s, the shift of weight before the first step, .55 s a step while she turns on the spot.
  // The body follows a path planned ahead. A foot is put down where the body will be a little later and stays there: it cannot slide.
  const STEP_T = .667, PACE = .58 / STEP_T, SWING = .76, AHEAD = .56, START = .8, ENDS = .86, LINE = .022, APART = .058;
  const sum = x => { x = clamp(x); return x * x * x - x * x * x * x / 2; }, ease = x => sstep(0, 1, x), root = { x: 0, z: 0, a: 0, v: 0 }, AY = rest[id.leftFoot][1] * FIG_SCALE, AZ = rest[id.leftFoot][2] * FIG_SCALE, BALL = (rest[id.leftToes][2] - rest[id.leftFoot][2]) * FIG_SCALE, TOE = rest[id.leftToes][1] * FIG_SCALE, HEEL = -.066;
  const spot = (p, k) => { const q = clamp(Math.abs(p.v) / PACE), c = Math.cos(p.a), s = Math.sin(p.a), x = k * mix(APART, LINE, q), z = AZ + .03 * lead * k * (1 - q); return [p.x + c * x + s * z, p.z - s * x + c * z, p.a + .07 * k * (1 - q)]; };
  const feet = out.feet = [1, -1].map(k => { const p = spot(root, k); return { k, p, from: p, to: p, u: 1, len: 1, tip: 0, tip0: 0, tip1: 0, up: 0 }; });
  let plan = null, planT = 0, wait = 0, turnN = 0, stepT = STEP_T, sinceLand = 9, stepping = false, loadV = 0, stride = 0, beat = 0, busy = 0, yaw0 = 0;
  // Distance along the way against time: speeding up over `A` seconds, steady, then slowing down over ENDS.
  const profile = (P, d, A) => { const hold = Math.max(0, d / Math.max(P, 1e-6) - (A + ENDS) / 2), far = A + hold + ENDS; return { far, s: m => m <= 0 ? 0 : m < A ? P * A * sum(m / A) : m < A + hold ? P * (A / 2 + m - A) : P * (A / 2 + hold + ENDS * (clamp((m - A - hold) / ENDS) - sum((m - A - hold) / ENDS))), v: m => m <= 0 || m >= far ? 0 : P * ease(m / A) * (1 - ease((m - A - hold) / ENDS)) }; };
  // [M] A walk recorded from a real woman (Bandai Namco Research Motion Dataset 2, "walk, normal", take 4, CC BY-NC 4.0; upright, arm swing at 60 %), put onto her by tools/moves-pack.py:
  // one cycle of two steps in 1.3 s, a step of .50 m at her size. It is played by the way she has gone, so the foot on the ground stays where it is.
  // [F] .6 s to get going (the recording only has her walking already), the turn first and then the walk.
  const W = moves && moves.walk, ON = W ? W.j.map(x => id[x]) : [], STAND = moves && moves.stand ? Object.fromEntries(moves.stand.j.map((x, i) => [x, moves.stand.q.slice(i * 4, i * 4 + 4)])) : null, START_W = .6;
  const clip = { q: ON.map(() => [0, 0, 0, 1]), hips: [0, 0, 0], feet: [[0, 0, 0], [0, 0, 0]], fq: [[0, 0, 0, 1], [0, 0, 0, 1]], toe: [0, 0], piv: [[0, 0, 0], [0, 0, 0]] };
  // Shorter steps (`r` < 1) are scaled about the point each foot turns over (`piv`, from the ankle), so that it stays on its spot.
  const sample = (ph, r) => {
    const n = W.n, x = (ph % 1 + 1) % 1 * n, i = x | 0, t = x - i, j = (i + 1) % n, L = ON.length, at = (a, k, m) => a[i * m + k] + (a[j * m + k] - a[i * m + k]) * t, quat = (a, o, m) => qMix(a.slice(i * m + o, i * m + o + 4), a.slice(j * m + o, j * m + o + 4), t);
    for (let k = 0; k < L; k++) clip.q[k] = quat(W.q, k * 4, L * 4);
    for (let k = 0; k < 3; k++) clip.hips[k] = at(W.hips, k, 3) * (k === 2 ? r : 1);
    for (let f = 0; f < 2; f++) { clip.piv[f] = W.piv ? [at(W.piv, f * 2, 4), 0, at(W.piv, f * 2 + 1, 4)] : [0, 0, 0]; const pv = clip.piv[f][2]; for (let k = 0; k < 3; k++) clip.feet[f][k] = k === 2 ? (at(W.feet, f * 3 + 2, 6) + pv) * r - pv : at(W.feet, f * 3 + k, 6); clip.fq[f] = quat(W.fq, f * 4, 8); clip.toe[f] = at(W.toe, f, 2); }
    return clip;
  };
  const pose = t => { if (!plan) return { ...root, v: 0 }; const m = t - plan.m0, s = plan.s(m); return { x: plan.x + plan.dx * s, z: plan.z + plan.dz * s, a: plan.a + plan.t1 * ease(t / plan.T1) + plan.t2 * ease((t - plan.n2) / plan.T2), v: plan.v(m) }; };
  const begin = first => { if (!stepping) { stepping = true; wait = .35; turnN = first; sinceLand = 9; } };
  // To a place (metres from where she began, axes of the world), facing `face` at the end. `back`: without turning round.
  // The path is planned in the next update, when the way she faces is known.
  let wish = null, segs = []; const go = (...to) => { if (plan || stepping || wish || segs.length) return false; wish = to; return true; };
  // Meeting (8) ------------------------------------------------------------------
  // [F] all of it, chosen with the player: the first time the player comes within 4 m on foot, she walks to the edge of the platform
  // on the side of the sea, away from the player (about 3 m, six steps), looks out for 2.5 s, then turns to the player if they are within 6 m.
  // [F] She stops on the way if the player is ahead of her within 1.4 m, or anywhere within .7 m: slowing down takes her about .6 m more. The two places are clear of the benches.
  const EDGES = [[-2.5, -1.9], [3.3, -1.8]]; // the second passes the pillar at x -3.9 of the station with .28 m to spare
  let meetS = 0, meetT = 0, meetTo = null, faced = false;
  // p: the player's feet, metres from where she began (world axes), or null when the player is not on foot at the station (riding, or in the story's pictures).
  const meet = (dt, p) => {
    if (!p) return meetS; const far = Math.hypot(p[0] - root.x, p[1] - root.z), busy = plan || stepping || wish || segs.length;
    if (meetS === 0) { meetTo = EDGES[p[0] > root.x ? 0 : 1]; if (far < 4 && go(...meetTo, Math.PI)) meetS = 1; }
    else if (meetS === 1) {
      const ahead = (p[0] - root.x) * (meetTo[0] - root.x) + (p[1] - root.z) * (meetTo[1] - root.z) > 0;
      if (plan && plan.walk && (far < .7 || far < 1.4 && ahead)) halt(); if (!busy) { if (!faced && Math.abs(wrap(yaw0 + root.a - Math.PI)) > .1) { faced = true; go(root.x, root.z, Math.PI); } else { meetS = 2; meetT = 0; } } // stopped short: she still turns to the sea
    }
    else if (meetS === 2) { meetT += dt; if (meetT > 2.5 && far < 6 && go(root.x, root.z, Math.atan2(p[0] - root.x, p[1] - root.z))) meetS = 3; }
    return meetS;
  };
  // Further than a step, forwards: turn on the spot, walk the recorded walk, then turn to `face`.
  const start = (x, z, face, back) => {
    const dx = x - root.x, dz = z - root.z, d = Math.hypot(dx, dz); if (!W || back || d < .3) return depart(x, z, face, back);
    const head = Math.atan2(dx, dz); segs = [() => walkTo(x, z), ...(face === undefined ? [] : [() => depart(x, z, face)])];
    if (Math.abs(wrap(head - yaw0 - root.a)) > .05) depart(root.x, root.z, head); else segs.shift()();
  };
  // Lands on a moment where one foot is on the ground and the other passes it, so that she can start and stop with her feet together:
  // the steps are made a little shorter (at most 10 % longer) to make a whole number of them.
  const walkTo = (x, z, D) => {
    const dx = x - root.x, dz = z - root.z, d = Math.hypot(dx, dz), m = Math.max(1, Math.ceil(2 * d / W.stride - .1)), sp = 2 * d / m, r = sp / W.stride, P = Math.min(sp / W.T, d / ((START_W + ENDS) / 2)), { far, s, v } = profile(P, d, START_W);
    plan = { x: root.x, z: root.z, a: root.a, dx: dx / d, dz: dz / d, s, v, m0: 0, t1: 0, T1: 1, t2: 0, T2: 1, n2: 0, end: far, sign: 1, walk: { sp, r, ph0: W.mid[0], far, age: 0, h: root.a + wrap(Math.atan2(dx, dz) - yaw0 - root.a) } }; planT = 0;
    const h = plan.walk.h, st = sample(W.mid[0], r), a = yaw0 + h, c = Math.cos(a), sn = Math.sin(a); feet.forEach((f, i) => { const ux = f.p[0] - root.x, uz = f.p[1] - root.z; f.yo = wrap(f.p[2] - h - yawOf(st.fq[i])); const pv = st.piv[i], tw = qRot(qVec(0, f.yo, 0), pv); f.off = [ux * c - uz * sn - st.feet[i][0] - pv[0] + tw[0], 0, uz * c + ux * sn - st.feet[i][2] - pv[2] + tw[2]]; f.o = 1; });
    shift('away', [0, 0], 0);
  };
  const yawOf = q => { const v = qRot(q, [0, 0, 1]); return Math.atan2(v[0], v[2]); };
  // Stopping on the way: at the next such moment that is at least as far as she needs to slow down.
  const stopWalk = () => {
    stopping = false; segs = []; if (plan.end - planT < ENDS) return; // already slowing down
    const k = plan.walk, p = pose(planT), v0 = Math.max(p.v, .05), ph = k.ph0 + plan.s(planT) / k.sp, need = v0 * ENDS / 2; let D = 9;
    for (const mu of W.mid) { let a = ((mu - ph) % 1 + 1) % 1; while (a * k.sp < need) a += 1; D = Math.min(D, a * k.sp); }
    // [F] Never quicker than .45 s nor slower than 1.6 s; the speed goes down smoothly from what it was.
    const E = clamp(2 * D / v0, .45, 1.6), al = p.v * E / D, b = 3 - 2 * al, c = al - 2, x = p.x + plan.dx * D, z = p.z + plan.dz * D;
    plan = { x: p.x, z: p.z, a: p.a, dx: plan.dx, dz: plan.dz, s: m => { const u = clamp(m / E); return D * u * (al + u * (b + u * c)); }, v: m => m >= E ? 0 : D / E * (al + clamp(m / E) * (2 * b + 3 * c * clamp(m / E))), m0: 0, t1: 0, T1: 1, t2: 0, T2: 1, n2: 0, end: E, sign: 1, walk: { ...k, ph0: ph, far: E, age: k.age + planT } }; planT = 0;
  };
  const depart = (x, z, face, back) => {
    const dx = x - root.x, dz = z - root.z, d = Math.hypot(dx, dz), t1 = d > .02 && !back ? wrap(Math.atan2(dx, dz) - yaw0 - root.a) : 0, t2 = face === undefined ? 0 : wrap(face - yaw0 - root.a - t1), T1 = Math.max(.7, Math.abs(t1) / DEG / 60), T2 = Math.max(.7, Math.abs(t2) / DEG / 60);
    const P = Math.min(back ? .45 : PACE, d / ((START + ENDS) / 2)), m0 = .3 + (Math.abs(t1) > .05 ? T1 * .8 : 0), { far, s, v } = profile(P, d, START);
    plan = { x: root.x, z: root.z, a: root.a, dx: dx / (d || 1), dz: dz / (d || 1), s, v, m0, t1, T1, t2, T2, n2: d > .02 ? m0 + far - .5 : .3, end: 0, sign: back ? -1 : 1 }; plan.end = Math.max(t1 ? T1 : 0, d > .02 ? m0 + far : 0, t2 ? plan.n2 + T2 : 0); planT = 0;
    begin((t1 || t2) > 0 ? 0 : 1); if (Math.abs(t1) > .2) shift('away', [0, 0], clamp(t1 / DEG, -30, 30));
  };
  let stopping = false; const halt = () => { stopping = !!plan; segs = []; }; // stops on the way, once the foot in the air is down, within the same .86 s
  const brake = () => {
    const p = pose(planT), v0 = p.v; stopping = !!plan && v0 < .02; if (!plan || stopping) return; const dx = plan.dx, dz = plan.dz;
    plan = { x: p.x, z: p.z, a: p.a, dx, dz, s: m => v0 * ENDS * (clamp(m / ENDS) - sum(m / ENDS)), v: m => m >= ENDS ? 0 : v0 * (1 - ease(m / ENDS)), m0: 0, t1: 0, T1: 1, t2: 0, T2: 1, n2: 0, end: ENDS, sign: plan.sign }; planT = 0;
  };
  const walk = dt => {
    if (stopping && plan && plan.walk) stopWalk();
    if (plan) { planT += dt; Object.assign(root, pose(planT)); if (planT >= plan.end) { root.v = 0; if (plan.walk) for (const f of feet) { f.u = 1; f.tip = 0; } plan = null; } }
    sinceLand += dt; let swinging = feet.find(f => f.u < 1); wait -= dt; if (stopping && !swinging) brake();
    if (stepping && !swinging && wait <= 0) {
      for (let i = 0; i < 2 && !swinging; i++) {
        const f = feet[turnN], soon = pose(planT + SWING * STEP_T); stepT = soon.v > .12 ? STEP_T : .55; const q = spot(pose(planT + (SWING + AHEAD) * stepT), f.k); turnN ^= 1;
        if (Math.hypot(q[0] - f.p[0], q[1] - f.p[1]) > .008 || Math.abs(q[2] - f.p[2]) > .02) { f.from = f.p; f.to = q; f.u = 0; f.len = SWING * stepT; f.tip0 = f.tip; f.far = Math.hypot(q[0] - f.p[0], q[1] - f.p[1]); f.tip1 = plan && plan.sign > 0 ? tipAt(-pose(planT + f.len).v * AHEAD * stepT) : 0; swinging = f; }
      }
      if (!swinging && !plan) { stepping = false; load0 = out.load; load1 = .5 + side * .08; loadT = 0; shiftAt = T + 10 + 20 * R(); }
      if (!swinging && plan) wait = .05;
    }
    for (const f of feet) if (f.u < 1) {
      f.u = Math.min(1, f.u + dt / f.len); const e = mix(jerk(f.u), ease(f.u), .6), b = Math.sin(Math.PI * f.u), k = f.k * b * .05 * clamp(f.far / .5), c = Math.cos(root.a), s = Math.sin(root.a); f.p = f.from.map((x, i) => mix(x, f.to[i], e)); f.out = [c * k, -s * k]; f.up = b * b * mix(.018, .04, clamp(f.far / .9));
      f.tip = f.tip0 * (1 - ease((f.u - .12) / .5)) + f.tip1 * ease((f.u - .45) / .5); if (f.u >= 1) { f.p = f.to; f.up = 0; f.out = null; sinceLand = 0; wait = (1 - SWING) * stepT; }
    } else { const a = f.p[2], d = (root.x - f.p[0]) * Math.sin(a) + (root.z - f.p[1]) * Math.cos(a) + AZ; f.tip = !plan || plan.sign > 0 ? tipAt(d) : 0; }
  };
  // Angle of a foot on the ground by how far the body is past it: toes up when it lands, heel up before it leaves. [M] 19 degrees at the ankle; [F] the rest, chosen so that the leg always reaches.
  const tipAt = d => d > 0 ? .98 * ease((d - .04) / .34) : -.28 * ease((-d - .14) / .13);

  // Small things she does while she waits (10) -------------------------------------------------------
  // [V] 4 to 5 s each, back to the plain stance after it. [F] 8 to 22 s between them, which one when, and where exactly the hands go.
  // Hands: where the wrist is, where the fingers point, where the palm looks, where the elbow points, how the way there bows; in the axes of the chest or the head. Written for the left hand, mirrored for the right.
  const HOLD_IN = { at: [.030, .775, .168], f: [-.50, -.80, .22], p: [-.25, -.1, -1], el: [1, .1, -.5], on: 'upperChest', curl: .8, way: [.05, .02, .07] };
  const ACTS = {
    clasp: { len: 4.8, left: HOLD_IN, right: { ...HOLD_IN, at: [.022, .785, .192], f: [-.55, -.76, .05] } },
    hair: { len: 4.6, one: { at: [.152, 1.070, .040], f: [-.16, 1, .10], p: [-1, .05, -.25], el: [.5, -1, -.1], on: 'head', curl: .9, way: [-.04, 0, .12] } },
    // The hat sits askew: its brim is 33 cm out, at the height of her eyes on her left and above her head on her right. One hand on the low side, just past the crown.
    brim: { len: 3.2, left: { at: [.150, 1.215, .105], f: [-.25, 1, .15], p: [-.7, .1, -.6], el: [.45, -1, .35], on: 'head', curl: 1.3, way: [.02, 0, .10] } },
    twist: { len: 4.5 },
  };
  // [F] Off for now (2026-12-20): raised hands looked odd, and she held her hat with no wind to need it. act() still plays one on request.
  const FIDGETS = false;
  let act = null, actT = 0, actAt = 9 + 6 * R(), lastAct = '', brimAt = -99, armLag = 0;
  const doAct = (name, hand = 'right') => { if (stepping || plan || segs.length || act) return false; act = { ...ACTS[name], name, hand }; if (act.one) act[hand] = act.one; actT = 0; lastAct = name; if (name === 'brim') brimAt = T; out.act = name; return true; };

  // Hair (8) ------------------------------------------------------------------------------
  // [M] a strand of 18 cm swings 1.48 times a second and keeps 35 % of its swing each time. [D] other lengths go with 1 / sqrt(length), and a long strand bends like a hanging rope: shapes J0(2.405 sqrt x) and J0(5.520 sqrt x), the second 2.295 times as fast.
  // [F] how far the wind pushes it (`blow`, radians at 3.6 m/s) and how far it may go.
  const J1 = x => { let s = 0, t = x / 2; for (let k = 0; k < 14; k++) { s += t; t *= -x * x / 4 / ((k + 1) * (k + 2)); } return s; }, slope = (k, x) => k * J1(k * Math.sqrt(x)) / (2 * Math.sqrt(x)), ZETA = 1.06 / Math.hypot(6.28319, 1.06);
  const chain = (names, len, blow, most) => {
    const ix = names.map(x => id[x]), L = len * FIG_SCALE, w = 6.28319 * 1.48 * Math.sqrt(.18 / L); let d = 0;
    const at = ix.map((i, k) => { if (k) d += Math.hypot(...step[i]); return Math.max(.03, 1 - d / len); });
    return { ix, L, w, blow, most, a: at.map(x => slope(2.405, x)), b: at.map(x => slope(5.52, x) * .25), tip: [rest[ix[0]][0], rest[ix[0]][1] - len, rest[ix[0]][2] - (len > .5 ? .25 : 0)], r: [0, 0], v: [0, 0], r2: [0, 0], v2: [0, 0], p: null, pv: null, ph: R() * 6.28 };
  };
  const braid = k => [1, 2, 3, 4, 5, 6].map(i => `Hair${i}_0${k}`), lock = k => [`Hair1_0${k}`, `Hair2_0${k}`];
  const hair = out.hair = [chain(braid(5), .68, .075, .24), chain(braid(6), .68, .075, .24), chain(lock(7), .22, .07, .22), chain(lock(8), .22, .07, .22), ...[1, 2, 3, 4].map(k => chain(lock(k), .085, .03, .10))], headTo = v => { const p = qRot(rw[id.head], v.map((x, k) => x - rest[id.head][k])); return p.map((x, k) => x + pw[id.head][k]); };

  // Skirt (8) -------------------------------------------------------------------------------
  // No measurement exists. The springs are those the author of the figure set for the panels of this dress: stiffness .75, drag 0, no weight of their own,
  // 60 steps a second, six panels round the hem. In the file they hold hardly any cloth, so here each one leads its sixth of the skirt.
  // [F] the push of the wind (`PUSH`) and the furthest a panel may go, 9 degrees: the skirt sways and never lifts.
  const STIFF = .75, DRAG = 0, PANEL = .128, PUSH = .20, MOST = .157, panels = out.skirt = [32, 90, 152, -152, -90, -32].map(a => ({ a: a * DEG, d: [0, 0], o: [0, 0], ph: R() * 6.28 }));
  let left = 0, ribbon = 0, hipV = null; const hipA = [0, 0];

  // Puts every joint where it belongs, parents first.
  const solve = () => { for (let i = 0; i < n; i++) { const u = up[i]; if (u < 0) { rw[i] = rot[i]; pw[i] = [...rest[i]]; continue; } const s = move[i] ? step[i].map((x, k) => x + move[i][k]) : step[i], p = qRot(rw[u], s); rw[i] = qMul(rw[u], rot[i]); for (let k = 0; k < 3; k++) pw[i][k] = pw[u][k] + p[k]; } };
  const legs = [['left', 1], ['right', -1]].map(([s]) => { const h = id[s + 'UpperLeg'], k = id[s + 'LowerLeg'], f = id[s + 'Foot']; return { h, k, f, t: s + 'Toes', a: Math.hypot(...step[k]), b: Math.hypot(...step[f]) }; });
  const set = (name, x, y, z) => { rot[id[name]] = qVec(x, y, z); };
  // [V] the arms a little away from the body, the wrists bent so that the hands point outwards. The model comes with its arms stretched out.
  const ARMS = [['left', 1], ['right', -1]].map(([s, k]) => ({ s, k, u: id[s + 'UpperArm'], l: id[s + 'LowerArm'], h: id[s + 'Hand'], a: Math.hypot(...step[id[s + 'LowerArm']]), b: Math.hypot(...step[id[s + 'Hand']]), curl: 1, now: 0 }));
  const fingers = (s, k, c) => { for (const [f, a] of [['Index', .13], ['Middle', .20], ['Ring', .25], ['Little', .22]]) { set(s + f + 'Proximal', 0, 0, -a * k * c); set(s + f + 'Intermediate', 0, 0, -a * 1.4 * k * c); set(s + f + 'Distal', 0, 0, -a * .8 * k * c); } };

  // wind 0 to 1, blowing towards +x of the world. you: where the player's eyes are, seen from the figure's feet (world axes), or null. yaw: 0 faces +z.
  const update = (dt, wind, you, yaw) => {
    dt = clamp(dt, 0, .1); T += dt; yaw0 = yaw; if (wish) { start(...wish); wish = null; } const a0 = root.a, rx = root.x, rz = root.z; walk(dt); if (!plan && !stepping && segs.length) segs.shift()(); const turned = root.a - a0; yaw += root.a;
    // How much of the recorded walk is in her now: none when she stands, all of it once she is under way.
    let wc = 0; if (plan && plan.walk) { const k = plan.walk, ph = k.ph0 + plan.s(planT) / k.sp; sample(ph, k.r); wc = Math.min(ease((k.age + planT) / .3), ease((k.far - planT) / .35));
      // Where each foot is, flat on the ground, for when she stands again. Her feet stand a little apart from where the recording has them:
      // each foot makes up the difference while it is in the air (its ball off the ground, not only the heel), never on the ground.
      // The way it points is made up the same way, turning it about the point it rests on (`piv`), not about the ankle.
      // The steps are laid along the way she goes, which may be a few degrees off the way she faces (she does not turn on the spot for less than 3).
      const a = yaw0 + k.h, c = Math.cos(a), s = Math.sin(a);
      feet.forEach((f, i) => { const v = clip.feet[i], ball = v[1] + qRot(clip.fq[i], [0, TOE - AY, BALL])[1]; f.o = Math.max(0, f.o - dt / .3 * clamp((ball - TOE - .008) / .012)); const o = ease(f.o), pv = clip.piv[i], tw = qRot(qVec(0, f.yo * o, 0), pv), x = v[0] + f.off[0] * o + pv[0] - tw[0], z = v[2] + f.off[2] * o + pv[2] - tw[2]; f.p = [root.x + c * x + s * z, root.z + c * z - s * x, k.h + yawOf(clip.fq[i]) + f.yo * o]; f.tip = 0; f.u = 1; f.out = null; f.oo = o; }); }
    const cy = Math.cos(yaw), sy = Math.sin(yaw), S = FIG_SCALE, local = v => [v[0] * cy - v[2] * sy, v[1], v[2] * cy + v[0] * sy];

    // Where the player is, in degrees from straight ahead.
    let aim = null; if (you) { const q = local([you[0] - root.x, you[1], you[2] - root.z]), d = [q[0], q[1] - 1.2 * S, q[2]], far = Math.hypot(d[0], d[2]), a = Math.atan2(d[0], d[2]) / DEG, lim = seen ? 6 : 0; seen = far < REACH + lim * .1 && Math.abs(a) < SIDE + lim; if (seen) aim = [a, clamp(Math.atan2(d[1], far) / DEG, -35, 35)]; } else seen = false;
    const smiling = smileT < smileLen;
    if (out.look === 'you' && !aim) shift('away', [0, 0]); else if (T > lookEnd) {
      if (out.look === 'away' && aim) { shift('you', aim); const far = Math.hypot(you[0] - root.x, you[2] - root.z); if (!known && far < 3) { known = true; asked = 'small'; } else if (known && far < 3 && T - tilted > 20 && R() < .35) { tilted = T; tiltT = -.3; tiltTo = R() < .5 ? -1 : 1; } } else shift('away', aim || [0, 0]);
    }
    shiftT += dt; const to = out.look === 'you' ? aim : aside, e = jerk(shiftT / eyeDur), h = jerk((shiftT - .063) / headDur);
    for (let k = 0; k < 2; k++) { goal[k] = to[k]; gaze[k] = mix(g0[k], goal[k], e); head[k] = mix(h0[k], headFor(goal[k]), h); out.eye[k] = gaze[k] - head[k]; }

    blinkT += dt; if (T > blinkAt) blink();
    // [M] an answer comes .7 s after she has seen you. She keeps looking until the smile is over, and does not blink while it comes and goes.
    if (asked && (!aim || out.look === 'you' && shiftT > .7)) { smileLen = asked === 'big' ? BIG : SMALL; out.smile = asked; asked = ''; smileT = 0; lookEnd = Math.max(lookEnd, T + smileLen + .25); blinkAt = Math.max(blinkAt, T + smileLen + .2); }
    smileT += dt; const m = mouth(smileT), big = arcs(smileT); if (smileT >= smileLen) out.smile = ''; out.blush = .5 * m + .15 * big;
    weights.mouthSmile = .6 * m; weights.mouthShut = -.5 * m + .02 * big; weights.eyeSoft = .25 * m * (1 - big); weights.browSmile = .3 * m * (1 - big); weights.eyeSmile = big; weights.browJoy = .6 * big; weights.close = lid(blinkT) * (1 - .1 * m) * (1 - big);

    breathT += dt / breathLen; if (breathT >= 1) { breathT %= 1; breathLen = 60 / 16.7 * clamp(1 + .08 * bell(R), .8, 1.2); }
    const b = out.breath = inhale(breathT);

    // Standing. Millimetres; the pressure, then the body above it.
    for (const [k, a] of [[1, sway[0]], [0, sway[1]]]) { let p = 0, c = 0; for (const [A, w, o, g] of a) { const v = A * Math.sin(w * T + o); p += v; c += v * g; } out.cop[k] = p; out.com[k] = c; }
    loadT += dt; if (T > shiftAt && !stepping && !plan) { shiftAt = T + 12 + 36 * R(); load0 = out.load; side = -side; load1 = .5 + side * (.10 + .22 * R()); loadT = 0; out.shifts++; if (!act && R() < .5) { lead = -lead; begin(side > 0 ? 1 : 0); } }
    if (stepping) { const sw = feet.findIndex(f => f.u < 1), to = sw === 0 || sw < 0 && turnN === 0 ? 0 : 1, w = 11; loadV += dt * (w * w * (to - out.load) - 2 * w * loadV); out.load += dt * loadV; } else { out.load = mix(load0, load1, jerk(loadT / 1.4)); loadV = 0; }
    busy += ((stepping ? 1 : 0) - busy) * (1 - Math.exp(-dt / .15)); const L = out.load, lean = (L - .5) / .3, q = clamp(root.v / PACE), leanX = out.com[0] / 1000 / COM_H * (1 - q), leanZ = out.com[1] / 1000 / COM_H * (1 - q), hip = rest[id.hips][1];
    // Where each ankle is, in her own axes.
    for (const f of feet) { const g = f.tip > 0 ? BALL : HEEL, sn = Math.sin(f.tip), c = Math.cos(f.tip), h = f.tip > 0 ? TOE : 0, z = g + (AY - h) * sn - g * c, y = h + (AY - h) * c + g * sn, o = f.out || [0, 0], w = local([f.p[0] + o[0] + Math.sin(yaw0 + f.p[2]) * z - root.x, 0, f.p[1] + o[1] + Math.cos(yaw0 + f.p[2]) * z - root.z]); f.at = [w[0] / S, (y + f.up) / S, w[2] / S]; f.turn = f.p[2] - root.a; f.q = null; }
    if (plan && plan.walk) feet.forEach((f, i) => { f.at[1] = (AY + (clip.feet[i][1] - AY) * Math.min(ease((plan.walk.age + planT) / .1), ease((plan.walk.far - planT) / .35))) / S; const o = f.oo; f.q = qMix(qMul(qVec(0, f.turn, 0), qVec(f.tip, 0, 0)), qMul(qVec(0, f.yo * o + wrap(plan.walk.h - root.a), 0), clip.fq[i]), wc); f.toe = mix(-Math.max(0, f.tip), clip.toe[i], wc); });
    // [M] hips and shoulders turn against each other, [V] the upper body .07 to .1 s late.
    const split = clamp((feet[0].at[2] - feet[1].at[2]) * S / .58, -1.2, 1.2) * q * (plan ? plan.sign : 1); stride += (split - stride) * (1 - Math.exp(-dt / .085)); beat += ((sinceLand < STEP_T * 1.1 ? Math.cos(6.28319 * sinceLand / STEP_T) : 0) - beat) * (1 - Math.exp(-dt / .05)); // lowest just after a foot lands
    // Small things: how far into the current one she is, and which comes next.
    actT += dt; if (act && actT > act.len) { act = null; out.act = ''; actAt = T + 8 + 14 * R(); } if (act && plan && !act.off && actT < act.len - .8) { act.off = actT; act.len = actT + .8; } // lets go when she sets out, from wherever the hands are
    if (FIDGETS && !act && !stepping && !plan && T > actAt && !smiling && !asked) { const gust = wind > .62; if (gust && T - brimAt > 45) doAct('brim', 'left'); else { const l = ['clasp', 'twist', ...(wind > .3 ? ['hair', 'hair'] : []), 'clasp'].filter(x => x !== lastAct); doAct(l[R() * l.length | 0], local([1, 0, 0])[0] > 0 ? 'right' : 'left'); if (act.name === 'hair') shift('away', [0, 0], local([0, 0, -1])[0] > 0 ? 40 : -40); /* towards the sea */ } }
    const inAct = act ? jerk((act.off || actT) / .8) * (1 - jerk((actT - act.len + .8) / .8)) : 0, spin = act && act.name === 'twist' ? .16 * inAct * Math.sin(6.28319 * actT / 1.5) : 0; armLag += (spin - armLag) * (1 - Math.exp(-dt / .12));
    tiltT += dt; const lie = tilt(tiltT) * tiltTo * TILT * DEG;
    const bx = L * feet[0].at[0] + (1 - L) * feet[1].at[0], low = q * (2 - q) * (.027 + .023 * beat) + .016 * busy * Math.abs(L - .5) * (1 - q);
    move[id.hips] = [bx * (1 - .25 * busy) + leanX * hip, (-.0055 - .0015 * Math.abs(lean) - low / S), leanZ * hip];
    set('hips', leanZ, -.105 * split + spin * .45, -leanX + .042 * lean * (1 - .35 * q)); set('spine', .03 * q, .08 * stride + spin * .3, -.030 * lean); set('chest', 0, .085 * stride + spin * .3, -.022 * lean); const face = -.06 * stride - spin * .8;
    // Head and eyes. The head turns at two joints. The eyes of this model may turn 8 degrees inwards, 12 outwards and 10 up and down: 35 degrees of looking [F] fill that.
    const hy = head[0] * DEG, hp = head[1] * DEG; set('neck', -hp * .4, hy * .4 + face * .5, .012 * lean + lie * .4); set('head', -hp * .6 + .11 * big - .012 * q * beat, hy * .6 + face * .5, .010 * lean + lie * .6);
    const ex = clamp(out.eye[0] / 35, -1, 1), ey = clamp(out.eye[1] / 35, -1, 1); set('leftEye', -ey * 10 * DEG, ex * (ex > 0 ? 12 : 8) * DEG, 0); set('rightEye', -ey * 10 * DEG, ex * (ex > 0 ? 8 : 12) * DEG, 0);
    for (const { s, k, curl } of ARMS) { const w = stride * k * .21 - armLag * .5 * k; if (STAND) { for (const j of ['Shoulder', 'LowerArm', 'Hand']) rot[id[s + j]] = STAND[s + j]; rot[id[s + 'UpperArm']] = qMul(qVec(w, 0, 0), STAND[s + 'UpperArm']); } else { rot[id[s + 'UpperArm']] = qMul(qVec(.05 + w, 0, 0), qVec(0, 0, -1.20 * k)); set(s + 'LowerArm', 0, (-.20 - .5 * Math.max(0, -w)) * k, -.02 * k); set(s + 'Hand', 0, 0, .42 * k); } fingers(s, k, curl); }
    // The recorded walk over the body; the head still looks where she wants to.
    if (wc > 0) { for (let k = 0; k < 3; k++) move[id.hips][k] = mix(move[id.hips][k], clip.hips[k] / S - rest[id.hips][k], wc); ON.forEach((j, k) => { rot[j] = j === id.neck || j === id.head ? qMul(qMix([0, 0, 0, 1], clip.q[k], wc), rot[j]) : qMix(rot[j], clip.q[k], wc); }); }
    solve();
    // Legs: the feet stay where they are, the knees take up the rest.
    out.short = 0;
    // The hips come down, softly, as far as the longer reach of the two legs asks for.
    const down = legs.reduce((s, g, i) => { const A = feet[i].at, P = pw[g.h], l = (g.a + g.b) * .999, r = Math.hypot(A[0] - P[0], A[2] - P[2]), need = P[1] - A[1] - Math.sqrt(Math.max(0, l * l - r * r)); return s + .004 * Math.log1p(Math.exp(Math.min(50, need / .004))); }, 0); move[id.hips][1] -= down; for (const p of pw) p[1] -= down;
    for (const [i, g] of legs.entries()) {
      const ft = feet[i], half = ft.turn * .5, ahead = [Math.sin(half), 0, Math.cos(half)], P = pw[g.h], A = ft.at, d = A.map((x, k) => x - P[k]), far = Math.hypot(...d), l = Math.min(far, (g.a + g.b) * .9999), u = norm(d), c = clamp((g.a * g.a + l * l - g.b * g.b) / (2 * g.a * l), -1, 1), f = ahead.map((x, k) => x - u[k] * dot3(ahead, u)), F = norm(f), q = Math.sqrt(1 - c * c), K = u.map((x, k) => x * g.a * c + F[k] * g.a * q);
      const a = qArc(step[g.k], K), e2 = qArc(step[g.f], u.map((x, k) => x * l - K[k])); rot[g.h] = qMul(qInv(rw[up[g.h]]), a); rot[g.k] = qMul(qInv(a), e2); rot[g.f] = qMul(qInv(e2), ft.q || qMul(qVec(0, ft.turn, 0), qVec(ft.tip, 0, 0))); set(g.t, ft.q ? ft.toe : -Math.max(0, ft.tip), 0, 0); out.short = Math.max(out.short, (far - l) * S);
    }
    solve();
    // Hands that have somewhere to be: the elbow is worked out from the shoulder and the wrist. [V] the hand follows the arm a little later.
    for (const A of ARMS) {
      const h = act && act[A.s]; if (h) A.to = h; A.now = h ? inAct : 0; A.curl = mix(1, A.to ? A.to.curl : 1, A.now); if (A.now < 1e-4) continue;
      const m = v => [v[0] * A.k, v[1], v[2]], o = id[A.to.on], Q = rw[o], dir = v => qRot(Q, m(v)), P = pw[A.u], s = A.now, bow = Math.sin(Math.PI * s), way = qRot(rw[id.upperChest], m(A.to.way)), goal = qRot(Q, m(A.to.at).map((x, k) => x - rest[o][k])), W0 = pw[A.h], was = pw[A.l].map((x, k) => x - P[k]);
      // The wrist goes from where it hangs to its place on a bow in front of the body, so the arm is never flung sideways.
      const d = W0.map((x, k) => mix(x, goal[k] + pw[o][k], s) + way[k] * bow - P[k]), l = clamp(Math.hypot(...d), .05, (A.a + A.b) * .999), u = norm(d), c = clamp((A.a * A.a + l * l - A.b * A.b) / (2 * A.a * l), -1, 1), u0 = norm(W0.map((x, k) => x - P[k])), e0 = norm(was.map((x, k) => x - u0[k] * dot3(was, u0))), e1 = norm(dir(A.to.el)), e = e0.map((x, k) => mix(x, e1[k], s)), E = norm(e.map((x, k) => x - u[k] * dot3(e, u))), K = u.map((x, k) => x * A.a * c + E[k] * A.a * Math.sqrt(1 - c * c));
      const X = [A.k, 0, 0], B = [0, 0, -1], q1 = qPair(X, B, K, E), q2 = qPair(X, B, u.map((x, k) => x * l - K[k]), E), q3 = qPair(X, [0, -1, 0], dir(A.to.f), dir(A.to.p)), early = jerk(clamp(s * 2.5)), late = jerk(clamp(s * 1.15 - .15));
      rot[A.u] = qMix(rot[A.u], qMul(qInv(rw[up[A.u]]), q1), early); rot[A.l] = qMix(rot[A.l], qMul(qInv(q1), q2), early); rot[A.h] = qMix(rot[A.h], qMul(qInv(q2), q3), late);
    }

    // Wind in her own axes. [F] 15 % unrest on top of the slow gusts, about what a gust factor of 1.5 asks for.
    const U = out.speed = windSpeed(wind), go_ = dt > 0 ? [(root.x - rx) / dt, (root.z - rz) / dt] : [0, 0], air = local([.99 * U - go_[0], 0, .14 * U - go_[1]]), gust = Math.hypot(air[0], air[2]), dir = air.map(x => x / gust), ct = Math.cos(turned), st_ = Math.sin(turned), rough = p => 1 + .15 * (.6 * Math.sin(T * 3.9 + p) + .5 * Math.sin(T * 6.7 + p * 1.9) + .4 * Math.sin(T * 10.3 + p * 2.7));
    if (hipV && dt > 0) for (let k = 0; k < 2; k++) hipA[k] += ((go_[k] - hipV[k]) / dt - hipA[k]) * (1 - Math.exp(-dt / .05)); hipV = go_;
    const N = Math.max(1, Math.ceil(dt / .009)), h1_ = dt / N;
    for (const c of hair) {
      const l_ = headTo(c.tip).map(x => x * S), p = [cy * l_[0] + sy * l_[2] + root.x, 0, cy * l_[2] - sy * l_[0] + root.z]; let ax = 0, az = 0; if (c.p && dt > 0) { const vx = (p[0] - c.p[0]) / dt, vz = (p[2] - c.p[2]) / dt; if (c.pv) { const a = local([(vx - c.pv[0]) / dt, 0, (vz - c.pv[1]) / dt]); ax = a[0]; az = a[2]; } c.pv = [vx, vz]; } c.p = p;
      if (turned) for (const w of [c.r, c.v, c.r2, c.v2]) { const x = w[0], z = w[1]; w[0] = ct * x - st_ * z; w[1] = ct * z + st_ * x; } // what swings keeps its direction while she turns
      const q = (gust / 3.6) ** 2 * rough(c.ph) * c.blow * c.L, W2 = c.w * 2.295;
      for (let i = 0; i < N; i++) for (const [k, a, f] of [[0, ax, dir[0] * q], [1, az, dir[2] * q]]) {
        c.v[k] += h1_ * (c.w * c.w * (f - c.r[k]) - 2 * ZETA * c.w * c.v[k] - a); c.r[k] += h1_ * c.v[k];
        c.v2[k] += h1_ * (W2 * W2 * ((rough(c.ph + 2 + k) - 1) * f * .8 - c.r2[k]) - 2 * ZETA * W2 * c.v2[k] + a * .3); c.r2[k] += h1_ * c.v2[k];
      }
      const tx = c.r[0] / c.L, tz = c.r[1] / c.L, l = Math.hypot(tx, tz), k = l > 1e-6 ? c.most * Math.tanh(l / c.most) / l : 1, zz = tz > 0 && c.L > .5 ? tz * .4 : tz; // the long braids hang behind her back: less room towards it
      for (let i = 0; i < c.ix.length; i++) { const j = c.ix[i], x = tx * k * c.a[i] + c.r2[0] / c.L * c.b[i], z = zz * k * c.a[i] + c.r2[1] / c.L * c.b[i]; rot[j] = qMul(qMul(qInv(rw[up[j]]), qVec(-z, 0, x)), rw[id.head]); rw[j] = qMul(rw[up[j]], rot[j]); }
    }
    solve();

    // Skirt, in steps of 1/60 s because the author's numbers are meant for that. World axes, angle of each panel from its rest.
    left = Math.min(left + dt, .1); const st = 1 / 60;
    while (left >= st) {
      left -= st;
      for (const p of panels) { const face = .8 + .2 * Math.cos(p.a + yaw - Math.PI / 2), un = U * rough(p.ph + T * .7) * face; for (let k = 0; k < 2; k++) { const v = (p.d[k] - p.o[k]) / st, w = (k ? .14 : .99) * un - go_[k], push = PUSH * (w - v) * Math.abs(w - v) * st * st, q = p.d[k] + (p.d[k] - p.o[k]) * (1 - DRAG) - STIFF * st * p.d[k] / PANEL + push - hipA[k] * st * st; p.o[k] = p.d[k]; p.d[k] = q; } }
    }
    // [M] a paper flag flaps at f = .23 (slow kind) to .55 (quick kind) x wind / length: the slow kind, ribbons of 22 cm. [F] how wide, see the shader.
    ribbon += dt * 6.28319 * .23 * U / .22; if (ribbon > 6283.19) ribbon -= 6283.185307; out.ribbon = .23 * U / .22;

    // Out: three rows for each joint, already turned, scaled and standing on the sole.
    const mm = .001 / S, chest = [0, 4 * b * mm, 4 * b * mm], belly = [0, 0, 2.3 * b * mm];
    puff[id.upperChest] = puff[id.chest] = chest; puff[id.spine] = belly; for (const s of ['left', 'right']) for (const j of ['Shoulder', 'UpperArm', 'LowerArm', 'Hand']) puff[id[s + j]] = [0, 4 * b * mm, 0];
    for (let i = 0; i < n; i++) {
      const [x, y, z, w] = rw[i], u = puff[i] || puff[up[i]] && joints[i][0].includes('Bust') && chest || (/Thumb|Index|Middle|Ring|Little/.test(joints[i][0]) ? [0, 4 * b * mm, 0] : null), side = i === id.upperChest || i === id.chest ? 1 + 1.5 * b * mm / .085 : 1;
      const m = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]; m[0] *= side; m[3] *= side; m[6] *= side;
      const p = pw[i], q = rest[i], t = [0, 1, 2].map(k => p[k] + (u ? u[k] : 0) - m[k * 3] * q[0] - m[k * 3 + 1] * q[1] - m[k * 3 + 2] * q[2]), o = i * 12;
      for (let k = 0; k < 3; k++) { skin[o + k] = S * (cy * m[k] + sy * m[6 + k]); skin[o + 4 + k] = S * m[3 + k]; skin[o + 8 + k] = S * (cy * m[6 + k] - sy * m[k]); }
      skin[o + 3] = S * (cy * t[0] + sy * t[2]) + root.x; skin[o + 7] = S * t[1]; skin[o + 11] = S * (cy * t[2] - sy * t[0]) + root.z;
    }
    const o = n * 12; skin[o] = ribbon; skin[o + 1] = U; skin[o + 2] = cy; skin[o + 3] = sy;
    panels.forEach((p, i) => { const a = p.d.map(x => x / PANEL), l = Math.hypot(...a), k = l > 1e-6 ? MOST * Math.tanh(l / MOST) / l : 1; skin[o + 4 + i * 4] = a[0] * k; skin[o + 5 + i * 4] = a[1] * k; }); skin[o + 6] = out.blush; out.at[0] = root.x; out.at[1] = root.z; out.at[2] = yaw; out.pace = root.v; out.walking = stepping || !!plan || segs.length > 0;
    return out;
  };
  return { update, out, joint: name => pw[id[name]], turn: name => rw[id[name]], go, halt, meet, act: doAct, smile: (kind = 'small') => { asked = kind; known = true; }, tilt: (to = 1) => { tiltT = 0; tiltTo = to; tilted = T; } };
};
