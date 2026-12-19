// World layout and content. Runs once at load. +x right, +y up, the lake lies toward -z.
const FOCUS = [0.75, -1.9];
const TREE = [-5.0, -2.2];
const SUN = norm([0.27, 0.27, -0.93]);

const shoreZ = x => -6.6 + 2 * Math.sin(x * .085 + .6) + .7 * Math.sin(x * .23 + 2) - .062 * Math.max(0, -x - 13) ** 2 - .085 * Math.max(0, x - 9.5) ** 2;
const shoreDist = (x, z) => { const d = (shoreZ(x + .5) - shoreZ(x - .5)); return (z - Math.max(shoreZ(x), -95)) / Math.sqrt(1 + d * d); };
const groundH = (x, z) => {
  const s = shoreDist(x, z);
  if (s < 0) return Math.max(s * .2, -2.5);
  const roll = (vnoise(x * .07 + 9, z * .07 + 4) - .42) * 1.1 + (vnoise(x * .21, z * .21) - .5) * .22;
  const k = Math.exp(-((x - FOCUS[0]) ** 2 + (z - FOCUS[1]) ** 2) / 14) * .22;
  return .6 * (1 - Math.exp(-s / 4)) + roll * sstep(0, 9, s) + k + sstep(18, 90, Math.abs(x)) * sstep(3, 30, s) * 5;
};
const pathX = z => FOCUS[0] - .1 + .95 * Math.sin((z - FOCUS[1]) * .3) * sstep(FOCUS[1], 4, z) + .5 * Math.sin(Math.min(0, z - FOCUS[1]) * .55);
const pathMask = (x, z) => 1 - sstep(.18, .66, Math.abs(x - pathX(z)) + (vnoise(x * 3, z * 3) - .5) * .4);

const buildTerrain = () => {
  // Grid spacing grows with distance from the scene centre.
  const N = 200, axis = i => { const t = i / N * 2 - 1; return Math.sign(t) * (12 * Math.abs(t) + 148 * Math.abs(t) ** 4); };
  const v = new Float32Array((N + 1) ** 2 * 7), ix = [];
  for (let j = 0, o = 0; j <= N; j++) for (let i = 0; i <= N; i++, o += 7) {
    const x = axis(i), z = axis(j), e = .06 + Math.hypot(x, z) * .01;
    const n = norm([groundH(x - e, z) - groundH(x + e, z), 2 * e, groundH(x, z - e) - groundH(x, z + e)]);
    v.set([x, groundH(x, z), z, n[0], n[1], n[2], pathMask(x, z)], o);
    if (i < N && j < N) { const a = j * (N + 1) + i, b = a + N + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  return { v, ix: new Uint32Array(ix) };
};

// Ground height around the lake, rgba8: r = height (-2.5..2.5 m), used for the shoreline in the water shader.
const SHORE_R = 100;
const buildShoreMap = n => {
  const o = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const s = shoreDist((i + .5) / n * 2 * SHORE_R - SHORE_R, (j + .5) / n * 2 * SHORE_R - SHORE_R);
    o[(j * n + i) * 4] = clamp(s / 10 + .5) * 255; o[(j * n + i) * 4 + 3] = 255;
  }
  return o;
};

// Instances are sorted into square cells so that off-screen cells can be skipped.
const CELL = 8;
const toCells = (list, stride) => {
  const m = new Map();
  for (const it of list) { const k = Math.floor(it[0] / CELL) + ',' + Math.floor(it[2] / CELL); (m.get(k) || m.set(k, []).get(k)).push(it); }
  const data = new Float32Array(list.length * stride), cells = []; let n = 0;
  for (const [k, a] of m) {
    const [cx, cz] = k.split(',').map(Number), first = n;
    for (const it of a) data.set(it, stride * n++);
    cells.push([(cx + .5) * CELL, (cz + .5) * CELL, first, a.length]);
  }
  cells.sort((a, b) => Math.hypot(a[0], a[1] - 5) - Math.hypot(b[0], b[1] - 5));
  return { data, n, cells: new Float32Array(cells.flat()), count: cells.length };
};

const buildGrass = keep => {
  const R = rng(11), out = [], wide = Math.sqrt(keep);
  const ring = (r0, r1, n, scale) => {
    for (let i = 0; i < n / keep; i++) {
      const r = Math.sqrt(mix(r0 * r0, r1 * r1, R())), a = R() * 6.2832, x = Math.cos(a) * r, z = 2 + Math.sin(a) * r, q = R(), q2 = R(), q3 = R();
      const s = shoreDist(x, z); if (s < .12) continue;
      const p = pathMask(x, z); if (p > .35 + q3 * .5) continue;
      const tall = .55 + .75 * vnoise(x * .35 + 3, z * .35);
      const near = Math.hypot(x - FOCUS[0], z - FOCUS[1]), calm = mix(.55, 1, sstep(.3, 1.6, near));
      out.push([x, groundH(x, z) - .02, z, q * 6.2832, (.2 + .17 * q2) * tall * calm * (1 - .7 * p) * mix(1, scale, .4) * sstep(0, 1.2, s + .5), .0062 * scale * wide, q3, scale]);
    }
  };
  ring(0, 9, 26000, 1); ring(9, 24, 26000, 2.1); ring(24, 75, 21000, 5);
  return toCells(out, 8);
};

const buildFlowers = keep => {
  const R = rng(23), out = [];
  const put = (x, z, k, s, R) => {
    const sd = shoreDist(x, z); if (sd < .5 || pathMask(x, z) > .1 || Math.hypot(x - FOCUS[0], z - FOCUS[1]) < .55) return;
    out.push([x, groundH(x, z) - .02, z, R() * 6.2832, (.24 + .2 * R()) * (k === 3 ? 1.15 : 1), (.021 + .012 * R()) * s, k, R()]);
  };
  for (let c = 0; c < 330; c++) {
    const r = 1.5 + 46 * R() ** 1.7, a = R() * 6.2832, cx = Math.cos(a) * r, cz = 2 + Math.sin(a) * r, k = [0, 0, 1, 1, 2, 3, 3][R() * 7 | 0], n = (6 + R() * 22) / keep, s = 1 + r * .035, w = .35 + R() * .9 + r * .03, Q = rng(1000 + c);
    for (let i = 0; i < n; i++) { const b = Q() * 6.2832, q = Math.sqrt(Q()) * w; put(cx + Math.cos(b) * q, cz + Math.sin(b) * q, Q() < .85 ? k : 0, s, Q); }
  }
  // Foreground clumps close to the default camera; depth of field blurs them.
  for (const [x, z, n, k] of [[-2.1, 4.1, 26, 1], [-1.5, 3.2, 16, 0], [1.9, 4.2, 22, 3], [2.5, 3.3, 22, 0], [1.45, 2.2, 14, 1], [-2.9, 2.4, 24, 3]])
    for (let i = 0; i < n / Math.min(keep, 2); i++) { const b = R() * 6.2832, q = Math.sqrt(R()) * .55; put(x + Math.cos(b) * q, z + Math.sin(b) * q, k, 1.15, R); }
  return toCells(out, 8);
};

// Trees: curved tapering branches plus blossom or leaf clusters. Leaf instance: position, size, normal, kind + shade.
const buildTrees = keep => {
  // Leaves use their own random sequence, so the tier (`keep`) never changes where the trees stand.
  const R = rng(37), Q = rng(38), mb = meshBuilder(), leaves = [];
  const bark = [.37, .28, .30];
  const tube = (p, d, L, r0, r1, seg, sides, bend) => {
    let prev = null, pos = p.slice(), dir = d.slice();
    for (let s = 0; s <= seg; s++) {
      const t = s / seg, r = mix(r0, r1, t), a = norm(cross(dir, Math.abs(dir[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), b = cross(dir, a), ring = [];
      for (let i = 0; i < sides; i++) {
        const q = i / sides * 6.2832, n = [0, 1, 2].map(k => a[k] * Math.cos(q) + b[k] * Math.sin(q)), w = r * (1 + .1 * Math.sin(q * 3 + s * 1.7));
        ring.push(mb.vert([0, 1, 2].map(k => pos[k] + n[k] * w), n, bark, r < .05 && p[0] > TREE[0] - 5 && p[0] < TREE[0] + 6 && p[2] > TREE[1] - 6 ? sstep(.05, .012, r) * .8 : 0));
      }
      if (prev) for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; mb.ix.push(prev[i], ring[i], prev[j], prev[j], ring[i], ring[j]); }
      prev = ring;
      if (s < seg) { dir = norm([0, 1, 2].map(k => dir[k] + bend[k] / seg)); pos = pos.map((c, k) => c + dir[k] * L / seg); }
    }
    return [pos, dir];
  };
  const blob = (c, rad, n, kind, size, centre) => {
    for (let i = 0; i < n / keep; i++) {
      const d = norm([Q() - .5, (Q() - .42) * .85, Q() - .5]), q = Q() ** .45, p = [0, 1, 2].map(k => c[k] + d[k] * rad * q * (k === 1 ? .72 : 1));
      const out = norm([0, 1, 2].map(k => p[k] - centre[k])), nn = norm([0, 1, 2].map(k => d[k] * 1.1 + out[k] * .35));
      leaves.push([...p, size * (.65 + .7 * Q()) * Math.sqrt(Math.min(keep, 3)), ...nn, kind + .02 + .96 * clamp(q * .55 + .45 * Q())]);
    }
  };
  const grow = (p, d, L, r, lvl, o) => {
    const [e, dir] = tube(p, d, L, r, r * .60, 4, lvl > 2 ? 9 : 5, [(R() - .5) * 1.3 + o.lean * .3, (R() - .15) * .8, (R() - .5) * 1.3]);
    if (lvl === 0) { blob(e, o.blob * (.75 + .5 * R()), o.n, o.kind, o.size, o.centre); return; }
    const k = lvl > 2 ? 4 : 3;
    for (let i = 0, ph = R() * 6.28; i < k; i++) {
      const a = ph + i / k * 6.2832 + R() * .6, sp = .62 + R() * .35;
      grow(e, norm([dir[0] * .7 + Math.cos(a) * sp + o.lean * .22, dir[1] * .55 + .22 + R() * .22, dir[2] * .7 + Math.sin(a) * sp]), L * (.62 + R() * .16), r * .6, lvl - 1, o);
    }
    if (lvl < 3) blob(e, o.blob * .8, o.n * .5, o.kind, o.size, o.centre);
  };
  const tx = TREE[0], tz = TREE[1], ty = groundH(tx, tz);
  grow([tx, ty - .15, tz], norm([.22, 1, .12]), 1.45, .15, 4, { lean: .5, blob: .46, n: 120, kind: 0, size: .034, centre: [tx + .8, ty + 3.2, tz] });
  // Distant trees and shrubs are just trunk + blobs.
  const round = (x, z, h, kind) => {
    const y = groundH(x, z), c = [x, y + h * .62, z];
    const [fork, dir] = tube([x, y - .2, z], norm([(R() - .5) * .2, 1, (R() - .5) * .2]), h * .40, h * .025, h * .017, 3, 6, [(R() - .5) * .3, .2, (R() - .5) * .3]);
    for (let i = 0, ph = R() * 6.28; i < 4; i++) { const a = ph + i * 1.57; tube(fork, norm([dir[0] + Math.cos(a) * (i ? .75 : .1), 1, dir[2] + Math.sin(a) * (i ? .75 : .1)]), h * (i ? .28 : .36), h * .013, h * .003, 3, 4, [0, .3, 0]); }
    const squash = .8 + R() * .5, fine = Math.hypot(x, z - 5) < 36;
    for (let i = 0; i < 12; i++) { const a = R() * 6.2832, v = R(), q = R() ** .5 * h * .34 * squash * (1 - .75 * v * v); blob([x + Math.cos(a) * q, y + h * (.30 + .58 * v / squash), z + Math.sin(a) * q], h * (.15 + .07 * R()), fine ? 260 : 125, kind, h * (fine ? .0125 : .019), c); }
  };
  const placed = [];
  for (let i = 0; placed.length < 30 && i < 400; i++) {
    const left = i % 2, x = left ? -19 - R() * 34 : 14.5 + R() * 34, z = Math.max(shoreZ(x), -95) + 2.5 + R() * R() * 16;
    const h = 4.5 + R() * 5 + Math.hypot(x, z) * .03, kind = R() < .16 ? 0 : 1;
    if (Math.hypot(x, z) < 19 || placed.some(p => Math.hypot(p[0] - x, p[1] - z) < (p[2] + h) * .36)) continue;
    placed.push([x, z, h]); round(x, z, h, kind);
  }
  for (let i = 0; i < 26; i++) { const x = (R() - .5) * 60, z = shoreZ(x) + .9 + R() * 1.2; if (Math.abs(x - 1) < 7.5) continue; const s = .5 + R() * .7, y = groundH(x, z); for (let j = 0; j < 3; j++) { const bx = x + (R() - .5) * s * 1.3, bz = z + (R() - .5) * s * .6; blob([bx, y + s * (.2 + .25 * R()), bz], s * .55, 130, 1, .024 + s * .014, [bx, y - s * .2, bz]); } }
  return { mesh: mb.done(), leaves: new Float32Array(leaves.flat()), n: leaves.length };
};

// Cloud tops in km over an 80 x 80 km square, as half floats (r = top height).
const buildCloudMap = n => {
  const R = rng(91), o = new Uint16Array(n * n * 4), domes = [];
  const bank = (az, dist, w, h, k) => {
    const cx = Math.sin(az) * dist, cz = -Math.cos(az) * dist, rx = Math.cos(az), rz = Math.sin(az);
    for (let i = 0; i < k; i++) { const u = R() * 2 - 1, v = (R() - .5) * w * .7, s = (1 - u * u * .85), r = w * (.16 + .2 * R()) * (.55 + .6 * s); domes.push([cx + rx * u * w + Math.sin(az) * v, cz + rz * u * w - Math.cos(az) * v, r, h * (.3 + .7 * R()) * s]); }
  };
  bank(-.22, 17, 5.2, 5.6, 22); bank(-.30, 16, 2.4, 6.4, 7);  // main tower, left of centre
  bank(.62, 19, 5, 4.6, 18); bank(-.85, 18, 5.5, 5.0, 18); bank(1.25, 20, 6, 5.5, 18); bank(-1.45, 18, 6, 5, 16);
  for (let i = 0; i < 13; i++) bank(-1.9 + i * .31 + R() * .15, 30 + R() * 5, 4 + R() * 3, 2 + R() * 2.6, 11);
  for (const [a, d, w, h] of [[.16, 13, 1.3, .9], [.36, 11, 1.5, .8], [-.55, 11, 1.4, 1], [.95, 12, 1.5, 1]]) bank(a, d, w, h, 6);
  const top = new Float32Array(n * n), px = v => (v / 80 + .5) * n - .5;
  for (const [cx, cz, r, h] of domes)
    for (let j = Math.max(0, Math.ceil(px(cz - r))); j <= Math.min(n - 1, px(cz + r)); j++) for (let i = Math.max(0, Math.ceil(px(cx - r))); i <= Math.min(n - 1, px(cx + r)); i++) {
      const q = ((((i + .5) / n - .5) * 80 - cx) ** 2 + (((j + .5) / n - .5) * 80 - cz) ** 2) / (r * r);
      if (q < 1) top[j * n + i] = Math.max(top[j * n + i], h * Math.sqrt(1 - q));
    }
  for (let i = 0; i < n * n; i++) { o[i * 4] = toHalf(top[i]); o[i * 4 + 3] = 0x3c00; }
  return o;
};
