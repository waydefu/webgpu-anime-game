// Named views of the seaside for tools/shot.mjs (PAGE=sea). Each one sets the camera and the state of the scene.
const look = (cam, from, to, fov, focus) => { const d = to.map((x, i) => x - from[i]), l = Math.hypot(...d); cam.set([...from, Math.atan2(d[0], -d[2]), Math.asin(d[1] / l), fov * Math.PI / 180, focus ?? l, 0]); };
const F = 6.22, D = 6.15, Z = -1.75, bench = [.95, D + .436, 1.58];
// The station with the train t metres past it, or the ride.
const spot = (world, t, o = {}) => Object.assign(world.state, { station: 0, train: t, speed: 0, door: 0, focus: [0, 6, 1], reach: 13, bag: bench, bagOn: true }, o);
const ride = world => spot(world, 70, { speed: 12, focus: [69, 7, Z], reach: 8, bag: [70 - 3, F + .475, Z - .86] });
const HERE = { her: [-4.6, D, 2.7, .25], focus: [-4.6, 6.8, 2.7], reach: 8 };
let fired = 0, meetAt = 0;
const cues = (t, w, list) => { if (!t) fired = 0; while (w.her && fired < list.length && t >= list[fired][0] && list[fired][1](w.her) !== false) fired++; }; // a cue she cannot take yet is tried again next frame
const near = (c, w, her, o, at, fov) => { const p = w.her ? w.her.out.at : [0, 0], x = her[0] + p[0], z = her[2] + p[1]; spot(w, 900, { her, focus: [x, 6.8, z], reach: 8 }); look(c, [x + o[0], D + o[1], z + o[2]], [x, D + at, z], fov); };
export const views = {
  photo: (c, w) => { spot(w, -4000, { reach: 11, focus: [0, 6.5, 2] }); look(c, [.1, 7.72, 7.4], [.5, 7.5, .2], 36, 6); },
  bag: (c, w) => { spot(w, -4000); look(c, [1.6, 7.5, 3.6], [.9, 6.8, 1.7], 40); },
  arrive: (c, w) => { spot(w, 4, { door: 1 }); look(c, [-3, 7.75, 3.6], [6, 7.6, 0], 60, 7); },
  yard: (c, w) => { spot(w, 4); look(c, [-1.2, 7.9, 12], [0, 7.6, 0], 60, 11); },
  over: (c, w) => { spot(w, 4); look(c, [-22, 15, 18], [4, 5, -6], 60, 25); },
  down: (c, w) => { spot(w, 60); look(c, [-2.6, 7.75, 2.8], [8, 7.2, -6], 60, 5); },
  sea: (c, w) => { spot(w, 900); look(c, [-3, 7.69, .5], [-2, 7.5, -8], 60, 6); },
  ride: (c, w) => { ride(w); look(c, [70 - 2.62, F + 1.17, Z + .74], [70 - 2.5, F + 1.12, Z - .8], 60, 6); },
  aisle: (c, w) => { ride(w); look(c, [70 - 5.1, F + 1.38, Z + .18], [75, F + 1.1, Z - 4.5], 52, 3); },
  // The train close up, t = 6.6 is where it stops. Then the grass of the yard.
  side: (c, w) => { spot(w, 6.6, { door: 0 }); look(c, [1.2, 7.75, 3.2], [5.2, 7.2, -.6], 62, 4); },
  door: (c, w) => { spot(w, 6.6, { door: .5 }); look(c, [5.0, 7.7, 1.9], [5.7, 7.2, -.6], 62, 2.4); },
  open: (c, w) => { spot(w, 6.6, { door: 1 }); look(c, [4.6, 7.7, 1.5], [5.8, 7.15, -.9], 62, 2.2); },
  cab: (c, w) => { spot(w, 6.6); look(c, [16.2, 7.7, 1.9], [11.6, 7.3, -1.6], 54, 5); },
  under: (c, w) => { spot(w, 6.6); look(c, [12, 6.2, -5.6], [5, 6.4, -2.6], 60, 6); },
  inside: (c, w) => { spot(w, 6.6, { door: 0, focus: [5.6, 7, Z], reach: 8, bagOn: false }); look(c, [4.1, F + 1.54, Z - .15], [5.9, F + 1.0, Z + 1.1], 64, 1.8); },
  seats: (c, w) => { spot(w, 6.6, { door: 0, focus: [5.6, 7, Z], reach: 8, bagOn: false }); look(c, [4.6, F + 1.54, Z + .25], [2.4, F + .7, Z - 1.0], 62, 2); },
  dome: (c, w) => { spot(w, 6.6); look(c, [-15.5, 10.6, 2.6], [-11.2, 8.1, -1.75], 44, 5); },
  join: (c, w) => { spot(w, 6.6); look(c, [-.2, 9.9, 2.6], [.42, 7.9, -1.75], 56, 5); },
  join2: (c, w) => { spot(w, 6.6); look(c, [1.4, 7.0, -5.2], [.4, 6.5, -1.75], 60, 4); },
  front: (c, w) => { spot(w, 6.6, { door: 0, focus: [9.6, 7, Z], reach: 8, bagOn: false }); look(c, [8.2, F + 1.5, Z], [12.5, F + 1.2, Z], 64, 2.5); },
  grass: (c, w) => { spot(w, 900, { focus: [2, 6.4, 7] }); look(c, [.6, 7.2, 10.2], [4.6, 6.6, 5.6], 50, 4); },
  grass2: (c, w) => { spot(w, 900, { focus: [-6, 6.4, 7] }); look(c, [-.4, 7.6, 9.8], [-7, 6.3, 7.4], 60, 5); },
  pine: (c, w) => { spot(w, 900, { focus: [12, 5, -7] }); look(c, [8, 7.4, -1.2], [12.6, 5.6, -8.4], 50, 8); },
  hill: (c, w) => { spot(w, 900, { focus: [14, 7, 9] }); look(c, [6, 7.8, 8], [24, 11, 24], 60, 12); },
  bells: (c, w) => { spot(w, 13, { speed: 4, bell: 1 }); look(c, [17, 7.7, 2.2], [25, 7, -1.5], 56, 8); },
  end: (c, w) => { spot(w, 900); look(c, [2.4, D + 1.6, 3.1], [-.3, D + 1.9, -2], 56, 9); },
  // The figure, with FIGURE set: face, whole, side, back, from afar.
  face: (c, w) => { spot(w, 900, HERE); look(c, [-4.35, D + 1.42, 3.75], [-4.6, D + 1.30, 2.7], 38); },
  whole: (c, w) => { spot(w, 900, HERE); look(c, [-3.9, D + 1.35, 5.4], [-4.6, D + .78, 2.7], 42); },
  profile: (c, w) => { spot(w, 900, HERE); look(c, [-2.2, D + 1.2, 2.5], [-4.6, D + .85, 2.7], 42); },
  behind: (c, w) => { spot(w, 900, HERE); look(c, [-5.5, D + 1.3, .25], [-4.6, D + .80, 2.7], 42); },
  mug: (c, w) => { spot(w, 900, HERE); look(c, [-4.44, D + 1.36, 3.42], [-4.6, D + 1.335, 2.7], 24); },
  strap: (c, w) => { spot(w, 900, HERE); look(c, [-4.45, D + 1.25, 3.25], [-4.53, D + 1.17, 2.75], 22); },
  // What she can do, still pictures: shot.mjs runs a second and a half before it takes one.
  ...Object.fromEntries([['clasp', 1.6], ['hair', 1.6], ['brim', 1.6], ['twist', 1.9]].flatMap(([n]) => [[n, [.7, 1.45, 2.3, .80, 40]], [n + 'Side', [2.4, 1.3, .3, .85, 42]]].map(([k, [x, y, z, at, f]]) => [k, (c, w) => { spot(w, 900, HERE); look(c, [-4.6 + x, D + y, 2.7 + z], [-4.6, D + at, 2.7], f); w.her?.act(n); }]))),
  hands: (c, w) => { spot(w, 900, HERE); look(c, [-4.25, D + 1.1, 3.75], [-4.55, D + .86, 2.85], 26); w.her?.act('clasp'); },
  small: (c, w) => { views.mug(c, w); w.her?.smile('small'); },
  big: (c, w) => { views.mug(c, w); w.her?.smile('big'); },
  // Films. `cues` fires each [second, what she does] once, as soon as she can; `near` keeps the camera at an offset from where she is. Film these one at a time: she stays where the last one left her.
  stride: (c, w, _, t = 0) => { near(c, w, [-4.6, D, 2.7, 1.57], [.5, 1.1, 3.0], .72, 38); cues(t, w, [[.5, m => m.go(4, 0)]]); },
  strideFront: (c, w, _, t = 0) => { near(c, w, [-4.6, D, 2.7, 1.57], [2.7, 1.2, .5], .76, 40); cues(t, w, [[.5, m => m.go(4, 0)]]); },
  strideBack: (c, w, _, t = 0) => { near(c, w, [-4.6, D, 2.7, 1.57], [-2.6, 1.4, .7], .76, 40); cues(t, w, [[.5, m => m.go(4, 0)]]); },
  acts: (c, w, _, t = 0) => { near(c, w, HERE.her, [.7, 1.45, 2.3], .8, 40); cues(t, w, [[.2, m => m.act('brim')], [3.8, m => m.act('hair')], [8.8, m => m.act('clasp')]]); },
  // For films, t = seconds: a smile, a tilt of the head, then there and back along the platform, then a small smile. The small things are off for now.
  demo: (c, w, _, t = 0) => {
    const her = [-4.6, D, 2.75, .2], cut = (...a) => near(c, w, her, ...a);
    if (t < 9) cut([.30, 1.47, 1.2], 1.36, 34); else if (t < 12.9) cut([.65, 1.45, 2.6], .82, 40); else if (t < 17.9) cut([.5, 1.15, 3.0], .74, 40); else if (t < 22.3) cut([2.7, 1.25, .6], .76, 42); else if (t < 28.3) cut([-2.5, 1.35, 1.6], .76, 42); else cut([.45, 1.4, 2.7], .8, 40);
    cues(t, w, [[4.6, m => m.smile('big')], [10, m => m.tilt(1)], [13, m => m.go(4.2, 0)], [22.5, m => m.go(0, 0, .2)], [31, m => m.smile('small')]]);
  },
  // For films: what the player sees on first coming near her (motion.js, Meeting). The player walks in from along the platform and stops.
  meet: (c, w, _, t = 0) => {
    const her = HERE.her, a = Math.min(1, t / 4.2), px = her[0] + 6 - 3.6 * a * a * (3 - 2 * a), pz = .7 + .5 * a, p = w.her ? w.her.out.at : [0, 0];
    spot(w, 900, { her, focus: [her[0] + p[0], 6.8, her[2] + p[1]], reach: 8 });
    if (w.her) w.her.meet(t ? t - meetAt : 0, [px - her[0], pz - her[2]]); meetAt = t;
    look(c, [px, D + 1.54, pz], [her[0] + p[0], D + 1.15, her[2] + p[1]], 50);
  },
  train: (c, w) => { spot(w, 6.6, { ...HERE, door: 1, her: [1.2, D, 1.0, .5] }); look(c, [3.2, D + 1.54, 4.6], [1.6, D + 1.0, .2], 56); },
};
