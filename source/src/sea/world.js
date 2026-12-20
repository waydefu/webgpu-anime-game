// The seaside: layout, sky and far shore. Runs once at load. +x along the line, +y up, the sea lies toward -z, sea level is y = 0.
const SUN = norm([.50, .66, -.60]);
const TILE = 128;                                  // the coast repeats every TILE metres while the train runs
const RAIL_Z = -1.75, GROUND = 4.9, RAIL_Y = 5.17, FLOOR = 6.22, DECK = 6.15; // track centre, ground beside the track, top of the rails, train floor, platform
const BELL = [-1.95, DECK + 2.44, .72];            // where the wind bell hangs under the eaves

const buildCloudMap = n => cloudMap(n, (bank, R, puff) => {
  bank(.24, 18, 6.2, 6.6, 26); bank(.32, 17, 3.0, 7.4, 8); bank(.08, 19, 4, 3.6, 10); // the tall summer cloud; the wind carries it to the right
  bank(-.62, 21, 5, 3.4, 14); bank(-1.35, 20, 6, 5, 16); bank(1.30, 20, 6, 5, 16); bank(-2.1, 19, 5, 5.6, 18); bank(2.2, 21, 6, 4.4, 14); bank(3.0, 20, 5, 5, 14);
  for (let i = 0; i < 20; i++) bank(-3.1 + i * .314 + R() * .15, 31 + R() * 5, 4 + R() * 3, 1.1 + R() * 1.5, 9);
  for (let i = 0; i < 26; i++) puff(-3.1 + i * .241 + R() * .16, 6.5 + R() * 7, .5 + R() * 1.1, .45 + R() * .55, 5);
});

const LOOK = /*wgsl*/`
fn skyBase(d:vec3f)->vec3f {
  let e=max(d.y,0.); let sd=max(dot(d,g.sun.xyz),0.);
  var c=mix(C(.82,.92,.95),C(.58,.82,.94),sst(0.,.12,e));
  c=mix(c,C(.30,.64,.91),sst(.06,.34,e)); c=mix(c,C(.13,.42,.80),sst(.24,.95,e));
  return c+C(1.,.95,.80)*(pow(sd,6.)*.06+pow(sd,40.)*.16+pow(sd,500.)*.8);
}
fn haze(sd:f32)->vec3f { return mix(C(.66,.84,.94),C(.95,.95,.90),.5*pow(sd,4.)); }
fn meadow(p:vec2f)->vec3f {
  let a=nz(p*.010+.13).r; let b=nz(p*.045+.37).r;
  var c=mix(C(.30,.52,.26),C(.52,.69,.30),sst(.28,.72,a)); c=mix(c,C(.70,.76,.38),sst(.48,.78,b)*.55);
  return mix(c,C(.22,.44,.32),sst(.55,.25,b)*.55);
}
`;
// Far islands on the open horizon.
const PANO = /*wgsl*/`
@fragment fn pano(i:S)->@location(0) vec4f {
  let x=(i.uv.x-.5)*AZR; let e=(1.-i.uv.y)*.24-.02; var o=vec4f(0.);
  for(var k=0;k<5;k++){
    let q=f32(k); let cx=array<f32,5>(-1.10,-.46,-.30,.95,1.55)[k]; let w=array<f32,5>(.34,.10,.20,.24,.30)[k]; let h=array<f32,5>(.030,.009,.014,.020,.034)[k];
    let u=(x-cx)/w; let t=max(1.-u*u,0.); let y=h*pow(t,1.4)*(.72+.8*(n1(x*2.3+q*.3,.2).g-.2))+.0012*n1(x*14.,.6).g*step(.01,t);
    if(t>0.){ layer(&o,mix(vec3f(.50,.68,.82),vec3f(.70,.83,.91),sat(1.-e/.02)*.6+.2*q/5.),y,e); }
  }
  return o;
}`;

// Ground of one tile, x from -TILE / 2 to TILE / 2, periodic along x. z < -17 is below the sea wall.
const wrapNoise = (x, z, f) => { const u = x / TILE + .5, t = u - Math.floor(u), k = TILE * f; return mix(vnoise(t * k + 5, z * f), vnoise(t * k + 5 - k, z * f), sstep(.0, 1, t)); };
const landH = (x, z) => {
  if (z < -17) return -3;
  if (z < -10.6) return 2.2;
  if (z < -3.4) { const t = sstep(-3.4, -10.6, z); return mix(GROUND, 2.2, t) + (wrapNoise(x, z, .12) - .5) * 1.1 * t * (1 - t) * 4; }
  if (z < 1.6) return mix(GROUND, 6.1, sstep(.2, 1.5, z));
  const w = wrapNoise(x, z, .05), h = sstep(11, 40, z);
  return 6.1 + h * (9 + 9 * w) + sstep(34, 100, z) * 26 + (wrapNoise(x, z, .14) - .5) * .5 * sstep(8, 13, z);
};
const buildLand = () => {
  const zs = [-19, -17.01, -17, -16.4, -15.9, -13.5, -11, -10.6, -10, -9, -8, -7, -6, -5, -4, -3.4, -2.6, -.9, 0, .2, .5, .85, 1.2, 1.6, 3, 5, 7, 9, 11, 12.5, 14, 16, 18.5, 21, 24, 28, 32, 37, 43, 50, 60, 72, 86, 104], nx = 64, v = [], ix = [];
  zs.forEach((z, j) => { for (let i = 0; i <= nx; i++) {
    const x = (i / nx - .5) * TILE, e = .4, y = landH(x, z), n = norm([landH(x - e, z) - landH(x + e, z), 2 * e, z < -16 ? 0 : landH(x, z - e) - landH(x, z + e)]); v.push(x, y, z, ...n, 0);
    if (j && i < nx) { const b = j * (nx + 1) + i, a = b - nx - 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  } });
  return { v: new Float32Array(v), ix: new Uint32Array(ix) };
};

// Grass of one tile, and the denser grass around the station where the player walks.
const sow = (R, n, put) => { const out = []; for (let i = 0; i < n; i++) { const q = put(R); if (q) out.push(q); } return out; };
const tuft = (x, z, R, s, h = 1) => [x, landH(x, z) - .02, z, R() * 6.2832, (.20 + .20 * R()) * h * (.7 + .6 * vnoise(x * .35, z * .35)), .0075 * s, R(), s];
const buildGrass = keep => {
  const w = Math.sqrt(keep), R = rng(5);
  const slope = sow(R, 15000 / keep, R => tuft((R() - .5) * TILE, mix(-10.4, -3.5, R()), R, 1.9 * w, 1.15));
  const land = sow(R, 16000 / keep, R => { const x = (R() - .5) * TILE, z = mix(1.7, 24, R() ** 1.25); return Math.abs(x) < 19 && z < 10 ? null : tuft(x, z, R, 2 * w, 1.15); });
  // The yard thins out past the ends of the platform.
  const yard = sow(R, 25000 / keep, R => { const x = (R() - .5) * 50, e = Math.abs(x), z = mix(e > 17.3 ? 1.6 : e > 9 ? 4.3 : 4.75, 11, R()); if (R() < sstep(17, 25, e) || yardPath(x, z) > .25 + R() * .3) return null; return tuft(x, z, R, w, .8 + .5 * sstep(6, 9, z)); });
  return { tile: toCells([...slope, ...land], 8), yard: toCells(yard, 8) };
};
// The trodden way from the platform to the back of the yard.
const yardPath = (x, z) => 1 - sstep(.7, 1.3, Math.abs(x + 1.2 - .9 * Math.sin(z * .5)));

const PLANTERS = []; for (let i = 0; i < 13; i++) { const x = -8.4 + i * 1.28; if (Math.abs(x + 1.2) > 1.1) PLANTERS.push([x, 4.42, i % 4]); }
const buildFlowers = keep => {
  const R = rng(29), yard = [], tile = [];
  for (const [x, z, k] of PLANTERS) for (let i = 0; i < 18; i++) yard.push([x + (R() - .5) * .78, DECK + .20, z + (R() - .5) * .16, R() * 6.2832, .12 + .12 * R(), .030 + .012 * R(), [1, 2, 0, 1][k], R()]);
  const patch = (out, cx, cz, r, n, k, s) => { for (let i = 0; i < n / keep; i++) { const a = R() * 6.2832, q = Math.sqrt(R()) * r, x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q; if (out === yard && (yardPath(x, z) > .2 || z < 4.8)) continue; out.push([x, landH(x, z) - .02, z, R() * 6.2832, .26 + .22 * R(), (.022 + .012 * R()) * s, R() < .85 ? k : 0, R()]); } };
  for (let i = 0; i < 34; i++) patch(yard, (R() - .5) * 34, 5 + R() * 5.5, .5 + R() * .7, 22, [0, 1, 2, 0, 3][R() * 5 | 0], 1.1);
  for (let i = 0; i < 90; i++) patch(tile, (R() - .5) * TILE, mix(-10, -3.8, R()), .7 + R(), 16, [0, 0, 2, 1][R() * 4 | 0], 2);
  // Foxtail grass, ripe, standing above the rest.
  const ear = (out, x, z, s) => { if (out !== yard || yardPath(x, z) < .1) out.push([x, landH(x, z) - .02, z, R() * 6.2832, (.42 + .26 * R()) * (out === yard ? 1 : 1.2), (.020 + .009 * R()) * s, 4, R()]); };
  for (let i = 0; i < 46; i++) { const cx = (R() - .5) * 36, cz = 5.2 + R() * 5.8; for (let j = 0; j < 13 / keep; j++) ear(yard, cx + (R() - .5) * 1.5, Math.max(4.9, cz + (R() - .5) * 1.2), 1); }
  for (let i = 0; i < 130; i++) { const cx = (R() - .5) * TILE, cz = i % 3 ? mix(-9.8, -3.9, R()) : mix(11, 15, R()); for (let j = 0; j < 14 / keep; j++) ear(tile, cx + (R() - .5) * 2, cz + (R() - .5) * 1.1, 1.5); }
  return { tile: toCells(tile, 8), yard: toCells(yard, 8) };
};
