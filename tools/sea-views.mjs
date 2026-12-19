// Named views of the seaside for tools/shot.mjs (PAGE=sea). Each one sets the camera and the state of the scene.
const look = (cam, from, to, fov, focus) => { const d = to.map((x, i) => x - from[i]), l = Math.hypot(...d); cam.set([...from, Math.atan2(d[0], -d[2]), Math.asin(d[1] / l), fov * Math.PI / 180, focus ?? l, 0]); };
const F = 6.22, D = 6.15, Z = -1.75, bench = [.95, D + .436, 1.72];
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
  end: (c, w) => { spot(w, 900); look(c, [2.4, D + 1.6, 3.1], [-.3, D + 1.9, -2], 56, 9); },
};
