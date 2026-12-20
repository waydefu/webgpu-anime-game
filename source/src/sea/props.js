// Things people built: track, station, train. Each is one mesh, 10 floats per vertex: position, normal, colour, kind + light.
// Kinds: 0 paint, 1 boards, 2 metal, 3 concrete, 4 ballast, 5 velvet, 6 lamp, 7 plant (sways), 8 hand straps (swing), 9 wire,
// 10 / 11 door leaves on the +z / -z side, 12 upright timber. The fraction is how open the place is to the sky (0 dark corner, .9 outside).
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
  const tube = (pts, r, sides, col, k = 2) => {
    let prev = null; pts.forEach((p, i) => {
      const d = norm((pts[i + 1] || p).map((x, q) => x - (pts[i - 1] || p)[q])), a = norm(cross(d, Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), b = cross(d, a), ring = [];
      for (let j = 0; j < sides; j++) { const t = j / sides * 6.2832, n = [0, 1, 2].map(q => a[q] * Math.cos(t) + b[q] * Math.sin(t)); ring.push(vert(p.map((x, q) => x + n[q] * r), n, col, k)); }
      if (prev) for (let j = 0; j < sides; j++) { const q = (j + 1) % sides; ix.push(prev[j], ring[j], prev[q], prev[q], ring[j], ring[q]); } prev = ring;
    });
  };
  const disc = (c, r, axis, h, sides, col, k = 2) => { const p = [0, 0, 0]; p[axis] = h; tube([c.map((x, i) => x - p[i]), c.map((x, i) => x + p[i])], r, sides, col, k); for (const s of [-1, 1]) { const n = [0, 0, 0]; n[axis] = s; const o = vert(c.map((x, i) => x + p[i] * s), n, col, k), R = []; for (let j = 0; j < sides; j++) { const t = j / sides * 6.2832, q = [0, 0, 0]; q[(axis + 1) % 3] = Math.cos(t) * r; q[(axis + 2) % 3] = Math.sin(t) * r; R.push(vert(c.map((x, i) => x + p[i] * s + q[i]), n, col, k)); } for (let j = 0; j < sides; j++) ix.push(o, R[j], R[(j + 1) % sides]); } };
  // Draw what f makes turned by a about +y and moved to p.
  const at = (p, a, f) => { const c = Math.cos(a), s = Math.sin(a), o = [place, turn], r = q => [q[0] * c + q[2] * s, q[1], -q[0] * s + q[2] * c]; place = q => r(q).map((x, i) => x + p[i]); turn = r; f(); [place, turn] = o; };
  return { box, tube, quad, disc, at, vert, ix, v, lit(l, f) { const o = light; light = l; f(); light = o; }, done: mb.done };
};
const WHITE = [.95, .95, .92], CREAM = [.97, .92, .79], TEAL = [.15, .43, .53], STEEL = [.66, .70, .74], DARK = [.20, .21, .24], TIMBER = [.47, .36, .29];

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
  // Houses up the hill.
  for (const [x, z, w, d, c] of [[-46, 22, 4.2, 3.2, [.30, .42, .56]], [-27, 27, 3.8, 3.4, [.55, .36, .30]], [31, 23, 4.4, 3.2, [.36, .40, .46]], [44, 31, 3.8, 3.2, [.30, .44, .56]], [8, 34, 4.6, 3.6, [.58, .40, .32]]]) {
    const y = landH(x, z) - .8; P.box([x, y + 2.6, z], [w, 2.6, d], R() < .5 ? WHITE : [.93, .88, .78], 0, .03);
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

const buildStation = () => {
  const P = props(), R = rng(3), D = DECK, stroke = (x0, y0, w, h, t, z, n, col) => ([a, b, c, d]) => { const p = [x0 + a * w, y0 + b * h], q = [x0 + c * w, y0 + d * h], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, u = [(q[0] - p[0]) / l * t, (q[1] - p[1]) / l * t]; P.quad([p[0] - u[0] - u[1], p[1] - u[1] + u[0], z], [p[0] - u[0] + u[1], p[1] - u[1] - u[0], z], [q[0] + u[0] + u[1], q[1] + u[1] - u[0], z], [q[0] + u[0] - u[1], q[1] + u[1] + u[0], z], n, col); };
  // Platform: edge stones, tarmac, the dotted white line.
  P.box([0, D - .75, 1.95], [17, .75, 2.28], [.60, .59, .58], 3, .02); P.box([0, D - .02, -.16], [17, .05, .19], [.80, .79, .76], 3, .015);
  for (let i = 0; i < 38; i++) P.box([-16.6 + i * .9, D + .002, .42], [.14, .004, .14], [.93, .92, .86], 0, .002);
  for (const s of [-1, 1]) { const x = s * 17; P.quad([x, D, -.33], [x, D, 4.2], [x + s * 4, GROUND + .1, 4.2], [x + s * 4, GROUND + .1, -.33], norm([s * .3, 1, 0]), [.60, .59, .58], 3); }
  // Shelter: three timber posts on concrete feet, braces, gable roof of corrugated sheet.
  const zs = 1.75, eave = D + 2.52, ridge = D + 2.95, hw = 1.62, hl = 4.95;
  for (const x of [-3.9, 0, 3.9]) {
    P.box([x, D + .36, zs], [.15, .36, .17], [.62, .50, .45], 3, .03); P.box([x, D + 1.55, zs], [.065, 1.2, .065], TIMBER, 12);
    for (const s of [-1, 1]) { P.tube([[x, D + 1.72, zs], [x, eave + .02, zs + s * 1.05]], .042, 4, TIMBER, 12); if (Math.abs(x + s * .9) < 4.6) P.tube([[x, D + 1.85, zs], [x + s * .85, ridge - .12, zs]], .036, 4, TIMBER, 12); }
    P.box([x, eave + .03, zs], [.05, .055, hw - .1], TIMBER, 1);
  }
  P.box([0, ridge - .08, zs], [hl - .1, .06, .05], TIMBER, 1); for (const s of [-1, 1]) { P.box([0, eave + .06, zs + s * 1.05], [hl - .1, .05, .04], TIMBER, 1); P.box([0, eave - .02, zs + s * (hw - .02)], [hl, .07, .018], [.40, .30, .25], 1); }
  for (let i = 0; i < 17; i++) for (const s of [-1, 1]) { const x = -hl + .2 + i * (2 * hl - .4) / 16; P.tube([[x, ridge - .03, zs], [x, eave + .05, zs + s * (hw - .03)]], .022, 4, [.42, .32, .26], 1); }
  const n = 150; for (const s of [-1, 1]) for (const under of [0, 1]) for (let i = 0; i < n; i++) { const X = k => -hl + k * 2 * hl / n, w = k => .016 * Math.cos(k * Math.PI * .5), up = norm([0, 1, s * .27]), y = under * .022, q = (k, r) => [X(k), (r ? eave : ridge) + w(k) - y + .03, zs + s * r * hw], N = k => norm([.35 * Math.sin(k * Math.PI * .5), up[1], up[2]]).map(t => under ? -t : t), c = under ? [.45, .35, .29] : [.50, .48, .47], a = [P.vert(q(i, 0), N(i), c, under), P.vert(q(i + 1, 0), N(i + 1), c, under), P.vert(q(i, 1), N(i), c, under), P.vert(q(i + 1, 1), N(i + 1), c, under)]; P.ix.push(a[0], a[1], a[2], a[2], a[1], a[3]); }
  P.tube([[-hl, ridge + .05, zs], [hl, ridge + .05, zs]], .05, 8, [.46, .45, .45], 2);
  // Bench with blue slats, facing the sea.
  for (const x of [1.95]) { for (let i = 0; i < 4; i++) P.box([x, D + .42, zs - .36 + i * .10], [1.62, .016, .040], [.20, .44, .68], 1, .008); for (const q of [-1.3, 0, 1.3]) P.box([x + q, D + .20, zs - .21], [.05, .20, .17], [.70, .68, .65], 3); }
  // Planters along the back of the platform.
  for (const [x, z, k] of PLANTERS) { const c = k % 2 ? [.74, .42, .32] : [.80, .50, .38]; P.box([x, D + .11, z], [.46, .11, .13], c, 0, .03); P.box([x, D + .205, z], [.49, .022, .155], c, 0, .015); P.box([x, D + .20, z], [.43, .015, .10], [.30, .23, .19], 4); }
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
  for (const [x, z] of [[23.2, .6], [28.8, -4.0]]) { const y = landH(x, z); for (let i = 0; i < 9; i++) P.tube([[x, y + i * .34, z], [x, y + (i + 1) * .34, z]], .06, 8, i % 2 ? [.16, .16, .18] : [.96, .74, .14], 0); for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const a = (k - 2) * .24; P.box([x + a * .8, y + 2.95 + a * s * .72, z + .07], [.10, .075, .012], k % 2 ? [.16, .16, .18] : [.96, .74, .14], 0); } for (const s of [-1, 1]) { P.disc([x + s * .24, y + 2.1, z + .06], .17, 2, .03, 14, DARK, 2); P.disc([x + s * .24, y + 2.1, z + .10], .10, 2, .02, 12, [.85, .12, .10], 6); } P.box([x, y + 2.1, z], [.26, .03, .03], DARK, 2); }
  // Sunflowers on both sides of the way out.
  const flower = (x, z, h) => {
    const y = landH(x, z), a = R() * .7 - .35 + Math.PI * .02, lean = (R() - .5) * .2, c = [x + lean, y + h, z + .05], q = []; for (let i = 0; i <= 5; i++) { const t = i / 5; q.push([x + lean * t * t, y + h * t, z + .05 * t * t]); } P.tube(q, .016, 5, [.36, .52, .24], 7);
    for (let i = 0; i < 6; i++) { const t = .22 + i * .115, b = i * 2.4 + R(), l = .15 + .08 * R(), p = [x + lean * t * t, y + h * t, z], d = [Math.cos(b), .35, Math.sin(b)], s = [-Math.sin(b) * .5, 0, Math.cos(b) * .5], g = [[.34, .54, .24], [.42, .62, .28]][i % 2], e = (f, w, dy) => p.map((o, k) => o + d[k] * l * f + s[k] * l * w + (k === 1 ? dy : 0)); P.quad(e(0, 0, 0), e(.5, .55, .02), e(1.25, 0, -.09), e(.5, -.55, .02), [0, 1, 0], g, 7); }
    const f = norm([Math.sin(a), .12, -Math.cos(a) * (R() < .7 ? -1 : 1)]), u = norm(cross([0, 1, 0], f)), w = cross(f, u), r = .075 + .025 * R(), pt = (t, rr, o) => c.map((b, k) => b + (u[k] * Math.cos(t) + w[k] * Math.sin(t)) * rr + f[k] * o);
    for (let l = 0; l < 2; l++) for (let i = 0; i < 15; i++) { const t = (i + l * .5) / 15 * 6.2832, e = .16; P.quad(pt(t, r * .8, .01), pt(t - e, r * 1.55, .02 - l * .01), pt(t, r * (2.25 - l * .15), -.015 + l * .02), pt(t + e, r * 1.55, .02 - l * .01), f, l ? [1, .80, .16] : [.98, .70, .10], 7); }
    const o = P.vert(pt(0, 0, .035), f, [.30, .19, .12], 7), ring = []; for (let i = 0; i < 12; i++) ring.push(P.vert(pt(i / 12 * 6.2832, r, .012), f, [.44, .28, .14], 7)); for (let i = 0; i < 12; i++) P.ix.push(o, ring[i], ring[(i + 1) % 12]);
  };
  for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1, x = s > 0 ? 2.9 + R() * 5.5 : -4.3 - R() * 5, z = 5.6 + R() * 2.6; flower(x, z, 1.05 + R() * .65); }
  return P.done();
};

// One car of the train, cab at +x. Origin: middle of the floor. The second car is the same one turned round.
const CAR = 12, SEATS = [[3.82, -.42], [-1.72, -5.62]], DOORS = [4.45, -1.05];
const buildCar = () => {
  const P = props(), G = props(), L = CAR / 2, W = 1.2, sill = .80, head = 1.72, top = 2.06, rows = [3.39, 2.53, 1.70, .87, .01, -2.15, -2.99, -3.83, -4.67, -5.38], IN = .52, lining = [.93, .91, .84];
  const gaps = [...rows.map((x, i) => [x - (i === 9 ? .27 : .37), x + (i === 9 ? .27 : .37), sill]), ...DOORS.map(x => [x - .5, x + .5, 0]), [5.22, 5.62, sill]].sort((a, b) => a[0] - b[0]);
  for (const s of [-1, 1]) {
    const wall = (x0, x1, y0, y1, c) => { if (x1 - x0 < .004) return; const m = [(x0 + x1) / 2, (y0 + y1) / 2], h = [(x1 - x0) / 2, (y1 - y0) / 2]; P.box([m[0], m[1], s * (W - .02)], [...h, .02], c, 0, .004); P.lit(IN, () => P.box([m[0], m[1], s * (W - .065)], [...h, .022], lining, 0, .004)); };
    let x = -L; for (const [a, b, y] of gaps) { wall(x, a, sill, head, CREAM); wall(x, a, -.02, sill, TEAL); if (y) wall(a, b, -.02, sill, TEAL); x = b; } wall(x, L - .34, sill, head, CREAM); wall(x, L - .34, -.02, sill, TEAL);
    wall(-L, L - .34, head, top, CREAM); P.box([0, -.20, s * (W - .03)], [L - .1, .19, .03], TEAL, 0); P.box([-.17, sill + .012, s * (W + .004)], [L - .2, .016, .008], [.98, .95, .86], 0, .003); P.box([-.17, top + .01, s * (W + .02)], [L - .2, .025, .03], [.62, .64, .64], 2);
    for (const [a, b, y] of gaps) if (y) { const m = (a + b) / 2, h = (b - a) / 2; for (const [c, d] of [[[m, sill + .012], [h, .014]], [[m, head - .012], [h, .014]], [[a + .012, (sill + head) / 2], [.014, .46]], [[b - .012, (sill + head) / 2], [.014, .46]], [[m, 1.36], [h, .012]]]) P.lit(.7, () => P.box([...c, s * (W - .05)], [...d, .030], STEEL, 2, .004)); G.quad([a, sill, s * (W - .04)], [b, sill, s * (W - .04)], [b, head, s * (W - .04)], [a, head, s * (W - .04)], [0, 0, s], WHITE); }
    // Doors.
    for (const x of DOORS) { const k = s > 0 ? 10 : 11, leaf = (c, h, col, kind = k) => { P.box([c[0], c[1], s * (W - .058)], [h[0], h[1], .016], col, kind, .004); }; leaf([x, .42], [.49, .42], STEEL); leaf([x, 1.83], [.49, .12], STEEL); leaf([x - .40, 1.28], [.09, .46], STEEL); leaf([x + .40, 1.28], [.09, .46], STEEL);
      G.quad([x - .32, .83, s * (W - .058)], [x + .32, .83, s * (W - .058)], [x + .32, 1.72, s * (W - .058)], [x - .32, 1.72, s * (W - .058)], [0, 0, s], WHITE, k); P.box([x, head + .16, s * (W - .02)], [.5, .16, .02], CREAM, 0, .004); P.lit(IN, () => P.box([x, head + .23, s * (W - .075)], [.56, .09, .03], lining, 0)); }
    // Seats: green velvet, rails at the ends, luggage rack, straps.
    P.lit(.46, () => { for (const [b, a] of SEATS) {
      const m = (a + b) / 2, h = (b - a) / 2; P.box([m, .40, s * .86], [h, .075, .235], [.20, .52, .30], 5, .045); P.box([m, .66, s * 1.055], [h, .21, .055], [.20, .52, .30], 5, .04); P.box([m, .165, s * .93], [h - .02, .165, .155], [.55, .56, .55], 2);
      for (const x of [a - .02, b + .02]) P.tube([[x, 0, s * .66], [x, .50, s * .64], [x, .74, s * .70], [x, .83, s * .84], [x, .85, s * 1.10]], .016, 8, STEEL);
      for (let i = 0; i < 5; i++) P.tube([[a, 1.80 + .008 * i, s * (.80 + i * .07)], [b, 1.80 + .008 * i, s * (.80 + i * .07)]], .008, 5, STEEL); for (let x = a + .2; x < b; x += .86) P.tube([[x, 1.80, s * 1.12], [x, 1.79, s * .78]], .011, 5, STEEL);
      P.tube([[a, 1.96, s * .60], [b, 1.96, s * .60]], .015, 6, STEEL);
      for (let x = a + .25; x < b - .1; x += .43) { P.box([x, 1.82, s * .60], [.012, .14, .003], [.90, .88, .80], 8, .002); const q = []; for (let i = 0; i <= 12; i++) { const t = i / 12 * 6.2832; q.push([x + Math.sin(t) * .052, 1.625 - Math.cos(t) * .052, s * .60]); } P.tube(q, .009, 5, [.96, .95, .90], 8); }
    } });
  }
  // Roof, ceiling, floor.
  const arc = (r, h, y) => { const q = []; for (let i = 0; i <= 14; i++) { const t = (i / 14 - .5) * 2; q.push([r * Math.sin(t * 1.5), y + h * Math.cos(t * 1.5) ** .8]); } return q; };
  const vault = (q, x0, x1, c, k, f) => { for (let i = 0; i < q.length - 1; i++) { const nn = j => { const a = q[Math.max(0, j - 1)], b = q[Math.min(q.length - 1, j + 1)]; return norm([0, b[0] - a[0], a[1] - b[1]]).map(t => t * f); }, a = P.vert([x0, q[i][1], q[i][0]], nn(i), c, k), b = P.vert([x1, q[i][1], q[i][0]], nn(i), c, k), d = P.vert([x0, q[i + 1][1], q[i + 1][0]], nn(i + 1), c, k), e = P.vert([x1, q[i + 1][1], q[i + 1][0]], nn(i + 1), c, k); P.ix.push(a, b, d, d, b, e); } };
  vault(arc(W + .02, .36, top), -L, L - .05, [.62, .66, .68], 0, 1); P.lit(.55, () => vault(arc(W - .085, .26, top - .10), -L, L - .95, [.95, .94, .89], 0, -1));
  P.lit(.62, () => { P.box([-.45, 2.175, 0], [L - .7, .012, .20], [.80, .80, .76], 2, .004); for (const s of [-1, 1]) for (let x = -4.8; x < 5; x += 1.6) P.box([x, 2.13, s * .52], [.55, .022, .045], [1, 1, .96], 6); });
  P.lit(.50, () => { P.box([-.4, -.02, 0], [L - .5, .02, W - .08], [.56, .43, .32], 1, .002); P.box([L - .5, -.02, 0], [.45, .02, W - .1], [.4, .4, .4], 3, .002); });
  P.box([0, -.30, 0], [L - .1, .10, W - .06], DARK, 2);
  // Ends: the cab with three windows, the gangway.
  const nose = t => [L - .34 + .40 * Math.cos(t) ** .6, (W - .0) * Math.sin(t)], col = (t0, t1, y0, y1, c, inner) => { for (let i = 0; i < 4; i++) { const a = nose(mix(t0, t1, i / 4)), b = nose(mix(t0, t1, (i + 1) / 4)), n = norm([b[1] - a[1], 0, a[0] - b[0]]), q = inner ? .05 : 0; P.quad([a[0] - q, y0, a[1] * (1 - q)], [b[0] - q, y0, b[1] * (1 - q)], [b[0] - q, y1, b[1] * (1 - q)], [a[0] - q, y1, a[1] * (1 - q)], inner ? n.map(x => -x) : n, c); } }, e = 1.5707;
  for (const q of [0, 1]) { const c = q ? lining : TEAL, d = q ? lining : CREAM; col(-e, e, -.38, .86, c, q); col(-e, e, 1.74, top + .02, d, q); for (const [a, b] of [[-e, -1.12], [-.50, -.42], [.42, .50], [1.12, e]]) col(a, b, .86, 1.74, d, q); }
  for (const [a, b] of [[-1.12, -.50], [-.42, .42], [.50, 1.12]]) { const p = nose(a), q = nose(b), n = norm([q[1] - p[1], 0, p[0] - q[0]]); G.quad([p[0], .86, p[1]], [q[0], .86, q[1]], [q[0], 1.74, q[1]], [p[0], 1.74, p[1]], n, WHITE); P.lit(.7, () => { P.tube([[p[0], .87, p[1]], [q[0], .87, q[1]]], .016, 5, STEEL); P.tube([[p[0], 1.73, p[1]], [q[0], 1.73, q[1]]], .016, 5, STEEL); }); }
  { const q = arc(W + .02, .36, top), m = P.vert([L + .04, top, 0], [1, .2, 0], [.62, .66, .68], 0), r = q.map(p => P.vert([L - .05, p[1], p[0]], [.5, .8, 0], [.62, .66, .68], 0)), f = []; for (let i = 0; i <= 14; i++) { const t = nose((i / 14 - .5) * 3.14); f.push(P.vert([t[0], top, t[1]], [.8, .5, 0], [.62, .66, .68], 0)); } for (let i = 0; i < 14; i++) P.ix.push(r[i], r[i + 1], f[i], f[i], r[i + 1], f[i + 1]); }
  for (const s of [-1, 1]) { P.disc([L + .0, .30, s * .72], .105, 0, .06, 16, [.98, .95, .82], 6); P.disc([L - .02, .30, s * .72], .125, 0, .055, 16, STEEL); P.box([L - .10, .06, s * .86], [.05, .05, .06], [.80, .16, .12], 6); }
  P.box([L + .055, 1.95, 0], [.02, .075, .34], [.14, .16, .20], 0); P.box([L + .05, .30, 0], [.02, .05, .16], [.98, .95, .86], 0);
  P.lit(.5, () => { const x = L - .92; for (const z of [-.80, .80]) { P.box([x, .50, z], [.025, .50, .34], lining, 0); P.box([x, 1.90, z], [.025, .17, .34], lining, 0); } P.box([x, .50, 0], [.02, .50, .44], [.84, .82, .75], 0); P.box([x, 1.90, 0], [.02, .17, .44], lining, 0); for (const z of [-1.1, -.45, .45, 1.1]) P.box([x, 1.36, z], [.02, .38, .035], lining, 0); P.box([L - .38, .70, 0], [.16, .10, .62], [.36, .42, .44], 2, .03); });
  for (const s of [-1, 1]) { P.box([-L + .03, 1.02, s * .80], [.03, 1.04, .38], TEAL, 0); P.lit(.5, () => P.box([-L + .085, 1.02, s * .78], [.022, 1.04, .36], lining, 0)); } P.lit(.4, () => { for (let i = 0; i < 6; i++) for (const s of [-1, 1]) P.box([-L - .03 - i * .05, .98, s * (.46 + (i % 2) * .05)], [.028, 1.02, .05], [.30, .31, .33], 5, .02); P.box([-L - .15, 2.02, 0], [.17, .04, .52], [.30, .31, .33], 5); P.box([-L - .10, -.015, 0], [.2, .012, .46], STEEL, 2); });
  // Hanging notices, plain shapes only.
  P.lit(.6, () => { for (const [x, c] of [[2.6, [.98, .97, .93]], [.2, [.30, .60, .78]], [-3.4, [.97, .86, .62]]]) for (const z of [-.24, .24]) { P.box([x, 1.90, z], [.004, .135, .20], c, 0, .002); P.box([x, 1.94, z], [.0052, .02, .15], [.24, .40, .56], 0, .001); P.box([x, 1.86, z], [.0052, .045, .12], z > 0 ? [.95, .62, .46] : [.46, .72, .66], 0, .001); } });
  // Underneath and on the roof.
  for (const x of [-4.35, 3.6]) { P.box([x, -.62, 0], [1.15, .16, .80], [.26, .26, .28], 2, .04); for (const q of [-.82, .82]) for (const s of [-1, 1]) P.disc([x + q, -.65, s * .56], .40, 2, .05, 20, [.50, .42, .38], 2); }
  P.box([-.5, -.62, .5], [1.1, .20, .34], [.32, .33, .34], 2, .03); P.box([.4, -.60, -.6], [.8, .18, .3], [.32, .33, .34], 2, .03); P.box([-.6, 2.50, 0], [1.3, .12, .62], [.74, .76, .76], 2, .06);
  return { mesh: P.done(), glass: G.done() };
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
// The pantograph, on one car only.
const buildPantograph = () => { const P = props(), y = 2.46, h = RAIL_Y + 4.43 - FLOOR; for (const s of [-1, 1]) { P.tube([[2.2, y, s * .55], [3.4, y, s * .55]], .03, 6, STEEL); P.tube([[2.2, y, s * .5], [3.05, (y + h) / 2, s * .42], [2.8, h, s * .30]], .020, 6, STEEL); P.tube([[3.4, y, s * .5], [2.55, (y + h) / 2, s * .42], [2.8, h, s * .30]], .020, 6, STEEL); } P.box([2.8, h + .01, 0], [.05, .02, .62], STEEL, 2); return P.done(); };
// Grandmother's small leather suitcase. Origin: middle of the bottom.
const buildBag = () => { const P = props(), c = [.55, .33, .21]; P.box([0, .16, 0], [.21, .15, .065], c, 0, .03); for (const s of [-1, 1]) { P.box([s * .12, .16, 0], [.014, .153, .069], [.36, .21, .15], 0, .006); P.box([s * .12, .20, .071], [.018, .018, .004], [.90, .78, .46], 2, .002); P.box([s * .195, .16, 0], [.02, .152, .067], [.46, .27, .18], 0, .02); } P.tube([[-.06, .31, 0], [-.05, .345, 0], [.05, .345, 0], [.06, .31, 0]], .010, 6, [.36, .21, .15], 0); return P.done(); };

// Pines and shrubs of one tile as leaf instances, trunks as a mesh. See LEAF in shaders.js.
const buildTrees = keep => {
  const R = rng(17), Q = rng(18), leaves = [], P = props();
  const blob = (c, rad, n, size, squash, centre) => { for (let i = 0; i < n / keep; i++) { const d = norm([Q() - .5, (Q() - .42) * .85, Q() - .5]), q = Q() ** .45, p = c.map((x, k) => x + d[k] * rad * q * (k === 1 ? squash : 1)), o = norm(p.map((x, k) => x - centre[k])); leaves.push([...p, size * (.65 + .7 * Q()) * Math.sqrt(Math.min(keep, 3)), ...norm(d.map((x, k) => x * 1.1 + o[k] * .35)), 1.02 + .96 * clamp(q * .55 + .45 * Q())]); } };
  for (const [x, z, h] of [[-57, -7.5, 3.3], [-40, -8.6, 3.0], [-33, -6.8, 2.6], [-24, -8.2, 3.6], [-12.5, -7.6, 2.7], [12, -8.4, 3.0], [22, -7.0, 2.5], [36, -8.2, 3.5], [43, -7.2, 2.7], [54, -8.6, 3.2]]) {
    const y = landH(x, z), q = [[x, y - .2, z], [x + .15, y + h * .4, z + .1], [x + .45, y + h * .8, z + .25]]; P.tube(q, .07, 6, [.36, .28, .26], 1);
    for (let i = 0; i < 7; i++) { const t = .45 + i * .085, a = i * 2.4 + R(), r = (1.15 - t) * h * .42; blob([x + .4 * t + Math.cos(a) * r, y + h * t, z + .2 * t + Math.sin(a) * r], h * .20, 90, .045, .55, [x, y + h * .5, z]); }
  }
  for (let i = 0; i < 46; i++) { const x = (R() - .5) * TILE, z = mix(-10.2, -4.9, R()); if (Math.abs(x) < 9) continue; const s = .35 + R() * .55, y = landH(x, z); for (let j = 0; j < 3; j++) blob([x + (R() - .5) * s * 1.4, y + s * .35, z + (R() - .5) * s], s * .6, 60, .030, .8, [x, y, z]); }
  for (let i = 0; i < 58; i++) { const x = (R() - .5) * TILE, z = 13.5 + R() * R() * 46, h = 4 + R() * 4; if (Math.abs(x) < 10 && z < 17) continue; const y = landH(x, z); P.tube([[x, y - .3, z], [x + .1, y + h * .5, z]], h * .028, 5, [.36, .29, .27], 1); for (let j = 0; j < 8; j++) { const a = R() * 6.2832, u = R(), r = R() ** .5 * h * .34 * (1 - .6 * u * u); blob([x + Math.cos(a) * r, y + h * (.35 + .5 * u), z + Math.sin(a) * r], h * .19, 70, h * .023, .75, [x, y + h * .5, z]); } }
  const set = toCells(leaves, 8); return { ...set, leaves: set.data, mesh: P.done() };
};
