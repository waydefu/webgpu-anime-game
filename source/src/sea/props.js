// Things people built: track, station, train. Each is one mesh, 10 floats per vertex: position, normal, colour, kind + light.
// Kinds: 0 paint, 1 boards, 2 metal, 3 concrete, 4 ballast, 5 velvet, 6 lamp, 7 plant (sways), 8 hand straps (swing), 9 wire,
// 10 / 11 door leaves on the +z / -z side, 16 / 17 the same in metal, 12 upright timber, 13 lamps that tell that a door is open,
// 14 / 15 the two lamps of the level crossing, 18 wind bell (swings), 19 the dark inside of a shrub. The fraction is how open the place is to the sky (0 dark corner, .9 outside).
const props = () => {
  const mb = meshBuilder(), { v, ix } = mb, OUT = .9; let place = p => p, turn = n => n, light = OUT;
  const vert = (p, n, c, k) => mb.vert(place(p), turn(n), c, k + light);
  const quad = (a, b, c, d, n, col, k = 0) => { const q = [a, b, c, d].map(p => vert(p, n, col, k)); ix.push(q[0], q[1], q[2], q[0], q[2], q[3]); };
  // Box with chamfered edges: centre, half sizes.
  const box = (c, h, col, k = 0, b = .012) => {
    b = Math.min(b, h[0] * .9, h[1] * .9, h[2] * .9); const id = {};
    for (let m = 0; m < 8; m++) { const s = [m & 1 ? 1 : -1, m & 2 ? 1 : -1, m & 4 ? 1 : -1]; id[m] = [0, 1, 2].map(a => { const n = [0, 0, 0]; n[a] = s[a]; return vert(s.map((q, i) => c[i] + q * (h[i] - (i === a ? 0 : b))), n, col, k); }); ix.push(...id[m]); }
    for (let a = 0; a < 3; a++) { const u = 1 << (a + 1) % 3, w = 1 << (a + 2) % 3, s = 1 << a; for (const o of [0, s]) ix.push(id[o][a], id[o | u][a], id[o | w][a], id[o | w][a], id[o | u][a], id[o | u | w][a]);
      const e1 = (a + 1) % 3, e2 = (a + 2) % 3; for (const o of [0, u, w, u | w]) ix.push(id[o][e1], id[o | s][e1], id[o][e2], id[o][e2], id[o | s][e1], id[o | s][e2]); }
  };
  // r = radius, or one radius per point.
  const tube = (pts, r, sides, col, k = 2) => {
    // The cross-section is carried along from point to point, so that the tube does not twist.
    let prev = null, side = null; pts.forEach((p, i) => {
      const d = norm((pts[i + 1] || p).map((x, q) => x - (pts[i - 1] || p)[q])), a = side ? norm(side.map((x, q) => x - d[q] * dot3(side, d))) : norm(cross(d, Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), b = cross(d, a), ring = []; side = a;
      for (let j = 0; j < sides; j++) { const t = j / sides * 6.2832, n = [0, 1, 2].map(q => a[q] * Math.cos(t) + b[q] * Math.sin(t)); ring.push(vert(p.map((x, q) => x + n[q] * (r[i] ?? r)), n, col, k)); }
      if (prev) for (let j = 0; j < sides; j++) { const q = (j + 1) % sides; ix.push(prev[j], ring[j], prev[q], prev[q], ring[j], ring[q]); } prev = ring;
    });
  };
  const disc = (c, r, axis, h, sides, col, k = 2) => { const p = [0, 0, 0]; p[axis] = h; tube([c.map((x, i) => x - p[i]), c.map((x, i) => x + p[i])], r, sides, col, k); for (const s of [-1, 1]) { const n = [0, 0, 0]; n[axis] = s; const o = vert(c.map((x, i) => x + p[i] * s), n, col, k), R = []; for (let j = 0; j < sides; j++) { const t = j / sides * 6.2832, q = [0, 0, 0]; q[(axis + 1) % 3] = Math.cos(t) * r; q[(axis + 2) % 3] = Math.sin(t) * r; R.push(vert(c.map((x, i) => x + p[i] * s + q[i]), n, col, k)); } for (let j = 0; j < sides; j++) ix.push(o, R[j], R[(j + 1) % sides]); } };
  // Rounded rectangle in a plane z = const: corner pieces that fill a square hole up to the curve, and a flat frame with its inner edge.
  // r = radius, s = which way the plane faces, w = width of the frame, inwards, d = depth of the frame, away from the viewer.
  const arc4 = (x0, x1, y0, y1, r, n = 4) => { const q = []; [[x1 - r, y1 - r], [x0 + r, y1 - r], [x0 + r, y0 + r], [x1 - r, y0 + r]].forEach(([x, y], c) => { for (let i = 0; i <= n; i++) { const t = (c + i / n) * 1.5708; q.push([x + Math.cos(t) * r, y + Math.sin(t) * r, Math.cos(t), Math.sin(t)]); } }); return q; };
  const corners = (x0, x1, y0, y1, r, z, s, col, k = 0) => { const q = arc4(x0, x1, y0, y1, r), C = [[x1, y1], [x0, y1], [x0, y0], [x1, y0]]; C.forEach((c, j) => { const o = vert([...c, z], [0, 0, s], col, k), a = []; for (let i = 0; i <= 4; i++) a.push(vert([q[j * 5 + i][0], q[j * 5 + i][1], z], [0, 0, s], col, k)); for (let i = 0; i < 4; i++) ix.push(o, a[i], a[i + 1]); }); };
  const frame = (x0, x1, y0, y1, r, z, s, w, d, col, k = 0) => {
    const q = arc4(x0, x1, y0, y1, r), n = q.length, a = q.map(p => vert([p[0], p[1], z], [p[2] * .3, p[3] * .3, s], col, k)), b = q.map(p => vert([p[0] - p[2] * w, p[1] - p[3] * w, z], [-p[2] * .3, -p[3] * .3, s], col, k)), e = q.map(p => vert([p[0] - p[2] * w, p[1] - p[3] * w, z], [-p[2], -p[3], 0], col, k)), f = q.map(p => vert([p[0] - p[2] * w, p[1] - p[3] * w, z - s * d], [-p[2], -p[3], 0], col, k));
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(a[i], a[j], b[i], b[i], a[j], b[j], e[i], e[j], f[i], f[i], e[j], f[j]); }
  };
  // A closed outline [z, y] drawn out along x, smooth, with flat ends.
  const sweep = (q, x0, x1, col, k = 0) => {
    const n = q.length, N = q.map((p, i) => { const a = q[(i + n - 1) % n], b = q[(i + 1) % n]; return norm([0, b[0] - a[0], a[1] - b[1]]); }), m = [0, 1].map(e => q.map((p, i) => vert([e ? x1 : x0, p[1], p[0]], N[i], col, k))), c = [q.reduce((a, p) => a + p[0], 0) / n, q.reduce((a, p) => a + p[1], 0) / n];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(m[0][i], m[1][i], m[0][j], m[0][j], m[1][i], m[1][j]); }
    for (const e of [0, 1]) { const o = vert([e ? x1 : x0, c[1], c[0]], [e * 2 - 1, 0, 0], col, k), r = q.map(p => vert([e ? x1 : x0, p[1], p[0]], [e * 2 - 1, 0, 0], col, k)); for (let i = 0; i < n; i++) ix.push(o, r[i], r[(i + 1) % n]); }
  };
  // Draw what f makes turned by a about +y and moved to p.
  const at = (p, a, f) => { const c = Math.cos(a), s = Math.sin(a), o = [place, turn], r = q => [q[0] * c + q[2] * s, q[1], -q[0] * s + q[2] * c]; place = q => o[0](r(q).map((x, i) => x + p[i])); turn = q => o[1](r(q)); f(); [place, turn] = o; };
  return { box, tube, quad, disc, at, corners, frame, sweep, vert, ix, v, lit(l, f) { const o = light; light = l; f(); light = o; }, done: mb.done };
};
// A soft curve through a few points, as more points.
const bend = (p, n = 5) => { const o = []; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let j = 0; j < n; j++) { const t = j / n; o.push(b.map((x, k) => .5 * (2 * x + (c[k] - a[k]) * t + (2 * a[k] - 5 * x + 4 * c[k] - d[k]) * t * t + (3 * x - a[k] - 3 * c[k] + d[k]) * t * t * t))); } } o.push(p[p.length - 1]); return o; };
const WHITE = [.95, .95, .92], CREAM = [.97, .92, .79], TEAL = [.15, .43, .53], STEEL = [.66, .70, .74], DARK = [.20, .21, .24], TIMBER = [.47, .36, .29];

// Houses up the hill: x, z, half width, half depth, colour of the roof.
const HOUSES = [[-46, 22, 4.2, 3.2, [.30, .42, .56]], [-27, 27, 3.8, 3.4, [.55, .36, .30]], [31, 23, 4.4, 3.2, [.36, .40, .46]], [44, 31, 3.8, 3.2, [.30, .44, .56]], [8, 34, 4.6, 3.6, [.58, .40, .32]]];
// One tile of railway: rails, sleepers, ballast, posts and wires, coast road railing, a few houses.
const buildLine = () => {
  const P = props(), H = TILE / 2, R = rng(71), z0 = RAIL_Z;
  for (const s of [-1, 1]) { P.box([0, RAIL_Y - .02, z0 + s * .56], [H, .02, .034], [.74, .70, .68], 2, .006); P.box([0, RAIL_Y - .09, z0 + s * .56], [H, .06, .012], [.46, .30, .24], 2, .002); P.box([0, RAIL_Y - .145, z0 + s * .56], [H, .012, .06], [.46, .32, .26], 2, .004); }
  for (let i = 0; i < 196; i++) P.box([-H + (i + .5) * TILE / 196, RAIL_Y - .20, z0], [.10, .055, .98], i % 7 ? [.53, .45, .40] : [.46, .38, .34], 1, .012);
  const bed = [[-2.35, GROUND - .03], [-1.35, RAIL_Y - .18], [1.28, RAIL_Y - .18], [1.75, GROUND - .03]];
  for (let k = 0; k < 3; k++) { const [a, b] = [bed[k], bed[k + 1]], n = norm([0, b[0] - a[0], a[1] - b[1]]); P.quad([-H, a[1], z0 + a[0]], [H, a[1], z0 + a[0]], [H, b[1], z0 + b[0]], [-H, b[1], z0 + b[0]], n, [.60, .51, .45], 4); }
  // Posts on the sea side carry the contact wire.
  const top = RAIL_Y + 5.3, wy = RAIL_Y + 4.45, pz = -4.35;
  for (const x of [-48, -16, 16, 48]) {
    P.tube([[x, GROUND - .6, pz], [x, top + .9, pz]], .13, 10, [.62, .60, .58], 3); P.tube([[x, top, pz], [x, top - .08, z0 + .3]], .035, 6, STEEL); P.tube([[x, top - 1.0, pz], [x, top - .10, z0 - .5]], .025, 6, STEEL);
    P.tube([[x, top - .95, pz], [x, wy + .05, z0]], .022, 6, STEEL); P.box([x, top + .75, pz], [.05, .05, .62], [.55, .50, .47], 2); for (const d of [-.5, 0, .5]) P.tube([[x, top + .78, pz + d], [x, top + .95, pz + d]], .035, 6, WHITE, 0);
  }
  for (let k = 0; k < 4; k++) { const a = -48 + k * 32, sag = (d, y, z) => { const q = []; for (let i = 0; i <= 10; i++) { const t = i / 10; q.push([a + t * 32, y - d * 4 * t * (1 - t), z]); } return q; }; P.tube(sag(0, wy, z0), .010, 5, DARK, 9); P.tube(sag(.55, top - .05, z0), .010, 5, DARK, 9); for (const d of [-.5, 0, .5]) P.tube(sag(.75, top + .95, pz + d), .010, 5, DARK, 9); }
  // Coast road railing and sea wall.
  P.box([0, 2.45, -16.75], [H, .55, .22], [.80, .79, .75], 3, .04);
  for (let i = 0; i < 43; i++) P.box([-H + (i + .5) * TILE / 43, 2.55, -10.95], [.05, .38, .05], WHITE, 0);
  for (const y of [2.62, 2.86]) P.box([0, y, -10.93], [H, .055, .03], WHITE, 0, .01);
  for (const [x, z, w, d, c] of HOUSES) {
    // A stone base goes down into the slope, below its lowest corner.
    const y = landH(x, z) - .8, low = Math.min(y, ...[-1, 1].flatMap(s => [-1, 1].map(t => landH(x + s * w, z + t * d)))) - .5; P.box([x, (low + y + .25) / 2, z], [w + .08, (y + .25 - low) / 2, d + .08], [.62, .60, .56], 3, .03); P.box([x, y + 2.6, z], [w, 2.6, d], R() < .5 ? WHITE : [.93, .88, .78], 0, .03);
    for (const s of [-1, 1]) { const n = norm([0, 1, s * .9]), e = d + .6; P.quad([x - w - .5, y + 5.05, z + s * e], [x + w + .5, y + 5.05, z + s * e], [x + w + .2, y + 7.3, z], [x - w - .2, y + 7.3, z], n, c, 3); P.quad([x - w, y + 5.2, z + s * d], [x - w, y + 5.2, z], [x - w, y + 7.2, z], [x - w, y + 7.2, z], [-1, 0, 0], WHITE); P.quad([x + w, y + 5.2, z + s * d], [x + w, y + 5.2, z], [x + w, y + 7.2, z], [x + w, y + 7.2, z], [1, 0, 0], WHITE); }
    for (const q of [-.55, .1, .6]) { P.box([x + q * w, y + 3.6, z - d - .02], [.55, .6, .05], [.40, .56, .68], 2); P.box([x + q * w, y + 1.5, z - d - .02], [.6, .65, .05], [.40, .56, .68], 2); }
  }
  return P.done();
};

// Strokes of the station name on a board: 汐音, SHIONE.
const NAME = [
  [[.10, .88, .24, .78], [.06, .62, .20, .52], [.08, .12, .26, .38], [.56, .95, .36, .55], [.50, .80, .88, .80], [.88, .80, .80, .50], [.80, .50, .40, .05], [.52, .60, .66, .46]],
  [[.5, .98, .5, .88], [.15, .86, .85, .86], [.33, .80, .38, .66], [.67, .80, .62, .66], [.05, .62, .95, .62], [.25, .49, .75, .49], [.25, .49, .25, .03], [.75, .49, .75, .03], [.25, .27, .75, .27], [.25, .05, .75, .05]],
];
const LATIN = { S: [[1, 1, 0, 1], [0, 1, 0, .5], [0, .5, 1, .5], [1, .5, 1, 0], [1, 0, 0, 0]], H: [[0, 0, 0, 1], [1, 0, 1, 1], [0, .5, 1, .5]], I: [[.5, 0, .5, 1]], O: [[0, 0, 0, 1], [0, 1, 1, 1], [1, 1, 1, 0], [1, 0, 0, 0]], N: [[0, 0, 0, 1], [0, 1, 1, 0], [1, 0, 1, 1]], E: [[0, 0, 0, 1], [0, 1, 1, 1], [0, .5, .8, .5], [0, 0, 1, 0]] };

// Draws one stroke [x, y, x, y] of a sign in the box x0, y0, w, h of a plane z. t = half the width of the line.
const pen = P => (x0, y0, w, h, t, z, n, col) => ([a, b, c, d]) => { const p = [x0 + a * w, y0 + b * h], q = [x0 + c * w, y0 + d * h], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, u = [(q[0] - p[0]) / l * t, (q[1] - p[1]) / l * t]; P.quad([p[0] - u[0] - u[1], p[1] - u[1] + u[0], z], [p[0] - u[0] + u[1], p[1] - u[1] - u[0], z], [q[0] + u[0] + u[1], q[1] + u[1] - u[0], z], [q[0] + u[0] - u[1], q[1] + u[1] + u[0], z], n, col); };

const buildStation = () => {
  const P = props(), R = rng(3), D = DECK, stroke = pen(P);
  // Platform: edge stones, tarmac, the dotted white line.
  P.box([0, D - .75, 1.95], [17, .75, 2.28], [.60, .59, .58], 3, .02); P.box([0, D - .02, -.16], [17, .05, .19], [.80, .79, .76], 3, .015);
  for (let i = 0; i < 38; i++) P.box([-16.6 + i * .9, D + .002, .42], [.14, .004, .14], [.93, .92, .86], 0, .002);
  for (const s of [-1, 1]) { const x = s * 17; P.quad([x, D, -.33], [x, D, 4.2], [x + s * 4, GROUND + .1, 4.2], [x + s * 4, GROUND + .1, -.33], norm([s * .3, 1, 0]), [.60, .59, .58], 3); }
  // Shelter: three timber posts on concrete feet, braces, gable roof of corrugated sheet.
  const zs = 1.75, eave = D + 2.52, ridge = D + 2.95, hw = 1.62, hl = 4.95;
  for (const x of [-3.9, 0, 3.9]) {
    P.box([x, D + .36, zs], [.15, .36, .17], [.67, .65, .62], 3, .03); P.box([x, D + 1.55, zs], [.065, 1.2, .065], TIMBER, 12);
    for (const s of [-1, 1]) { P.tube([[x, D + 1.72, zs], [x, eave + .02, zs + s * 1.05]], .042, 4, TIMBER, 12); if (Math.abs(x + s * .9) < 4.6) P.tube([[x, D + 1.85, zs], [x + s * .85, ridge - .12, zs]], .036, 4, TIMBER, 12); }
    P.box([x, eave + .03, zs], [.05, .055, hw - .42], TIMBER, 1);
  }
  P.box([0, ridge - .10, zs], [hl - .1, .06, .05], TIMBER, 1); for (const s of [-1, 1]) { P.box([0, eave + .06, zs + s * 1.05], [hl - .1, .05, .04], TIMBER, 1); P.box([0, eave - .02, zs + s * (hw - .02)], [hl, .07, .018], [.40, .30, .25], 1); }
  for (let i = 0; i < 17; i++) for (const s of [-1, 1]) { const x = -hl + .2 + i * (2 * hl - .4) / 16; P.tube([[x, ridge - .05, zs], [x, eave - .03, zs + s * (hw - .03)]], .022, 4, [.42, .32, .26], 1); }
  const n = 150; for (const s of [-1, 1]) for (const under of [0, 1]) for (let i = 0; i < n; i++) { const X = k => -hl + k * 2 * hl / n, w = k => .016 * Math.cos(k * Math.PI * .5), up = norm([0, 1, s * .27]), y = under * .022, q = (k, r) => [X(k), (r ? eave : ridge) + w(k) - y + .03, zs + s * r * hw], N = k => norm([.35 * Math.sin(k * Math.PI * .5), up[1], up[2]]).map(t => under ? -t : t), c = under ? [.45, .35, .29] : [.50, .48, .47], a = [P.vert(q(i, 0), N(i), c, under), P.vert(q(i + 1, 0), N(i + 1), c, under), P.vert(q(i, 1), N(i), c, under), P.vert(q(i + 1, 1), N(i + 1), c, under)]; P.ix.push(a[0], a[1], a[2], a[2], a[1], a[3]); }
  P.tube([[-hl, ridge + .07, zs], [hl, ridge + .07, zs]], .05, 8, [.46, .45, .45], 2);
  // Wind bell on the beam by the sea: a glass bowl with a painted goldfish, clapper, paper strip.
  { const [x, y, z] = BELL, K = 18; P.tube([[x, y + .10, z], [x, y - .05, z]], .0025, 4, [.60, .30, .28], K);
    const B = [[.012, -.048], [.034, -.056], [.050, -.074], [.056, -.098], [.052, -.118], [.046, -.130]], ring = B.map(([r, h], j) => Array.from({ length: 13 }, (_, i) => { const t = i / 12 * 6.2832, n = norm([Math.cos(t), .9 - j * .32, Math.sin(t)]); return P.vert([x + Math.cos(t) * r, y + h, z + Math.sin(t) * r], n, j === 5 ? [.34, .60, .78] : i % 6 < 2 && j > 1 && j < 5 ? [.92, .42, .32] : [.78, .92, .95], K); }));
    for (let j = 0; j < 5; j++) for (let i = 0; i < 12; i++) P.ix.push(ring[j][i], ring[j][i + 1], ring[j + 1][i], ring[j + 1][i], ring[j][i + 1], ring[j + 1][i + 1]);
    P.tube([[x, y - .05, z], [x, y - .19, z]], .0018, 4, [.60, .30, .28], K); for (let i = 0; i < 6; i++) P.quad([x - .026, y - .19 - i * .030, z], [x + .026, y - .19 - i * .030, z], [x + .026, y - .22 - i * .030, z], [x - .026, y - .22 - i * .030, z], [0, 0, 1], i === 1 || i === 2 ? [.36, .62, .78] : [.98, .96, .90], K); }
  // Bench with blue slats, facing the sea.
  for (const x of [1.95]) { for (let i = 0; i < 4; i++) P.box([x, D + .42, zs - .36 + i * .10], [1.62, .016, .040], [.20, .44, .68], 1, .008); for (const q of [-1.3, 0, 1.3]) P.box([x + q, D + .20, zs - .21], [.05, .20, .17], [.70, .68, .65], 3); }
  // Planters along the back of the platform.
  for (const [x, z, k] of PLANTERS) { const c = k % 2 ? [.74, .42, .32] : [.80, .50, .38]; P.box([x, D + .11, z], [.46, .11, .13], c, 0, .03); for (const s of [-1, 1]) { P.box([x, D + .222, z + s * .132], [.49, .026, .023], c, 0, .010); P.box([x + s * .467, D + .222, z], [.023, .026, .155], c, 0, .010); } P.box([x, D + .213, z], [.45, .015, .115], [.30, .23, .19], 4, .002); }
  // Name board, read from the platform and from the train.
  P.at([-6.3, 0, 3.15], 0, () => {
    for (const x of [-.82, .82]) P.box([x, D + .80, 0], [.035, .80, .035], [.36, .33, .33], 2); P.box([0, D + 1.32, 0], [.95, .40, .025], [.98, .98, .96], 0);
    for (const s of [-1, 1]) { const z = s * .0265, nn = [0, 0, s], f = (x, w) => s > 0 ? x : -x - w; P.quad([-.94, D + .94, z], [.94, D + .94, z], [.94, D + 1.08, z], [-.94, D + 1.08, z], nn, [.16, .50, .68]);
      const ink = [.13, .14, .20], m = l => s > 0 ? l : [1 - l[0], l[1], 1 - l[2], l[3]]; NAME[0].map(m).forEach(stroke(f(-.42, .36), D + 1.30, .36, .34, .016, z * 1.06, nn, ink)); NAME[1].map(m).forEach(stroke(f(.06, .36), D + 1.30, .36, .34, .016, z * 1.06, nn, ink));
      [...'SHIONE'].forEach((ch, i) => LATIN[ch].map(m).forEach(stroke(f(-.265 + i * .095, .055), D + 1.155, .055, .075, .0055, z * 1.06, nn, ink))); }
  });
  // Lamp post, and a wooden fence that closes the yard.
  P.tube([[-8.9, D - .2, 3.6], [-8.9, D + 5.2, 3.6]], .10, 8, [.45, .36, .31], 12); P.tube([[-8.9, D + 3.6, 3.6], [-8.5, D + 3.85, 3.4], [-8.0, D + 3.8, 3.15]], .022, 6, STEEL); P.disc([-7.95, D + 3.74, 3.12], .15, 1, .05, 12, [.36, .46, .44], 2);
  for (let i = 0; i < 27; i++) { const x = -19.5 + i * 1.5; P.box([x, landH(x, 11.2) + .42, 11.2], [.045, .50, .045], [.66, .58, .50], 12); } for (const y of [.40, .74]) for (let i = 0; i < 26; i++) { const x = -19.5 + i * 1.5, a = landH(x, 11.2) + y, b = landH(x + 1.5, 11.2) + y; P.tube([[x, a, 11.15], [x + 1.5, b, 11.15]], .03, 5, [.70, .62, .54], 1); }
  // Level crossing at the far end of the platform.
  for (const [x, z] of [[23.2, .6], [28.8, -4.0]]) { const y = landH(x, z); for (let i = 0; i < 9; i++) P.tube([[x, y + i * .34, z], [x, y + (i + 1) * .34, z]], .06, 8, i % 2 ? [.16, .16, .18] : [.96, .74, .14], 0); for (const s of [-1, 1]) for (const f of [-1, 1]) for (let k = 0; k < 5; k++) { const u = [.74, .67 * s], w = [-.67 * s * .075, .74 * .075], e = q => [x + u[0] * (k + q - 2.5) * .26, y + 2.72 + u[1] * (k + q - 2.5) * .26], a = e(0), b = e(1), g = z + .075 + f * (.008 + (s > 0 ? .004 : 0)); P.quad([a[0] - w[0], a[1] - w[1], g], [b[0] - w[0], b[1] - w[1], g], [b[0] + w[0], b[1] + w[1], g], [a[0] + w[0], a[1] + w[1], g], [0, 0, f], k % 2 ? [.16, .16, .18] : [.96, .74, .14]); } for (const s of [-1, 1]) { for (const f of [-1, 1]) P.disc([x + s * .24, y + 2.1, z + f * .06], .17, 2, .03, 14, DARK, 2); P.disc([x + s * .24, y + 2.1, z + .10], .10, 2, .02, 12, [.90, .10, .08], s > 0 ? 14 : 15); P.disc([x + s * .24, y + 2.1, z - .10], .10, 2, .02, 12, [.90, .10, .08], s > 0 ? 14 : 15); } P.box([x, y + 2.1, z], [.26, .03, .03], DARK, 2); P.box([x, y + .03, z], [.20, .10, .20], [.66, .65, .62], 3, .02); }
  // Boards between and beside the rails, where one walks across.
  for (const [z, w] of [[0, .46], [-.98, .34], [.98, .34]]) for (let i = 0; i < 12; i++) P.box([24.35 + i * .30, RAIL_Y - .065, RAIL_Z + z], [.142, .055, w], i % 5 ? [.56, .47, .41] : [.50, .42, .37], 12, .008);
  // Sunflowers on both sides of the way out.
  const flower = (x, z, h) => {
    const y = landH(x, z), a = R() * .7 - .35 + Math.PI * .02, lean = (R() - .5) * .2, c = [x + lean, y + h, z + .05], f = norm([Math.sin(a), .12, -Math.cos(a) * (R() < .7 ? -1 : 1)]), q = []; for (let i = 0; i <= 5; i++) { const t = i / 5; q.push([x + lean * t * t, y + h * t, z + .05 * t * t].map((o, k) => o - f[k] * .045 * t * t)); } P.tube(q, .016, 5, [.36, .52, .24], 7);
    for (let i = 0; i < 6; i++) { const t = .22 + i * .115, b = i * 2.4 + R(), l = .15 + .08 * R(), p = [x + lean * t * t, y + h * t, z], d = [Math.cos(b), .35, Math.sin(b)], s = [-Math.sin(b) * .5, 0, Math.cos(b) * .5], g = [[.34, .54, .24], [.42, .62, .28]][i % 2], e = (f, w, dy) => p.map((o, k) => o + d[k] * l * f + s[k] * l * w + (k === 1 ? dy : 0)); P.quad(e(0, 0, 0), e(.5, .55, .02), e(1.25, 0, -.09), e(.5, -.55, .02), [0, 1, 0], g, 7); }
    const u = norm(cross([0, 1, 0], f)), w = cross(f, u), r = .075 + .025 * R(), pt = (t, rr, o) => c.map((b, k) => b + (u[k] * Math.cos(t) + w[k] * Math.sin(t)) * rr + f[k] * o);
    for (let l = 0; l < 2; l++) for (let i = 0; i < 15; i++) { const t = (i + l * .5) / 15 * 6.2832, e = .16; P.quad(pt(t, r * .8, .01), pt(t - e, r * 1.55, .02 - l * .01), pt(t, r * (2.25 - l * .15), -.015 + l * .02), pt(t + e, r * 1.55, .02 - l * .01), f, l ? [1, .80, .16] : [.98, .70, .10], 7); }
    // Behind: a green cup with pointed sepals.
    const g = f.map(t => -t), o2 = P.vert(pt(0, 0, -.050), g, [.30, .50, .22], 7), cup = []; for (let i = 0; i < 12; i++) cup.push(P.vert(pt(i / 12 * 6.2832, r * 1.12, -.018), g, [.40, .60, .28], 7)); for (let i = 0; i < 12; i++) { P.ix.push(o2, cup[i], cup[(i + 1) % 12]); const t = (i + .5) / 12 * 6.2832; P.ix.push(cup[i], cup[(i + 1) % 12], P.vert(pt(t, r * 1.62, -.016), g, [.46, .64, .30], 7)); }
    const o = P.vert(pt(0, 0, .035), f, [.30, .19, .12], 7), ring = []; for (let i = 0; i < 12; i++) ring.push(P.vert(pt(i / 12 * 6.2832, r, .012), f, [.44, .28, .14], 7)); for (let i = 0; i < 12; i++) P.ix.push(o, ring[i], ring[(i + 1) % 12]);
  };
  const grown = []; for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1, x = s > 0 ? 2.9 + R() * 5.5 : -4.3 - R() * 5, z = 5.6 + R() * 2.6; if (grown.some(q => Math.hypot(q[0] - x, q[1] - z) < .46)) continue; grown.push([x, z]); flower(x, z, 1.05 + R() * .65); }
  return P.done();
};

// Out at sea: a fishing boat and a yacht. Origin: the water line amidships, bow at +x.
const buildBoats = () => [[[.94, .95, .95], 1], [[.22, .42, .62], 0]].map(([hull, work]) => {
  const P = props(), L = 5.2, sec = t => { const w = 1.45 * (1 - Math.max(0, t) ** 2.4), k = t * L; return [[k, -.5, -w * .6], [k + t * .25, 1.0 + .75 * Math.max(0, t) ** 2, -w], [k + t * .25, 1.0 + .75 * Math.max(0, t) ** 2, w], [k, -.5, w * .6]]; };
  for (let i = 0; i < 10; i++) { const a = sec(i / 5 - 1), b = sec((i + 1) / 5 - 1); P.quad(a[0], b[0], b[1], a[1], [0, .1, -1], hull); P.quad(a[3], b[3], b[2], a[2], [0, .1, 1], hull); P.quad(a[1], b[1], b[2], a[2], [0, 1, 0], [.80, .74, .62]); }
  P.box([-L, .3, 0], [.05, .75, 1.4], hull);
  if (work) { P.box([-1.2, 2.0, 0], [1.3, 1.1, .95], WHITE); P.box([-1.1, 2.5, 0], [1.32, .32, .97], [.20, .34, .46]); P.box([-1.2, 3.15, 0], [1.6, .08, 1.15], [.86, .34, .26]); P.tube([[-2.2, 3, 0], [-2.2, 6.2, 0]], .07, 6, WHITE); P.tube([[2.4, 1, 0], [2.2, 4.2, 0]], .07, 6, WHITE); }
  else { P.tube([[.4, 1, 0], [.4, 12.2, 0]], .09, 6, WHITE); for (const s of [-1, 1]) { P.quad([.3, 1.9, .05 * s], [.3, 11.8, .05 * s], [-1.6, 6, .35], [-4.4, 1.9, .75], [0, .2, s], [1, .99, .95]); P.quad([.6, 10.6, .05 * s], [4.9, 1.8, .1], [2.2, 1.8, .55], [.6, 1.8, .1], [0, .2, s], [1, .98, .93]); } }
  return P.done();
});
// Grandmother's small leather suitcase. Origin: middle of the bottom.
const buildBag = () => { const P = props(), c = [.55, .33, .21]; P.box([0, .155, 0], [.21, .155, .065], c, 0, .022); for (const s of [-1, 1]) { P.box([s * .12, .155, 0], [.014, .158, .069], [.36, .21, .15], 0, .006); P.box([s * .12, .20, .071], [.018, .018, .004], [.90, .78, .46], 2, .002); P.box([s * .195, .155, 0], [.02, .157, .067], [.46, .27, .18], 0, .016); } P.tube([[-.06, .31, 0], [-.05, .345, 0], [.05, .345, 0], [.06, .31, 0]], .010, 6, [.36, .21, .15], 0); return P.done(); };

// Trees of one tile as leaf instances (see LEAF in shaders.js), trunks and branches as a mesh.
// Leaf instance: position, size, normal, kind + shade; kind 1 = broad leaves, 2 = pine needles, 3 = leaves of a shrub, which the wind moves less.
const buildTrees = keep => {
  const R = rng(17), Q = rng(18), leaves = [], P = props(), few = Math.sqrt(Math.min(keep, 3));
  // Leaves in a flattened ball. up = how much they face the sky.
  const blob = (c, rad, n, size, squash, kind = 1, up = .3) => { for (let i = 0; i < n / keep; i++) { const d = norm([Q() - .5, (Q() - .40) * .85, Q() - .5]), q = Q() ** .42, p = c.map((x, k) => x + d[k] * rad * q * (k === 1 ? squash : 1)); leaves.push([...p, size * (.65 + .7 * Q()) * few, ...norm([d[0] * 1.1, d[1] + up, d[2] * 1.1]), kind + .02 + .96 * clamp(.10 + .38 * q + .24 * (d[1] * q + 1) + .26 * Q())]); } };
  // A shrub: a dark inside, so that one does not look through it, under a coat of leaves. It stands on the ground at c.
  const bush = (c, r, h, size) => {
    const n = 2.6 * r * (h + r) * .5 / size ** 2, N = 9, M = 5, id = []; for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) { const a = i / N * 6.2832, b = mix(-.5, 1.5708, j / M), q = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]; id.push(P.vert([c[0] + q[0] * r * .80, c[1] + q[1] * h * .80, c[2] + q[2] * r * .80], q, j > 3 ? [.25, .42, .25] : [.17, .31, .22], 19)); }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N; P.ix.push(id[a], id[b], id[a + N], id[a + N], id[b], id[b + N]); }
    for (let i = 0; i < n / keep; i++) { const a = Q() * 6.2832, y = mix(-.30, 1, Q() ** .85), w = Math.sqrt(1 - y * y), q = .93 + .24 * Q(); leaves.push([c[0] + Math.cos(a) * w * r * q, c[1] + y * h * q, c[2] + Math.sin(a) * w * r * q, size * (.65 + .7 * Q()) * few, ...norm([Math.cos(a) * w, y + .25, Math.sin(a) * w]), 3.02 + .96 * clamp(.20 + .20 * Math.max(y, 0) + .8 * (q - .93) + .22 * Math.sin(a * 5 + y * 6) + .46 * Q())]); }
  };
  // Black pines on the slope to the sea: bent by the wind, flat pads of needles at the ends of the branches.
  const pine = (x, z, h) => {
    const y = landH(x, z), lean = .10 + .12 * R(), w = R() * 6.28, at = t => [x + h * (lean * t * t + .07 * Math.sin(t * 5.2 + w) * t), y - .25 + (h + .25) * t, z + h * (lean * .9 * t * t + .06 * Math.cos(t * 4.4 + w) * t)], T = []; for (let i = 0; i <= 10; i++) T.push(at(i / 10)); P.tube(T, T.map((_, i) => h * (.036 - .027 * i / 10) * (i ? 1 : 1.35)), 8, [.40, .32, .30], 12);
    const n = 8 + R() * 3 | 0; for (let i = 0; i < n; i++) {
      const t = .36 + .60 * i / (n - 1), a = i * 2.4 + R() * .8, l = h * (.46 - .34 * t) * (.8 + .4 * R()), o = at(t), q = (s, up) => [o[0] + (Math.cos(a) * .9 + .18) * l * s, o[1] + up * l, o[2] + (Math.sin(a) * .9 + .16) * l * s], e = q(1, .16 + .14 * R());
      P.tube(bend([o, q(.4, -.02), q(.75, .04), e], 2), [.014, .012, .011, .010, .008, .006, .005].map(r => r * h), 5, [.38, .31, .29], 12);
      for (const s of [-.9, 0, .9]) { const b = a + s, k = l * .42 + .03 * h; P.tube([q(.72, .04), [e[0] + Math.cos(b) * k, e[1] + .02 * h, e[2] + Math.sin(b) * k]], [.006 * h, .003 * h], 4, [.38, .31, .29], 12); }
      const m = q(.55, .02); blob([e[0], e[1] + .025 * h, e[2]], l * .52 + .05 * h, 104, .060 * (h / 3) ** .5, .36, 2, 1.1); blob([m[0], m[1] + .03 * h, m[2]], l * .38 + .03 * h, 56, .055 * (h / 3) ** .5, .38, 2, 1.1);
    }
    const top = at(1); blob([top[0], top[1] + .02 * h, top[2]], .15 * h, 80, .060 * (h / 3) ** .5, .5, 2, 1.1);
  };
  for (const [x, z, h] of [[-57, -7.5, 3.9], [-40, -8.6, 3.5], [-33, -6.8, 2.9], [-24, -8.2, 4.2], [-12.5, -7.9, 2.9], [13.5, -8.4, 3.3], [22, -7.4, 2.7], [36, -8.2, 4.1], [43, -7.2, 3.0], [54, -8.6, 3.7]]) pine(x, z, h);
  // Shrubs on the slope, and along the fence behind the station.
  for (let i = 0; i < 46; i++) { const x = (R() - .5) * TILE, z = mix(-10.2, -4.9, R()); if (Math.abs(x) < 9) continue; const s = .35 + R() * .55, y = landH(x, z); for (let j = 0; j < 3; j++) { const bx = x + (R() - .5) * s * 1.4, bz = z + (R() - .5) * s; bush([bx, landH(bx, bz), bz], s * .62, s * .80, .036); } }
  for (let i = 0; i < 26; i++) { const x = (R() - .5) * 62, z = 12.2 + R() * 2.2, s = .5 + R() * .7, y = landH(x, z); for (let j = 0; j < 4; j++) { const bx = x + (R() - .5) * s * 1.9, bz = z + (R() - .5) * s; bush([bx, landH(bx, bz), bz], s * .64, s * (.72 + .40 * R()), .046); } }
  // Broad-leaved trees on the hill: a trunk that forks into limbs, a cluster of leaves on each twig.
  for (let i = 0; i < 54; i++) {
    let x = (R() - .5) * TILE; const z = 14.5 + R() * R() * 45, h = 4.2 + R() * 4; if (Math.abs(x) < 10 && z < 18) continue;
    // No tree grows through a house: one that would stand too close moves to its side.
    for (const [hx, hz, hw, hd] of HOUSES) { const m = h * .5; if (Math.abs(x - hx) < hw + m && Math.abs(z - hz) < hd + m) x = hx + (x < hx ? -1 : 1) * (hw + m); }
    const y = landH(x, z), w = R() * 6.28, bx = (R() - .5) * .16, bz = (R() - .5) * .16, at = t => [x + h * (bx * t + .035 * Math.sin(t * 6 + w)), y - .3 + h * .78 * t, z + h * (bz * t + .035 * Math.cos(t * 5 + w))], T = []; for (let j = 0; j <= 6; j++) T.push(at(j / 6)); const C = [.40, .33, .30], far = z > 34;
    P.tube(T, T.map((_, j) => h * (.034 - .026 * j / 6) * (j ? 1 : 1.5)), far ? 5 : 8, C, 12); const top = at(1), n = far ? 5 : 7; blob([top[0], top[1] + h * .06, top[2]], h * .19, 62, h * .0185, .8);
    for (let j = 0; j < n; j++) {
      const t = .42 + .50 * j / (n - 1), a = j * 2.4 + w, l = h * (.40 - .20 * t) * (.8 + .4 * R()), o = at(t), e = [o[0] + Math.cos(a) * l, o[1] + l * (.50 + .25 * R()), o[2] + Math.sin(a) * l], m = [mix(o[0], e[0], .55), mix(o[1], e[1], .38), mix(o[2], e[2], .55)];
      P.tube([o, m, e], [h * .013, h * .009, h * .004], far ? 4 : 5, C, 12); blob(e, h * .165, 66, h * .0185, .78); if (!far || j % 2) { const b = a + 1.1; blob([m[0] + Math.cos(b) * l * .42, m[1] + l * .20, m[2] + Math.sin(b) * l * .42], h * .13, 44, h * .0185, .8); }
    }
  }
  const set = toCells(leaves, 8); return { ...set, leaves: set.data, mesh: P.done() };
};
