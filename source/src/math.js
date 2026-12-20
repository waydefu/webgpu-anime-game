// Load-time helpers: random numbers, noise, matrices, mesh building.
const rng = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const mix = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const hash2 = (x, y) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const vnoise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return mix(mix(hash2(i, j), hash2(i + 1, j), a), mix(hash2(i, j + 1), hash2(i + 1, j + 1), a), b);
};

// Tiling 2D noise, rgba8: r = smooth fbm, g = fine fbm, b/a = fbm used as ripple slopes.
const noise2D = n => {
  const out = new Uint8Array(n * n * 4);
  const tile = (x, y, p, s) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, w = k => ((k % p) + p) % p;
    const a = u * u * u * (u * (u * 6 - 15) + 10), b = v * v * v * (v * (v * 6 - 15) + 10);
    const h = (q, r) => hash2(w(q) + s * 131, w(r) + s * 57);
    return mix(mix(h(i, j), h(i + 1, j), a), mix(h(i, j + 1), h(i + 1, j + 1), a), b);
  };
  const spec = [[4, 4, 1], [16, 4, 2], [8, 4, 3], [8, 4, 4]];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 4; c++) {
    let f = spec[c][0], a = .5, s = 0, t = 0;
    for (let o = 0; o < spec[c][1]; o++) { s += a * tile(x / n * f, y / n * f, f, spec[c][2] + o * 7); t += a; a *= .5; f *= 2; }
    out[(y * n + x) * 4 + c] = clamp((s / t - .5) * 1.7 + .5) * 255;
  }
  return out;
};

// Tiling 3D noise, rgba8: r = value fbm, g/b/a = inverted Worley at 4, 8 and 16 cells (billowy).
const noise3D = n => {
  const out = new Uint8Array(n * n * n * 4), R = rng(5);
  const cells = [4, 8, 16], pts = cells.map(c => { const a = new Float32Array(c * c * c * 3); for (let i = 0; i < a.length; i++) a[i] = R(); return a; });
  const lat = [4, 8, 16].map(c => { const a = new Float32Array(c * c * c); for (let i = 0; i < a.length; i++) a[i] = R(); return a; });
  for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) {
    let v = 0, am = .57;
    for (let k = 0; k < 3; k++, am *= .5) {
      const c = cells[k], L = lat[k], fx = x / n * c, fy = y / n * c, fz = z / n * c;
      const i = fx | 0, j = fy | 0, l = fz | 0; let u = fx - i, q = fy - j, w = fz - l;
      u *= u * (3 - 2 * u); q *= q * (3 - 2 * q); w *= w * (3 - 2 * w);
      const i1 = (i + 1) % c, j1 = (j + 1) % c, l1 = (l + 1) % c, at = (a, b, d) => L[(d * c + b) * c + a];
      v += am * mix(mix(mix(at(i, j, l), at(i1, j, l), u), mix(at(i, j1, l), at(i1, j1, l), u), q), mix(mix(at(i, j, l1), at(i1, j, l1), u), mix(at(i, j1, l1), at(i1, j1, l1), u), q), w);
      const P = pts[k]; let m = 9; const u0 = fx - i, q0 = fy - j, w0 = fz - l;
      for (let dz = -1; dz < 2; dz++) for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) {
        const b = ((((l + dz + c) % c) * c + (j + dy + c) % c) * c + (i + dx + c) % c) * 3;
        const ex = dx + P[b] - u0, ey = dy + P[b + 1] - q0, ez = dz + P[b + 2] - w0, e = ex * ex + ey * ey + ez * ez;
        if (e < m) m = e;
      }
      out[o + 1 + k] = clamp(1 - Math.sqrt(m)) * 255;
    }
    out[o] = clamp(v) * 255;
  }
  return out;
};

const toHalf = v => {
  if (v <= 0) return 0;
  const e = Math.floor(Math.log2(v));
  return e < -14 ? 0 : ((e + 15) << 10) | Math.min(1023, Math.round((v / 2 ** e - 1) * 1024));
};

// Column-major 4x4 matrices written into a Float32Array at an offset.
const mat = {
  // View-projection with reversed infinite depth: depth = near / distance.
  viewProj(o, at, r, u, f, e, tx, ty, near, flipY) {
    const s = flipY ? -1 : 1, tr = -(r[0] * e[0] + r[1] * e[1] + r[2] * e[2]), tu = -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]), tf = -(f[0] * e[0] + f[1] * e[1] + f[2] * e[2]);
    for (let c = 0; c < 3; c++) {
      const m = c === 1 ? s : 1;
      o[at + c * 4] = r[c] / tx * m; o[at + c * 4 + 1] = u[c] / ty * m; o[at + c * 4 + 2] = 0; o[at + c * 4 + 3] = f[c] * m;
    }
    o[at + 12] = tr / tx; o[at + 13] = tu / ty; o[at + 14] = near; o[at + 15] = tf;
  },
  ortho(o, at, r, u, f, c, hx, hy, hz) {
    for (let k = 0; k < 3; k++) { o[at + k * 4] = r[k] / hx; o[at + k * 4 + 1] = u[k] / hy; o[at + k * 4 + 2] = f[k] / (2 * hz); o[at + k * 4 + 3] = 0; }
    o[at + 12] = -dot3(r, c) / hx; o[at + 13] = -dot3(u, c) / hy; o[at + 14] = -dot3(f, c) / (2 * hz) + .5; o[at + 15] = 1;
  },
};

// Triangle mesh collector: position, normal, colour, sway weight (10 floats per vertex).
const meshBuilder = () => {
  const v = [], ix = [];
  return {
    v, ix,
    vert(p, n, c, s) { v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], s); return v.length / 10 - 1; },
    done() { return { v: new Float32Array(v), ix: new Uint32Array(ix) }; },
  };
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

// Cloud tops in km over an 80 x 80 km square, as half floats: r = the far, tall clouds, g = the small ones nearer by.
// `banks(bank, R)` places them; puff() is bank() for the near layer.
const cloudMap = (n, banks) => {
  const R = rng(91), o = new Uint16Array(n * n * 4), domes = [[], []];
  const put = l => (az, dist, w, h, k) => {
    const cx = Math.sin(az) * dist, cz = -Math.cos(az) * dist, rx = Math.cos(az), rz = Math.sin(az);
    for (let i = 0; i < k; i++) { const u = R() * 2 - 1, v = (R() - .5) * w * .7, s = (1 - u * u * .85), r = w * (.16 + .2 * R()) * (.55 + .6 * s); domes[l].push([cx + rx * u * w + Math.sin(az) * v, cz + rz * u * w - Math.cos(az) * v, r, h * (.3 + .7 * R()) * s]); }
  };
  banks(put(0), R, put(1));
  const px = v => (v / 80 + .5) * n - .5;
  domes.forEach((list, l) => { const top = new Float32Array(n * n); for (const [cx, cz, r, h] of list)
    for (let j = Math.max(0, Math.ceil(px(cz - r))); j <= Math.min(n - 1, px(cz + r)); j++) for (let i = Math.max(0, Math.ceil(px(cx - r))); i <= Math.min(n - 1, px(cx + r)); i++) {
      const q = ((((i + .5) / n - .5) * 80 - cx) ** 2 + (((j + .5) / n - .5) * 80 - cz) ** 2) / (r * r);
      if (q < 1) top[j * n + i] = Math.max(top[j * n + i], h * Math.sqrt(1 - q));
    }
  for (let i = 0; i < n * n; i++) { o[i * 4 + l] = toHalf(top[i]); o[i * 4 + 3] = 0x3c00; } });
  return o;
};

// Index lists of the instanced plants, see GRASS and FLOWER in shaders.js.
const quadIx = (count, verts, pattern, base = 0) => { const a = []; for (let i = 0; i < count; i++) for (const p of pattern) a.push(base + i * verts + p); return a; };
const GRASS_IX = new Uint16Array([...quadIx(4, 5, [0, 1, 2, 2, 1, 3, 2, 3, 4]), 0, 0]);
const FLOWER_IX = new Uint16Array([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6, 6, 5, 7, ...quadIx(12, 4, [0, 1, 2, 2, 1, 3], 8), 56, 57, 58, 58, 57, 59]);
