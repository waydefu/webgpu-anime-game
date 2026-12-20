// The train. One car, cab at +x; the second car is the same one turned round. Origin: middle of the floor, rails 1.05 m below.
// `mesh` = what gives the car its shape and shadow, `fine` = small parts, drawn only near by and without a shadow, `glass` = panes.
const CAR = 12, SEATS = [[3.82, -.42], [-1.72, -5.62]], DOORS = [4.45, -1.05];
const buildCar = () => {
  const P = props(), D = props(), G = props(), L = CAR / 2, W = 1.2, sill = .80, head = 1.72, band = 1.80, top = 2.06, IN = .52, e = Math.PI / 2;
  const rows = [3.39, 2.53, 1.70, .87, .01, -2.15, -2.99, -3.83, -4.67, -5.38], lining = [.93, .91, .84], RUBBER = [.15, .15, .17], CHROME = [.78, .80, .82], IRON = [.33, .30, .28], ROOF = [.50, .54, .56], INK = [.16, .20, .30];
  const both = (o, a, f) => P.at(o, a, () => D.at(o, a, f)), inner = (l, f) => P.lit(l, () => D.lit(l, f)), digits = (o, a, h, c) => D.at(o, a, () => [...'IOI'].forEach((ch, i) => LATIN[ch].forEach(pen(D)(-h * .95 + i * h * .7, 0, h * .5, h, h * .09, 0, [0, 0, 1], c))));
  const gaps = [...rows.map((x, i) => [x - (i === 9 ? .27 : .37), x + (i === 9 ? .27 : .37), sill]), ...DOORS.map(x => [x - .5, x + .5, 0]), [5.22, 5.62, sill]].sort((a, b) => a[0] - b[0]);

  // A printed sheet: f draws rectangles and discs in the unit square that lies at o and spans U and V.
  const sheet = (o, U, V, n, f) => { let h = 0; const at = (u, v) => o.map((x, i) => x + U[i] * u + V[i] * v + n[i] * h); f((u0, v0, u1, v1, c) => { D.quad(at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1), n, c); h += .0008; }, (u, v, r, c) => { const l = Math.hypot(...U) / Math.hypot(...V), m = D.vert(at(u, v), n, c, 0), q = []; for (let i = 0; i < 12; i++) q.push(D.vert(at(u + Math.cos(i * .5236) * r / l, v + Math.sin(i * .5236) * r), n, c, 0)); for (let i = 0; i < 12; i++) D.ix.push(m, q[i], q[(i + 1) % 12]); h += .0008; }); };
  const POSTER = [
    (r, d) => { r(0, 0, 1, 1, [.52, .78, .92]); d(.72, .70, .13, [1, .96, .80]); r(0, 0, 1, .42, [.16, .46, .68]); r(0, .36, 1, .42, [.36, .70, .82]); r(.06, .10, .50, .18, [.97, .97, .94]); r(.06, .24, .36, .28, [.97, .97, .94]); d(.30, .52, .10, [.96, .96, .95]); r(.16, .42, .44, .50, [.86, .36, .28]); },
    (r, d) => { r(0, 0, 1, 1, [.15, .17, .34]); for (const [u, v, s, c] of [[.30, .66, .20, [.96, .62, .42]], [.66, .56, .25, [.95, .82, .48]], [.50, .80, .12, [.60, .80, .92]]]) { d(u, v, s, c); d(u, v, s * .72, [.15, .17, .34]); d(u, v, s * .50, c); d(u, v, s * .24, [.98, .95, .88]); } r(.10, .08, .90, .18, [.95, .92, .84]); r(.10, .23, .56, .27, [.84, .60, .50]); },
    (r, d) => { r(0, 0, 1, 1, [.97, .93, .82]); for (const [u, v] of [[.24, .56], [.50, .64], [.76, .54]]) { d(u, v, .17, [.95, .62, .22]); d(u + .03, v + .05, .07, [.98, .78, .42]); r(u - .01, v + .15, u + .09, v + .21, [.36, .58, .30]); } r(.08, .24, .92, .29, [.40, .30, .26]); r(.08, .10, .60, .17, [.86, .40, .30]); },
    (r, d) => { r(0, 0, 1, 1, [.95, .96, .95]); r(0, .80, 1, 1, [.16, .46, .58]); for (let i = 0; i < 4; i++) r(.08, .64 - i * .14, i % 2 ? .70 : .90, .69 - i * .14, [.46, .48, .52]); d(.84, .22, .10, [.92, .56, .42]); },
  ];

  for (const s of [-1, 1]) {
    const wall = (x0, x1, y0, y1, c) => { if (x1 - x0 < .004) return; const m = [(x0 + x1) / 2, (y0 + y1) / 2], h = [(x1 - x0) / 2, (y1 - y0) / 2]; P.box([m[0], m[1], s * (W - .02)], [...h, .02], c, 0, .004); P.lit(IN, () => P.box([m[0], m[1], s * (W - .065)], [...h, .022], lining, 0, .004)); };
    const E = L - .32; let x = -L; // a little way into the rounded end, so that no light comes through the joint
    for (const [a, b, y] of gaps) { wall(x, a, sill, head, CREAM); wall(x, a, -.02, sill, TEAL); if (y) wall(a, b, -.02, sill, TEAL); x = b; } wall(x, E, sill, head, CREAM); wall(x, E, -.02, sill, TEAL);
    x = -L; for (const q of [...DOORS].reverse()) { wall(x, q - .5, head, band, CREAM); x = q + .5; } wall(x, E, head, band, CREAM); wall(-L, E, band, top, TEAL); P.box([-.16, -.11, s * (W - .03)], [L - .16, .11, .03], TEAL, 0);
    // Mouldings under and over the windows, and the gutter of the roof.
    for (const [a, b] of [[-L, DOORS[1] - .5], [DOORS[1] + .5, DOORS[0] - .5], [DOORS[0] + .5, L - .34]]) P.box([(a + b) / 2, sill - .004, s * (W + .004)], [(b - a) / 2, .014, .009], [.98, .95, .86], 0, .004); D.box([-.17, band, s * (W + .002)], [L - .17, .007, .005], [.98, .95, .86], 0, .002); P.box([-.17, top + .01, s * (W + .02)], [L - .17, .022, .03], [.42, .46, .48], 0);
    for (const [a, b, y] of gaps) if (y) {
      const m = (a + b) / 2, h = (b - a) / 2, r = .07;
      for (const [c, d] of [[[m, sill + .010], [h, .012]], [[m, head - .010], [h, .012]], [[a + .010, (sill + head) / 2], [.012, .46]], [[b - .010, (sill + head) / 2], [.012, .46]], [[m, 1.36], [h, .013]]]) P.lit(.7, () => P.box([...c, s * (W - .05)], [...d, .026], CHROME, 2, .004));
      // Rounded openings with a black seal outside, bright metal inside, and the two catches of the lower sash.
      D.corners(a, b, sill, head, r, s * (W + .0005), s, CREAM); D.frame(a - .004, b + .004, sill - .004, head + .004, r, s * (W + .0015), s, .022, .05, RUBBER);
      inner(.6, () => { D.corners(a, b, sill, head, r, s * (W - .088), -s, lining); D.frame(a - .018, b + .018, sill - .016, head + .018, r + .016, s * (W - .0895), -s, .030, .03, CHROME, 2); for (const q of [-.6, .6]) D.box([m + q * h, 1.375, s * (W - .090)], [.022, .012, .012], CHROME, 2, .003); });
      G.quad([a, sill, s * (W - .04)], [b, sill, s * (W - .04)], [b, head, s * (W - .04)], [a, head, s * (W - .04)], [0, 0, s], WHITE);
    }

    // Doors: one leaf each, that slides back along -x inside the wall. Painted like the body outside, bare metal inside.
    for (const x of DOORS) {
      const k = s > 0 ? 10 : 11, m = s > 0 ? 16 : 17, zo = s * (W - .050), zi = s * (W - .066), y0 = .84, y1 = 1.60, hw = .30;
      const skin = (z, col, kind) => { const c = y => typeof col === 'function' ? col(y) : col, b = (u, v, hu, hv) => P.box([x + u, v, z], [hu, hv, .008], c(v), kind, .003); b(0, .40, .49, .40); b(0, .82, .49, .02); b(0, 1.79, .49, .19); b(-.395, 1.22, .095, .38); b(.395, 1.22, .095, .38); };
      skin(zo, y => y < sill ? TEAL : CREAM, k); P.lit(.6, () => skin(zi, [.70, .73, .76], m));
      const zf = s * (W - .0415); D.corners(x - hw, x + hw, y0, y1, .11, zf, s, CREAM, k); D.frame(x - hw - .006, x + hw + .006, y0 - .006, y1 + .006, .115, s * (W - .0405), s, .024, .03, RUBBER, k); D.box([x, sill, zf], [.49, .007, .003], [.98, .95, .86], k, .002);
      D.box([x + .488, .86, s * (W - .058)], [.014, .86, .0175], RUBBER, k, .005); D.box([x + .40, .62, zf], [.030, .075, .004], CHROME, m, .004); D.box([x + .40, .62, s * (W - .040)], [.018, .055, .002], RUBBER, k, .001);
      inner(.6, () => { const z = s * (W - .0755); D.corners(x - hw, x + hw, y0, y1, .11, z, -s, [.70, .73, .76], m); D.frame(x - hw - .006, x + hw + .006, y0 - .006, y1 + .006, .115, s * (W - .0765), -s, .024, .03, RUBBER, k);
        for (const y of [.14, .68]) D.box([x, y, z], [.46, .006, .003], [.46, .49, .52], k, .002); D.box([x + .40, .95, z], [.030, .075, .004], CHROME, m, .004); D.box([x + .40, .95, s * (W - .078)], [.018, .055, .002], RUBBER, k, .001);
        // The warning on the pane: mind your hands.
        D.box([x - .18, 1.12, s * (W - .064)], [.055, .075, .001], [.30, .62, .84], k, .0005); D.box([x - .18, 1.135, s * (W - .0655)], [.026, .030, .001], [.98, .97, .92], k, .0005); D.box([x - .18, 1.062, s * (W - .0655)], [.050, .012, .001], [.96, .80, .24], k, .0005); });
      G.quad([x - hw, y0, s * (W - .058)], [x + hw, y0, s * (W - .058)], [x + hw, y1, s * (W - .058)], [x - hw, y1, s * (W - .058)], [0, 0, s], WHITE, k);
      // Around the opening: jambs, the case of the door engine with a map of the line, the sill with its track, hand rails.
      P.box([x, (band + top) / 2, s * (W - .02)], [.5, .13, .02], TEAL, 0, .004); // an opening of 1.80 m
      for (const q of [-.506, .506]) { D.box([x + q, .89, s * (W - .012)], [.010, .91, .014], CHROME, 2, .003); inner(.6, () => P.box([x + q * 1.05, .90, s * (W - .075)], [.032, .92, .018], [.72, .75, .78], 2, .004)); }
      D.tube(bend([[x - .56, band + .030, s * (W + .004)], [x - .50, band + .050, s * (W + .012)], [x + .50, band + .050, s * (W + .012)], [x + .56, band + .030, s * (W + .004)]], 3), .008, 5, CREAM, 0);
      inner(.55, () => {
        P.box([x, 1.91, s * (W - .085)], [.60, .11, .035], lining, 0, .008); D.box([x, 1.797, s * (W - .088)], [.50, .008, .030], RUBBER, 0, .002);
        sheet([x - s * .44, 1.845, s * (W - .1208)], [s * .88, 0, 0], [0, .12, 0], [0, 0, -s], (r, d) => { r(0, 0, 1, 1, [.97, .97, .94]); r(.05, .46, .95, .56, [.20, .52, .62]); for (let i = 0; i < 9; i++) { d(.07 + i * .1075, .51, .13, i === 5 ? [.93, .50, .34] : [.20, .52, .62]); d(.07 + i * .1075, .51, .07, WHITE); r(.045 + i * .1075, .14, .095 + i * .1075, .24, [.50, .52, .56]); } });
        P.box([x, .003, s * (W - .075)], [.50, .006, .085], [.62, .65, .68], 2, .002); for (let i = 0; i < 4; i++) D.box([x, .011, s * (W - .14 + i * .022)], [.48, .003, .004], [.80, .82, .84], 2, .001); D.box([x, .004, s * (W - .20)], [.50, .004, .030], [.93, .74, .20], 0, .001);
        for (const q of [-.585, .585]) D.tube(bend([[x + q, .62, s * (W - .090)], [x + q, .66, s * (W - .150)], [x + q, .74, s * (W - .155)], [x + q, 1.46, s * (W - .155)], [x + q, 1.54, s * (W - .150)], [x + q, 1.58, s * (W - .090)]], 3), .014, 8, CHROME);
      });
    }
    D.disc([1.28, 1.93, s * (W + .010)], .032, 2, .012, 12, [.95, .16, .10], 13); D.disc([1.28, 1.93, s * (W + .004)], .042, 2, .006, 12, RUBBER, 0);
    // The driver's own door, and the number of the car.
    for (const q of [5.165, 5.652]) D.box([q, .79, s * W], [.004, .97, .0015], [.10, .18, .22], 0, .001); D.box([5.41, 1.765, s * W], [.246, .004, .0015], [.30, .27, .22], 0, .001); D.box([5.26, .62, s * (W + .006)], [.035, .012, .008], CHROME, 2, .003);
    for (const q of [5.10, 5.72]) D.tube(bend([[q, .42, s * (W - .01)], [q, .46, s * (W + .035)], [q, 1.20, s * (W + .035)], [q, 1.24, s * (W - .01)]], 3), .010, 6, CHROME);
    digits([.45, .34, s * (W + .0015)], s > 0 ? 0 : Math.PI, .105, [.97, .94, .84]);

    // Seats: deep cushions, four to a bench, on a metal case with heater slots; bent rails, rack, straps.
    const turn = q => s > 0 ? q : q.map(p => [-p[0], p[1]]).reverse(), GREEN = [.16, .50, .28];
    inner(.46, () => { for (const [b, a] of SEATS) {
      const n = 4, w = (b - a) / n; for (let i = 0; i < n; i++) { const x0 = a + i * w, x1 = x0 + w; P.sweep(turn([[.630, .335], [.606, .365], [.604, .415], [.628, .455], [.68, .472], [.80, .474], [.94, .462], [1.02, .455], [1.04, .34]]), x0, x1, GREEN, 5); P.sweep(turn([[.990, .455], [.968, .50], [.968, .60], [.986, .74], [1.010, .845], [1.045, .878], [1.090, .872], [1.108, .84], [1.108, .455]]), x0, x1, GREEN, 5); }
      for (let i = 1; i < n; i++) D.tube([.599, .601, .624, .68, .80, .945, .963, .963, .981, 1.005, 1.042].map((z, j) => [a + i * w, [.37, .415, .459, .4765, .4785, .468, .50, .60, .742, .849, .8815][j], s * z]), .0050, 4, [.08, .28, .16], 5);
      const m = (a + b) / 2, h = (b - a) / 2; P.box([m, .175, s * .93], [h - .02, .165, .155], [.60, .62, .63], 2); P.box([m, .336, s * .85], [h, .010, .225], [.50, .52, .53], 2, .003);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) D.box([a + (i + .5) * w, .12 + j * .035, s * .7742], [w * .32, .006, .001], [.12, .12, .13], 0, .0005);
      for (const x of [a - .02, b + .02]) { P.tube(bend([[x, 0, s * .640], [x, .30, s * .636], [x, .58, s * .636], [x, .76, s * .680], [x, .835, s * .80], [x, .85, s * .96], [x, .85, s * 1.10]], 4), .016, 8, CHROME); D.tube([[x, .30, s * .64], [x, .30, s * .72], [x + (x < m ? .05 : -.05), .30, s * .80]], .011, 6, CHROME); D.disc([x, .006, s * .640], .032, 1, .006, 10, CHROME); D.disc([x, .85, s * 1.108], .030, 2, .006, 10, CHROME); }
      for (let i = 0; i < 6; i++) D.tube([[a, 1.80 + .006 * i, s * (.795 + i * .060)], [b, 1.80 + .006 * i, s * (.795 + i * .060)]], i ? .008 : .013, 6, CHROME);
      for (let x = a + .03; x < b + .02; x += (b - a - .06) / 5) D.tube(bend([[x, 1.70, s * 1.112], [x, 1.755, s * 1.02], [x, 1.788, s * .90], [x, 1.795, s * .795], [x, 1.835, s * .780]], 3), .011, 6, CHROME);
      P.tube([[a, 1.96, s * .60], [b, 1.96, s * .60]], .015, 8, CHROME); for (let i = 0; i < 4; i++) { const x = a + .15 + i * (b - a - .3) / 3; D.tube([[x, 1.96, s * .60], [x, 2.15, s * .60]], .010, 6, CHROME); }
      for (let x = a + .25; x < b - .1; x += .43) {
        D.box([x, 1.965, s * .60], [.020, .024, .020], [.93, .91, .84], 8, .005); D.box([x, 1.84, s * .60], [.014, .105, .0035], [.93, .91, .84], 8, .002); D.box([x, 1.728, s * .60], [.020, .026, .010], [.96, .95, .90], 8, .005);
        const q = []; for (const [cx, cy, t0, r] of [[0, 1.690, .5, .020], [.046, 1.596, -.8, .016], [-.046, 1.596, -2.6, .016]]) for (let i = 0; i <= 4; i++) { const t = t0 + 2.14 - i * .535; q.push([x + cx + Math.cos(t) * r, cy + Math.sin(t) * r, s * .60]); } q.push(q[0], q[1]); D.tube(q, .0085, 6, [.96, .95, .90], 8);
      }
      for (let x = a + .42, i = 0; x < b - .3; x += .66, i++) sheet([x - s * .27, 1.842, s * 1.1115], [s * .52, 0, 0], [0, .142, 0], [0, 0, -s], POSTER[(i + (a < 0 ? 1 : 0) + (s > 0 ? 2 : 0)) % 4]);
    } });
  }

  // Roof, ceiling, floor.
  const arc = (r, h, y) => { const q = []; for (let i = 0; i <= 16; i++) { const t = (i / 16 - .5) * 2; q.push([r * Math.sin(t * 1.5), y + h * Math.cos(t * 1.5) ** .8]); } return q; };
  const vault = (q, x0, x1, c, k, f) => { for (let i = 0; i < q.length - 1; i++) { const nn = j => { const a = q[Math.max(0, j - 1)], b = q[Math.min(q.length - 1, j + 1)]; return norm([0, b[0] - a[0], a[1] - b[1]]).map(t => t * f); }, v = (x, j) => P.vert([x, q[j][1], q[j][0]], nn(j), c, k), a = v(x0, i), b = v(x1, i), d = v(x0, i + 1), g = v(x1, i + 1); P.ix.push(a, b, d, d, b, g); } };
  const E = L - .34, crown = arc(W + .02, .36, top); vault(crown, -L, E, ROOF, 0, 1); P.lit(.55, () => vault(arc(W - .085, .26, top - .10), -L, L - .95, [.95, .94, .89], 0, -1));
  // The roof is closed above the gangway. The ceiling ends there, and above the partition.
  { const o = P.vert([-L, top - .02, 0], [-1, 0, 0], TEAL, 0), r = [[W, top - .02], ...crown.slice().reverse(), [-W, top - .02]].map(p => P.vert([-L, p[1], p[0]], [-1, 0, 0], TEAL, 0)); for (let i = 0; i < r.length - 1; i++) P.ix.push(o, r[i], r[i + 1]); }
  P.lit(.55, () => { for (const [x, f] of [[L - .93, -1], [-L + .10, 1]]) { const q = arc(W - .085, .26, top - .10), o = P.vert([x, 1.9, 0], [f, 0, 0], lining, 0), r = q.map(p => P.vert([x, p[1], p[0]], [f, 0, 0], lining, 0)); for (let i = 0; i < q.length - 1; i++) P.ix.push(o, r[i], r[i + 1]); } });
  inner(.58, () => {
    P.box([-.45, 2.180, 0], [L - .7, .014, .21], [.86, .86, .82], 0, .004);
    for (const x of [-4.6, -2.9, -1.1, .9, 2.4, 3.9]) { D.box([x, 2.164, 0], [.36, .004, .155], [.20, .21, .23], 0, .002); for (let i = 0; i < 9; i++) D.box([x, 2.156, -.136 + i * .034], [.36, .008, .0045], [.74, .76, .77], 2, .002); for (const q of [-1, 1]) { D.box([x, 2.160, q * .165], [.38, .008, .010], CHROME, 2, .002); D.box([x + q * .37, 2.160, 0], [.010, .008, .155], CHROME, 2, .002); } }
    for (const s of [-1, 1]) for (let x = -4.8; x < 5; x += 1.6) { P.box([x, 2.140, s * .50], [.60, .012, .050], [.94, .94, .91], 0, .006); P.lit(.9, () => P.tube([[x - .56, 2.112, s * .50], [x + .56, 2.112, s * .50]], .015, 8, [1, 1, .96], 6)); for (const q of [-.575, .575]) D.box([x + q, 2.114, s * .50], [.016, .022, .020], WHITE, 0, .004); }
    for (const x of DOORS) { P.tube([[x, 2.10, -.52], [x, 2.10, .52]], .013, 8, CHROME); D.disc([x - .9, 2.163, 0], .07, 1, .008, 14, [.70, .72, .72], 2); }
  });
  P.lit(.50, () => { P.box([-.4, -.02, 0], [L - .5, .02, W - .08], [.56, .43, .32], 1, .002); P.box([L - .5, -.02, 0], [.45, .02, W - .1], [.4, .4, .4], 3, .002); });
  inner(.5, () => { for (const x of [2.2, .9, -3.1, -4.2]) for (const [c, h] of [[[x, .0035, -.24], [.36, .002, .010]], [[x, .0035, .24], [.36, .002, .010]], [[x - .35, .0035, 0], [.010, .002, .24]], [[x + .35, .0035, 0], [.010, .002, .24]]]) D.box(c, h, [.66, .68, .70], 2, .001); });
  // Notices hanging from the ceiling, printed on both sides.
  inner(.6, () => { [2.75, .35, -3.4].forEach((x, i) => { for (const z of [-.25, .25]) for (const f of [-1, 1]) sheet([x + f * .003, 1.775, z + f * .215], [0, 0, -f * .43], [0, .27, 0], [f, 0, 0], POSTER[(i + (z > 0 ? 1 : 0)) % 3]); D.tube([[x, 2.055, -.48], [x, 2.055, .48]], .006, 5, CHROME); }); });

  // The front: three windows in a rounded end.
  const nose = t => [E + .40 * Math.max(0, Math.cos(t)) ** .6, W * Math.sin(t)], out = t => { const a = nose(Math.max(-e, t - .04)), b = nose(Math.min(e, t + .04)); return norm([b[1] - a[1], 0, a[0] - b[0]]); };
  const col = (t0, t1, y0, y1, c, q) => { const n = Math.max(1, Math.ceil((t1 - t0) / .16)), g = q ? .05 : 0, r = [0, 1].map(j => Array.from({ length: n + 1 }, (_, i) => { const t = mix(t0, t1, i / n), p = nose(t), o = out(t); return P.vert([p[0] - g, j ? y1 : y0, p[1] * (1 - g)], q ? o.map(x => -x) : o, c, 0); })); for (let i = 0; i < n; i++) P.ix.push(r[0][i], r[0][i + 1], r[1][i], r[1][i], r[0][i + 1], r[1][i + 1]); };
  const PANES = [[-1.12, -.50], [-.42, .42], [.50, 1.12]], lo = .92, hi = 1.64;
  for (const q of [0, 1]) P.lit(q ? IN : .9, () => { const c = q ? lining : TEAL, d = q ? lining : CREAM; col(-e, e, -.22, sill, c, q); col(-e, e, sill, lo, d, q); col(-e, e, hi, band, d, q); col(-e, e, band, top + .02, c, q); for (const [a, b] of [[-e, -1.12], [-.50, -.42], [.42, .50], [1.12, e]]) col(a, b, lo, hi, d, q); });
  for (const [y, r, c] of [[sill - .004, .014, [.98, .95, .86]], [band, .008, [.98, .95, .86]], [top + .012, .026, [.42, .46, .48]]]) P.tube(Array.from({ length: 21 }, (_, i) => { const p = nose((i / 20 - .5) * Math.PI); return [p[0], y, p[1]]; }), r, 6, c, 0);
  for (const [a, b] of PANES) {
    const p = nose(a), q = nose(b), n = norm([q[1] - p[1], 0, p[0] - q[0]]), m = [(p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2], h = Math.hypot(q[0] - p[0], q[1] - p[1]) / 2, t = Math.atan2(n[0], n[2]);
    G.quad([p[0], lo, p[1]], [q[0], lo, q[1]], [q[0], hi, q[1]], [p[0], hi, p[1]], n, WHITE); D.at(m, t, () => { D.corners(-h, h, lo, hi, .07, .004, 1, CREAM); D.frame(-h - .010, h + .010, lo - .010, hi + .010, .075, .012, 1, .032, .05, RUBBER); if (h > .4) { D.tube([[-.10, lo + .02, .030], [.16, lo + .36, .022]], .006, 5, RUBBER, 0); D.tube([[.04, lo + .20, .026], [.24, lo + .50, .018]], .008, 5, RUBBER, 0); D.disc([-.10, lo + .01, .026], .020, 2, .012, 8, RUBBER, 0); } }); P.lit(.7, () => P.at(m, t, () => P.frame(-h - .02, h + .02, lo - .02, hi + .02, .08, -.05, -1, .04, .02, CHROME, 2)));
  }
  // Domed end of the roof.
  { const R = 6, v = (i, j) => { const u = j / R * e, n = nose((i / 16 - .5) * Math.PI), a = crown[i]; return [E + (n[0] - E) * Math.sin(u), top + .012 + (a[1] - top) * Math.cos(u), mix(a[0], n[1], j / R)]; }, id = [];
    for (let j = 0; j <= R; j++) for (let i = 0; i <= 16; i++) { const p = v(i, j), n = norm([(p[0] - E) / .16, (p[1] - top) / .13, p[2] / 1.44]); id.push(P.vert(p, n, ROOF, 0)); }
    for (let j = 0; j < R; j++) for (let i = 0; i < 16; i++) { const a = j * 17 + i; P.ix.push(id[a], id[a + 1], id[a + 17], id[a + 17], id[a + 1], id[a + 18]); } }
  // Lamps, the plate with the name of the line's end, number, coupler, hoses, the guard over the rails.
  both([L + .058, 0, 0], e, () => {
    for (const s of [-1, 1]) { const x = s * .76, z = -.048; P.disc([x, .47, z], .118, 2, .060, 20, CHROME); D.frame(x - .118, x + .118, .352, .588, .117, z + .068, 1, .026, .03, CHROME, 2); P.disc([x, .47, z + .058], .094, 2, .006, 18, [1, .97, .86], 6); P.box([x, .24, z - .010], [.062, .034, .060], RUBBER, 0, .010); D.box([x, .24, z + .052], [.044, .020, .004], [.62, .10, .08], 0, .004); }
    P.box([0, .70, 0], [.30, .060, .014], [.12, .14, .22], 0, .006); D.frame(-.305, .305, .635, .765, .02, .016, 1, .010, .01, CHROME, 2);
    NAME[0].forEach(pen(D)(-.11, .655, .09, .09, .0042, .0155, [0, 0, 1], WHITE)); NAME[1].forEach(pen(D)(.02, .655, .09, .09, .0042, .0155, [0, 0, 1], WHITE));
    digits([.02, .36, .010], 0, .15, [.97, .94, .84]);
    for (const s of [-1, 1]) D.tube(bend([[s * .34, .56, -.01], [s * .34, .56, .045], [s * .14, .56, .050]], 3), .010, 6, CHROME);
    P.box([0, -.46, -.10], [.11, .11, .22], IRON, 0, .03); P.box([0, -.46, .14], [.13, .13, .05], IRON, 0, .02); D.box([.05, -.46, .20], [.045, .085, .03], [.42, .39, .36], 0, .01); P.box([0, -.30, -.16], [.72, .05, .05], IRON, 0, .01);
    for (const s of [-1, 1]) { for (const x of [.30, .40]) D.tube(bend([[s * x, -.26, -.06], [s * x, -.40, .04], [s * (x - .02), -.58, .02], [s * (x - .06), -.60, -.08]], 4), .018, 6, RUBBER, 0); P.box([s * .72, -.48, -.22], [.06, .28, .03], IRON, 0, .01); D.box([s * .98, -.36, -.40], [.13, .014, .10], IRON, 0, .004); D.tube([[s * .98, -.20, -.44], [s * .98, -.36, -.44]], .016, 5, IRON, 0); }
    P.box([0, -.84, -.30], [.86, .07, .02], IRON, 0, .01); for (let i = 0; i < 7; i++) D.box([-.72 + i * .24, -.72, -.30], [.016, .10, .016], IRON, 0, .004);
  });

  // The driver's place, seen through the windows of the partition.
  inner(.5, () => {
    const x = L - .92; for (const z of [-.80, .80]) { P.box([x, .50, z], [.025, .50, .34], lining, 0); P.box([x, 1.90, z], [.025, .17, .34], lining, 0); } P.box([x, .50, 0], [.02, .50, .44], [.88, .86, .80], 0); P.box([x, 1.90, 0], [.02, .17, .44], lining, 0); for (const z of [-1.1, -.45, .45, 1.1]) P.box([x, 1.36, z], [.02, .38, .035], lining, 0);
    D.at([x - .0265, 0, 0], -e, () => { for (const [a, b] of [[-1.07, -.485], [-.415, .415], [.485, 1.07]]) { D.corners(a, b, 1.0, 1.73, .06, 0, 1, lining); D.frame(a - .012, b + .012, .988, 1.742, .07, .003, 1, .028, .03, CHROME, 2); } for (const q of [-.445, .445]) D.box([q, .88, .001], [.004, .86, .002], [.30, .29, .27], 0, .001); D.box([0, .14, .003], [.40, .12, .003], [.70, .73, .76], 2, .002); D.box([.36, .92, .010], [.030, .050, .010], CHROME, 2, .004); D.tube([[.36, .94, .02], [.28, .94, .045]], .009, 6, CHROME); D.box([0, 1.90, .004], [.20, .045, .004], [.16, .46, .58], 0, .002); for (const q of [-.7, .7]) D.box([q, .72, .004], [.11, .08, .003], [.97, .96, .90], 0, .002); D.box([-.7, .745, .007], [.09, .010, .001], [.86, .36, .28], 0, .001); });
    P.box([L - .38, .70, 0], [.16, .10, .62], [.36, .42, .44], 0, .03); P.box([L - .34, .83, 0], [.06, .07, .40], [.28, .33, .35], 0, .02); D.at([L - .402, 0, 0], -e, () => { for (const q of [-.22, 0, .22]) { D.disc([q, .84, .004], .052, 2, .008, 14, [.95, .95, .92], 0); D.disc([q, .84, 0], .060, 2, .008, 14, RUBBER, 0); D.tube([[q, .84, .014], [q + .02, .875, .014]], .003, 4, [.80, .18, .14], 0); } });
    D.disc([L - .46, .82, .40], .07, 1, .03, 12, [.24, .26, .28], 0); D.tube([[L - .46, .86, .40], [L - .58, .88, .46]], .012, 6, CHROME); D.disc([L - .46, .82, -.40], .05, 1, .05, 10, [.60, .48, .28], 2); D.tube([[L - .46, .88, -.40], [L - .58, .90, -.34]], .010, 6, CHROME);
  });
  // The other end: gangway with bellows, a frame round the opening, a fire extinguisher.
  for (const s of [-1, 1]) { P.box([-L + .025, .95, s * .80], [.035, 1.17, .38], TEAL, 0); P.lit(.5, () => P.box([-L + .085, 1.02, s * .78], [.022, 1.04, .36], lining, 0)); }
  inner(.4, () => { for (let i = 0; i < 6; i++) for (const s of [-1, 1]) P.box([-L - .03 - i * .05, .99, s * (.46 + (i % 2) * .05)], [.028, 1.23, .05], [.30, .31, .33], 5, .02); P.box([-L - .15, 2.02, 0], [.17, .04, .52], [.30, .31, .33], 5); P.box([-L - .15, 2.22, 0], [.17, .04, .56], [.30, .31, .33], 5, .02); P.box([-L - .10, -.015, 0], [.2, .012, .46], STEEL, 2); P.box([-L - .10, -.20, 0], [.2, .04, .50], IRON, 0); P.box([-L - .08, -.47, 0], [.10, .06, .07], IRON, 0, .01); P.box([-L + .06, -.42, 0], [.08, .11, .14], IRON, 0, .02); });
  inner(.5, () => { for (const s of [-1, 1]) P.box([-L + .112, 1.0, s * .435], [.010, 1.0, .022], CHROME, 2, .004); P.box([-L + .112, 1.995, 0], [.010, .030, .46], CHROME, 2, .004); D.tube([[-L + .20, .06, -.98], [-L + .20, .42, -.98]], .058, 12, [.84, .14, .10], 0); D.disc([-L + .20, .43, -.98], .050, 1, .015, 12, [.84, .14, .10], 0); D.tube([[-L + .20, .46, -.98], [-L + .20, .52, -.98], [-L + .26, .53, -.94]], .012, 6, RUBBER, 0); for (const [z, i] of [[-.80, 3], [.80, 0]]) sheet([-L + .1085, 1.12, z + .17], [0, 0, -.34], [0, .46, 0], [1, 0, 0], POSTER[i]); });

  // Underneath. Bogies with springs and axle boxes, cases, air tanks, pipes.
  P.box([0, -.30, 0], [L - .1, .08, W - .10], IRON, 0);
  for (const x of [-4.35, 3.6]) {
    for (const q of [-.82, .82]) { P.tube([[x + q, -.65, -.6], [x + q, -.65, .6]], .05, 8, IRON, 0); for (const s of [-1, 1]) { P.disc([x + q, -.65, s * .56], .40, 2, .045, 22, [.46, .40, .37], 2); D.disc([x + q, -.65, s * .50], .43, 2, .012, 22, [.42, .36, .33], 2); D.disc([x + q, -.65, s * .612], .30, 2, .006, 20, IRON, 0); P.box([x + q, -.64, s * .74], [.13, .12, .06], [.38, .34, .31], 0, .03); D.disc([x + q, -.64, s * .81], .075, 2, .02, 12, [.46, .41, .37], 0); for (let i = 0; i < 5; i++) for (const d of [-.17, .17]) D.disc([x + q + d, -.56 + i * .034, s * .74], i % 2 ? .050 : .062, 1, .012, 10, [.40, .36, .33], 0); D.box([x + q * .42, -.64, s * .56], [.035, .14, .05], IRON, 0, .01); } }
    for (const s of [-1, 1]) { P.tube(bend([[x - 1.10, -.42, s * .74], [x - .55, -.40, s * .74], [x - .28, -.60, s * .74], [x + .28, -.60, s * .74], [x + .55, -.40, s * .74], [x + 1.10, -.42, s * .74]], 4), .060, 6, IRON, 0); for (let i = 0; i < 5; i++) D.box([x, -.55 + i * .022, s * .75], [.34 - i * .05, .009, .045], [.42, .38, .34], 0, .003); }
  }
  const crate = (x, z, w, h, c, slats) => { const s = Math.sign(z); P.box([x, -.40 - h, z], [w, h, .22], c, 0, .02); for (let i = 0; i < slats; i++) D.box([x - w + .06 + (i + .5) * (2 * w - .12) / slats, -.40 - h, z + s * .222], [(w - .06) / slats * .55, h * .72, .004], [.17, .16, .16], 0, .002); D.box([x, -.40 - h * .12, z + s * .226], [w * .96, .008, .006], [.46, .43, .40], 0, .002); };
  crate(.9, .84, .62, .19, IRON, 14); crate(-.75, .84, .48, .22, [.36, .34, .32], 0); crate(-2.0, .84, .42, .16, IRON, 9); crate(1.2, -.84, .48, .22, [.36, .34, .32], 0); crate(-.1, -.84, .56, .17, IRON, 12); crate(-1.6, -.84, .40, .20, [.38, .34, .30], 0);
  for (const [x, z] of [[-1.35, .30], [1.9, -.30], [.2, .25]]) P.tube([[x - .5, -.62, z], [x + .5, -.62, z]], .15, 12, [.34, .32, .31], 0);
  for (const s of [-1, 1]) for (const [y, r] of [[-.275, .020], [-.335, .014]]) D.tube([[-L + .3, y, s * 1.10], [L - .5, y, s * 1.10]], r, 6, [.40, .37, .34], 0);

  // On the roof: cooler with louvres, ventilators, the pipe of the main cable.
  P.box([-.6, 2.50, 0], [1.3, .12, .62], [.70, .73, .74], 0, .05); for (const s of [-1, 1]) for (let i = 0; i < 22; i++) D.box([-1.78 + i * .112, 2.50, s * .622], [.036, .075, .004], [.30, .32, .34], 0, .002); for (const x of [-1.2, 0]) { D.disc([x, 2.624, 0], .36, 1, .006, 20, [.26, .28, .30], 0); D.disc([x, 2.632, 0], .08, 1, .006, 12, [.66, .69, .70], 0); for (let i = 0; i < 6; i++) D.box([x, 2.634, -.30 + i * .12], [Math.sqrt(.36 * .36 - (-.30 + i * .12) ** 2), .004, .006], [.66, .69, .70], 0, .001); }
  for (const x of [-5.2, -3.9, -2.6, 4.4, 5.1]) { P.box([x, 2.44, 0], [.16, .055, .12], [.58, .61, .63], 0, .03); D.box([x, 2.49, 0], [.20, .012, .16], [.64, .67, .68], 0, .006); }
  D.tube(bend([[2.0, 2.50, .34], [1.0, 2.44, .70], [-3.8, 2.40, .70], [-4.4, 2.36, .74]], 4), .020, 6, [.36, .37, .38], 0); for (const s of [-1, 1]) { D.box([2.8, 2.43, s * .78], [1.05, .012, .10], [.46, .42, .38], 1, .004); for (const q of [-.9, -.3, .3, .9]) D.box([2.8 + q, 2.375, s * .77], [.03, .055, .085], [.50, .52, .54], 0, .004); }
  return { mesh: P.done(), fine: D.done(), glass: G.done() };
};

// The pantograph, on one car only: a base on insulators, two braced frames, two contact strips.
const buildPantograph = () => {
  const P = props(), y = 2.56, h = RAIL_Y + 4.43 - FLOOR, B = [.30, .31, .33], m = (y + h) / 2;
  for (const s of [-1, 1]) { P.tube([[2.15, y, s * .55], [3.45, y, s * .55]], .026, 6, B); for (const x of [2.2, 3.4]) { P.tube([[x, y - .14, s * .55], [x, y, s * .55]], .022, 6, [.78, .72, .64], 0); for (const d of [.04, .08]) P.disc([x, y - .02 - d, s * .55], .050, 1, .008, 10, [.80, .74, .66], 0); } }
  for (const x of [2.2, 3.4]) P.tube([[x, y, -.55], [x, y, .55]], .022, 6, B);
  for (const [a, b] of [[2.2, 3.05], [3.4, 2.55]]) { for (const s of [-1, 1]) { P.tube([[a, y, s * .5], [b, m, s * .42]], .018, 6, B); P.tube([[b, m, s * .42], [2.8 + Math.sign(b - 2.8) * .08, h - .02, s * .30]], .015, 6, B); P.tube([[a, y, s * .5], [b, m, -s * .42]], .007, 5, B); P.tube([[b, m, s * .42], [2.8 + Math.sign(b - 2.8) * .08, h - .02, -s * .30]], .006, 5, B); } P.tube([[b, m, -.42], [b, m, .42]], .014, 6, B); P.tube([[2.8 + Math.sign(b - 2.8) * .08, h - .02, -.30], [2.8 + Math.sign(b - 2.8) * .08, h - .02, .30]], .012, 6, B); }
  for (const q of [-.10, .10]) P.tube(bend([[2.8 + q, h - .10, -.62], [2.8 + q, h - .01, -.50], [2.8 + q, h + .01, -.36], [2.8 + q, h + .01, .36], [2.8 + q, h - .01, .50], [2.8 + q, h - .10, .62]], 3), .014, 6, [.52, .48, .44]);
  for (const s of [-1, 1]) P.tube([[2.45, y + .03, s * .22], [3.15, y + .03, s * .22]], .028, 8, [.44, .42, .40]);
  return P.done();
};
