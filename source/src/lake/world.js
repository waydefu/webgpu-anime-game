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

const buildCloudMap = n => cloudMap(n, (bank, R, puff) => {
  bank(-.22, 17, 5.2, 5.6, 22); bank(-.30, 16, 2.4, 6.4, 7);  // main tower, left of centre
  bank(.62, 19, 5, 4.6, 18); bank(-.85, 18, 5.5, 5.0, 18); bank(1.25, 20, 6, 5.5, 18); bank(-1.45, 18, 6, 5, 16);
  bank(-2.3, 19, 5, 5, 16); bank(2.1, 20, 6, 5, 16); bank(3.0, 20, 5, 4.6, 14);
  for (let i = 0; i < 20; i++) bank(-3.1 + i * .314 + R() * .15, 30 + R() * 5, 4 + R() * 3, 2 + R() * 2.6, 11);
  for (let i = 0; i < 24; i++) puff(-3.1 + i * .262 + R() * .16, 7 + R() * 6, .6 + R() * 1.0, .5 + R() * .5, 5);
});

// Colours of the sky, haze and meadow, and the far shore. SCENE and BAKE in shaders.js pull these in.
const LOOK = /*wgsl*/`
fn skyBase(d:vec3f)->vec3f {
  let e=max(d.y,0.); let sd=max(dot(d,g.sun.xyz),0.);
  let az=dot(normalize(d.xz+vec2f(1e-5)),normalize(g.sun.xz));
  var c=mix(C(.99,.88,.74),C(.74,.88,.94),sst(0.,.17,e));
  c=mix(c,C(.45,.70,.90),sst(.10,.36,e));
  c=mix(c,C(.22,.47,.78),sst(.28,.85,e));
  c=mix(c,C(.93,.82,.86),(1.-sst(0.,.15,e))*sat(.75-.85*az));
  c=mix(c,C(1.,.89,.76),pow(sd,30.)*.60); return c+C(1.,.80,.50)*(pow(sd,8.)*.07+pow(sd,70.)*.24+pow(sd,600.)*.8);
}
fn haze(sd:f32)->vec3f { return mix(C(.80,.87,.92),C(1.,.90,.74),.25+.75*pow(sd,4.)); }
fn meadow(p:vec2f)->vec3f {
  let a=nz(p*.010+.13).r; let b=nz(p*.045+.37).r;
  var c=mix(C(.36,.54,.36),C(.58,.69,.37),sst(.28,.72,a));
  c=mix(c,C(.77,.78,.46),sst(.48,.78,b)*.70);
  return mix(c,C(.30,.50,.44),sst(.55,.25,b)*.55);
}
`;
const PANO = /*wgsl*/`
@fragment fn pano(i:S)->@location(0) vec4f {
  let x=(i.uv.x-.5)*AZR; let e=(1.-i.uv.y)*.24-.02; var o=vec4f(0.);
  let sunAz=atan2(g.sun.x,-g.sun.z); let warm=exp(-(x-sunAz)*(x-sunAz)*3.);
  let mist=mix(vec3f(.84,.90,.95),vec3f(1.,.93,.82),warm);
  // Far snow range: separate peaks, each with a sunlit and a shaded face.
  var h3=0.; var face=0.; var pk=0.; var fr=9.;
  for(var k=0;k<26;k++){
    let q=f32(k); let cx=-2.2+q*.172+(h1(q*3.1)-.5)*.13; let big=h1(q*7.7+2.);
    let H=(.080+.120*big*big)*(.72+.28*sin(cx*2.1+2.9)); let dx=x-cx; let sl=mix(.62,.95,h1(q*5.3));
    let rough=(n1(x*1.7+q*.37,q*.13).g-.5)*.022+(n1(x*6.1,q*.21).g-.5)*.010;
    let y=H-abs(dx)*sl+rough*sst(0.,.05,abs(dx)+.01);
    h3=max(h3,y); if(e<y+.0015&&H<fr){ fr=H; pk=H; let spine=(n1(e*3.3+q*.31,.37+q*.17).g-.5)*.11*sst(0.,.10,H-e)+(n1(e*13.+q*.3,x*3.).g-.5)*.018; face=sst(-.004,.004,dx-spine); }
  }
  let streak=n1(x*5.+e*(face*2.-1.)*7.,e*2.6).g; face=mix(face,1.-face,sst(.60,.66,streak)*.55);
  let snow=sst(-.012,.012,e-pk*.46+(streak-.5)*.10);
  var c=mix(vec3f(.42,.53,.75),vec3f(.57,.67,.83),face); c=mix(c,mix(vec3f(.60,.71,.91),vec3f(.93,.96,1.),face),snow);
  layer(&o,mix(c,mist,.06+.62*sst(.075,.0,e)+.12*warm),h3,e);
  // Middle hills.
  let h2=.014+.038*n1(x*.17+.4,.71).r+.012*n1(x*.6,.33).g; let f2=n1(x*2.6+e*4.,e*11.+.2).g;
  layer(&o,mix(mix(vec3f(.43,.60,.68),vec3f(.58,.72,.70),sst(.4,.65,f2)),mist,.08+.40*sst(.030,.0,e)+.10*warm),h2,e);
  // Wooded far shore with a small town.
  let tr=n1(x*5.2,.17).g; let h1a=.0045+.0095*n1(x*.32+.15,.91).r+.0034*tr+.0016*n1(x*17.,.4).g;
  let f1=n1(x*7.,e*40.).g; layer(&o,mix(mix(vec3f(.28,.47,.45),vec3f(.49,.64,.44),sst(.42,.62,f1)),mist,.02+.22*sst(.007,-.002,e)+.08*warm),h1a,e);
  for(var k=0;k<15;k++){
    let r=h1(f32(k)*3.7+1.); let cx=-.40+f32(k)*.0185+(r-.5)*.034; let s=.0022+.0026*h1(f32(k)*9.1); let y=.0008+.0062*h1(f32(k)*5.3);
    let p=vec2f(x-cx,e-y); let fe=f32(k==7); let hh=s*(1.+fe*2.0); let ww=s*(1.2-fe*.55);
    let wall=1.-sst(-.0002,.0003,box(p-vec2f(0.,hh*.5),vec2f(ww,hh*.5)));
    let ry=p.y-hh; let rh=s*(.9+fe*3.2); let rf=1.-sst(-.0002,.0003,max(abs(p.x)-(ww*1.18)*(1.-ry/rh),-ry));
    let win=step(abs(fract(p.x/s*1.2)-.5),.16)*step(abs(p.y-hh*.55),s*.17);
    o=vec4f(mix(o.rgb,mix(vec3f(.97,.94,.88),vec3f(.55,.60,.70),win),wall),max(o.a,wall));
    o=vec4f(mix(o.rgb,mix(vec3f(.80,.50,.42),vec3f(.50,.56,.66),fe+step(.7,r)*(1.-fe)),rf),max(o.a,rf));
  }
  // Low mist lying on the water.
  let mi=sst(.016,-.002,e)*(.10+.40*n1(x*.5,.55).r); return vec4f(mix(o.rgb,mist*o.a,mi),o.a);
}`;
