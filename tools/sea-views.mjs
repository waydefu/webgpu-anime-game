// Named views of the seaside for tools/shot.mjs (PAGE=sea). Each one sets the camera and the state of the scene.
const look = (cam, from, to, fov, focus) => { const d = to.map((x, i) => x - from[i]), l = Math.hypot(...d); cam.set([...from, Math.atan2(d[0], -d[2]), Math.asin(d[1] / l), fov * Math.PI / 180, focus ?? l, 0]); };
const F = 6.22, D = 6.15, Z = -1.75, bench = [.95, D + .436, 1.58];
// The station with the train t metres past it, or the ride.
const spot = (world, t, o = {}) => Object.assign(world.state, { station: 0, train: t, speed: 0, door: 0, focus: [0, 6, 1], reach: 13, bag: bench, bagOn: true }, o);
const ride = world => spot(world, 70, { speed: 12, focus: [69, 7, Z], reach: 8, bag: [70 - 3, F + .475, Z - .86] });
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
};
