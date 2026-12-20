// What stands at the seaside, for the shared renderer. `state` is filled by the page every frame.
const createScene = async K => {
  const { device, tier, buf, mod, scene, depthOnly, layout, lG, lScene, uni, off, at, progress } = K, V = GPUBufferUsage.VERTEX, I = GPUBufferUsage.INDEX, UB = GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST;
  const mesh = m => ({ v: buf(m.v, V), ix: buf(m.ix, I), n: m.ix.length });
  await progress(.04, '鋪鐵軌');
  const land = mesh(buildLand()), line = mesh(buildLine()), car = buildCar(), body = mesh(car.mesh), fine = mesh(car.fine), glass = mesh(car.glass), panto = mesh(buildPantograph()), bag = mesh(buildBag()), boats = buildBoats().map(mesh);
  await progress(.12, '蓋候車亭');
  const station = mesh(buildStation()), trees = buildTrees(tier.keep), trunks = mesh(trees.mesh), bLeaf = buf(trees.leaves, V), set = s => ({ ...s, b: buf(s.data, V) });
  const g0 = buildGrass(tier.keep), f0 = buildFlowers(tier.keep), grass = { tile: set(g0.tile), yard: set(g0.yard) }, flowers = { tile: set(f0.tile), yard: set(f0.yard) };
  const iGrass = buf(GRASS_IX, I), iFlower = buf(FLOWER_IX, I), iSea = buf(buildSeaIndex(), I), iLeaf = buf(new Uint16Array(quadIx(LEAVES, 4, [0, 1, 2, 2, 1, 3])), I);
  const vProp = [FLOAT_LAYOUT([3, 3, 3, 1], 'vertex')], vLand = [FLOAT_LAYOUT([3, 3, 1], 'vertex')], vb4 = [FLOAT_LAYOUT([4, 4], 'instance')];
  const mProp = mod(SCENE + PLACE + PROP);
  const sProp = mod(COMMON + PLACE + /*wgsl*/`@vertex fn vs(@location(0) p:vec3f,@location(1) n:vec3f,@location(2) c:vec3f,@location(3) k:f32)->@builtin(position) vec4f { return g.svp*vec4f(place(p,i32(k)),1.); }`);
  const see = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } };
  const [plProp, plGlass, plLand, plGrass, plFlower, plLeaf, plSea, plGull, plFluff, shProp] = await Promise.all([
    scene(mProp, vProp), scene(mProp, vProp, { fs: 'glass', blend: see, write: false }), scene(mod(SCENE + LAND), vLand),
    scene(mod(SCENE + GRASS), vb4), scene(mod(SCENE + FLOWER), vb4), scene(mod(SCENE + LEAF), vb4), scene(mod(SCENE + SEA), []), scene(mod(SCENE + GULL), []), scene(mod(SCENE + FLUFF), [], { topology: 'triangle-strip', blend: see, write: false }), depthOnly(sProp, vProp)]);

  // Placement slots: 0 origin, 1-5 tiles of the coast, 6 station, 7 and 8 the two cars, 9 suitcase, 10 and 11 the boats, 12 how far the wind has blown, 13 the figure.
  const TILES = 5, ST = 6, CARS = 7, BAG = 9, BOATS = 10, AIR = 12, HER = 13, MOTES = [60, 110, 170][TIERS.indexOf(tier)];
  const state = { her: [0, -50, 0, 0], train: 0, speed: 0, door: 0, bell: 0, wind: 0, station: 0, bag: [0, -50, 0], bagOn: true, focus: [0, 0, 0], reach: 13 };
  const sunR = norm(cross(SUN, [0, 1, 0])), sunU = cross(sunR, SUN), sunF = SUN.map(x => -x), mid = [0, 0, 0];
  const place = (i, x, y, z, w = 1) => { off[i * 4] = x; off[i * 4 + 1] = y; off[i * 4 + 2] = z; off[i * 4 + 3] = w; };
  // The shadow map covers a box round `focus`, moved in whole texels so that edges do not crawl.
  const sunBox = () => {
    const s = state.reach, q = 2 * s / tier.shadow, f = state.focus, a = Math.round(dot3(f, sunR) / q) * q - dot3(f, sunR), b = Math.round(dot3(f, sunU) / q) * q - dot3(f, sunU);
    for (let k = 0; k < 3; k++) mid[k] = f[k] + sunR[k] * a + sunU[k] * b; mat.ortho(uni, 16, sunR, sunU, sunF, mid, s, s, 45);
  };
  const draw = (p, m) => { p.setVertexBuffer(0, m.v); p.setIndexBuffer(m.ix, 'uint32'); p.drawIndexed(m.n); };
  let fig = null, herT = 0, herOn = false; const you = [0, 0, 0];
  let G = null, near = 0, stop = null, since = -1e9, last = 0, blown = 0;
  // A boat comes out of the haze when a station is set, and goes back into it before its course starts again.
  const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const sail = (i, t, lead, from, speed, z, w) => {
    const d = (t + lead) * Math.abs(speed) % 420, away = 1 - ease((t - since) / 24) * ease(d / 50) * ease((420 - d) / 50);
    place(BOATS + i, state.station + from + Math.sign(speed) * d, .11 * Math.sin(t * .8 + i), z - 1100 * away, w);
  };
  return {
    shore: { n: 1, data: new Uint8Array(4) }, state, liveShadow: true, sunBox,
    bind(gMain) { G = gMain; },
    // Puts the figure in the scene. Whoever calls this has read the file.
    get her() { return fig && fig.motion; },
    async figure(data, pixels) { fig = await createFigure(K, data, pixels); return fig; },
    update(cam) {
      near = Math.round(cam[0] / TILE); for (let i = 0; i < TILES; i++) place(1 + i, (near + i - 2) * TILE, 0, 0);
      const d = 1 + state.door; place(ST, state.station, 0, 0, 1 + state.bell); place(CARS, state.train, FLOOR, RAIL_Z, d); place(CARS + 1, state.train - CAR - .36, FLOOR, RAIL_Z, -d); place(BAG, ...state.bag);
      const t = cam[7]; if (stop !== state.station) { since = stop === null ? -1e9 : t; stop = state.station; } sail(0, t, 75, 95, -1.1, -150, -1); sail(1, t, 115, -150, .7, -200);
      // The breeze comes in gusts. Grass, leaves, wind bell, fluff and sound all follow this one number, 0 to 1.
      const b = .42 + .26 * Math.sin(t * .31) + .18 * Math.sin(t * .83 + 1.3) + .12 * Math.sin(t * 2.1 + .4), w = state.wind = Math.min(1, Math.max(0, b)) ** 1.3; blown += Math.min(.1, Math.max(0, t - last)) * (.5 + 2.6 * w); last = t; place(AIR, blown, 0, 0); uni[59] = w;
      if (fig) {
        const h = state.her; place(HER, h[0], h[1], h[2]); for (let i = 0; i < 3; i++) you[i] = cam[i] - h[i]; herOn = Math.hypot(you[0], you[2]) < 60;
        if (herOn) fig.update(Math.max(0, t - herT), w, you, h[3]); herT = t;
      }
      sunBox(); uni[51] = state.station; uni[58] = state.speed;
    },
    shadow(p, gMain) {
      p.setPipeline(shProp); for (const [i, m] of [[CARS, body], [CARS + 1, body], [ST, station], [3, line]]) { p.setBindGroup(0, gMain, at[i]); draw(p, m); }
      if (state.bagOn) { p.setBindGroup(0, gMain, at[BAG]); draw(p, bag); }
      if (herOn) { p.setBindGroup(0, gMain, at[HER]); fig.shadow(p); }
    },
    main(p, V) {
      if (herOn) { p.setBindGroup(0, G, at[HER]); fig.draw(p); }
      p.setPipeline(plProp); for (const [i, m] of [[CARS, body], [CARS, panto], [CARS + 1, body], [ST, station]]) { p.setBindGroup(0, G, at[i]); draw(p, m); }
      for (const i of [CARS, CARS + 1]) if (Math.abs(V.cam[0] - off[i * 4]) < 34) { p.setBindGroup(0, G, at[i]); draw(p, fine); }
      if (state.bagOn) { p.setBindGroup(0, G, at[BAG]); draw(p, bag); }
      if (Math.abs(V.cam[0] - state.station) < 600) { boats.forEach((m, i) => { p.setBindGroup(0, G, at[BOATS + i]); draw(p, m); }); p.setPipeline(plGull); p.setBindGroup(0, G, at[0]); p.draw(GULLS * 18); p.setPipeline(plProp); }
      const x = V.cam[0], sx = state.station, here = Math.abs(x - sx) < 160;
      for (const i of [3, 4, 2, 5, 1]) { const ox = off[i * 4], d = Math.abs(ox - x) - TILE / 2; if (d > 0 && (ox - x) * V.f[0] < 0 && Math.abs(V.f[0]) > V.tx * Math.abs(V.f[2]) + .1) continue; p.setBindGroup(0, G, at[i]); draw(p, line); draw(p, trunks); }
      const inst = (pl, b, ix) => { p.setPipeline(pl); p.setVertexBuffer(0, b); p.setIndexBuffer(ix, 'uint16'); };
      inst(plLeaf, bLeaf, iLeaf); for (const i of [3, 4, 2, 5, 1]) { p.setBindGroup(0, G, at[i]); V.cells(p, trees, LEAVES * 6, 400, off[i * 4]); }
      if (here) { p.setBindGroup(0, G, at[ST]); inst(plFlower, flowers.yard.b, iFlower); V.cells(p, flowers.yard, 96, 60 * V.det, sx); }
      inst(plFlower, flowers.tile.b, iFlower); for (const i of [3, 4, 2]) { p.setBindGroup(0, G, at[i]); V.cells(p, flowers.tile, 96, 45 * V.det, off[i * 4]); }
      if (here) { p.setBindGroup(0, G, at[ST]); inst(plGrass, grass.yard.b, iGrass); V.cells(p, grass.yard, 36, 60 * V.det, sx); }
      inst(plGrass, grass.tile.b, iGrass); for (const i of [3, 4, 2]) { p.setBindGroup(0, G, at[i]); V.cells(p, grass.tile, 36, 70 * V.det, off[i * 4]); }
      p.setPipeline(plLand); for (const i of [3, 4, 2, 5, 1]) { p.setBindGroup(0, G, at[i]); draw(p, land); }
      p.setBindGroup(0, G, at[0]); p.setPipeline(plSea); p.setIndexBuffer(iSea, 'uint16'); p.drawIndexed(SEA_NX * SEA_NY * 6);
    },
    late(p) { p.setPipeline(plGlass); for (const i of [CARS + 1, CARS]) { p.setBindGroup(0, G, at[i]); draw(p, glass); } p.setPipeline(plFluff); p.setBindGroup(0, G, at[AIR]); p.draw(4, MOTES); },
  };
};
