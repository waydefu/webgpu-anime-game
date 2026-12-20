// What stands at the lake, for the shared renderer.
const createScene = async ({ tier, buf, mod, scene, depthOnly, layout, lG, lScene, lMirror, uni, progress }) => {
  await progress(.05, '鋪草地');
  const shore = { n: 512, data: buildShoreMap(512) }, terrain = buildTerrain(), grass = buildGrass(tier.keep), flowers = buildFlowers(tier.keep), trees = buildTrees(tier.keep);
  const V = GPUBufferUsage.VERTEX, I = GPUBufferUsage.INDEX;
  const bTerrain = buf(terrain.v, V), iTerrain = buf(terrain.ix, I), nTerrain = terrain.ix.length;
  const bBark = buf(trees.mesh.v, V), iBark = buf(trees.mesh.ix, I), nBark = trees.mesh.ix.length;
  const bLeaf = buf(trees.leaves, V), nLeaf = trees.n, bGrass = buf(grass.data, V), bFlower = buf(flowers.data, V);
  const iGrass = buf(GRASS_IX, I), iFlower = buf(FLOWER_IX, I);
  const iLeaf = buf(new Uint16Array(quadIx(LEAVES, 4, [0, 1, 2, 2, 1, 3])), I);
  const iPetal = buf(new Uint16Array([0, 1, 2, 2, 1, 3, 2, 3, 5, 2, 5, 4]), I);

  await progress(.2, '調色');
  const vTerrain = [FLOAT_LAYOUT([3, 3, 1], 'vertex')], vBark = [FLOAT_LAYOUT([3, 3, 3, 1], 'vertex')], vb4 = [FLOAT_LAYOUT([4, 4], 'instance')], one = { mirror: true };
  const M = { terrain: mod(SCENE + TERRAIN), bark: mod(SCENE + BARK), leaf: mod(SCENE + LEAF) };
  const shadowMod = mod(COMMON + /*wgsl*/`@vertex fn vs(@location(0) p:vec3f)->@builtin(position) vec4f { return g.svp*vec4f(p,1.); }`);
  const shadowLeaf = mod(COMMON + /*wgsl*/`fn sway(p:vec2f,s:f32)->vec2f { return vec2f(0.); }` + LEAF.slice(0, LEAF.indexOf('@vertex')) + /*wgsl*/`@vertex fn vs(@builtin(vertex_index) vi:u32,@location(0) a:vec4f,@location(1) b:vec4f)->@builtin(position) vec4f { return g.svp*vec4f(pos(vi,a,b),1.); }`);
  const [plTerrain, plGrass, plFlower, plBark, plLeaf, plPetal, plWater, mTerrain, mBark, mLeaf, sBark, sLeaf] = await Promise.all([
    scene(M.terrain, vTerrain), scene(mod(SCENE + GRASS), vb4), scene(mod(SCENE + FLOWER), vb4), scene(M.bark, vBark), scene(M.leaf, vb4), scene(mod(SCENE + PETAL), []),
    scene(mod(SCENE + WATER), [], { layout: layout(lG, lScene, lMirror), topology: 'triangle-strip' }), scene(M.terrain, vTerrain, one), scene(M.bark, vBark, one), scene(M.leaf, vb4, one), depthOnly(shadowMod, vBark), depthOnly(shadowLeaf, vb4)]);
  const mesh = (p, pl, v, ix, n) => { p.setPipeline(pl); p.setVertexBuffer(0, v); p.setIndexBuffer(ix, 'uint32'); p.drawIndexed(n); };
  const leaves = (p, pl) => { p.setPipeline(pl); p.setVertexBuffer(0, bLeaf); p.setIndexBuffer(iLeaf, 'uint16'); p.drawIndexed(LEAVES * 6, nLeaf); };
  return {
    shore,
    sunBox() { const r = norm(cross(SUN, [0, 1, 0])), u = cross(r, SUN); mat.ortho(uni, 16, r, u, SUN.map(x => -x), [-1.5, 1.5, 1], 17, 11, 40); },
    shadow(p) { mesh(p, sBark, bBark, iBark, nBark); leaves(p, sLeaf); },
    mirror(p) { mesh(p, mTerrain, bTerrain, iTerrain, nTerrain); mesh(p, mBark, bBark, iBark, nBark); leaves(p, mLeaf); },
    main(p, V) {
      mesh(p, plBark, bBark, iBark, nBark); leaves(p, plLeaf);
      p.setPipeline(plFlower); p.setVertexBuffer(0, bFlower); p.setIndexBuffer(iFlower, 'uint16'); V.cells(p, flowers, 96, 60 * V.det);
      p.setPipeline(plGrass); p.setVertexBuffer(0, bGrass); p.setIndexBuffer(iGrass, 'uint16'); V.cells(p, grass, 36, 90 * V.det);
      p.setPipeline(plPetal); p.setIndexBuffer(iPetal, 'uint16'); p.drawIndexed(12, 420);
      mesh(p, plTerrain, bTerrain, iTerrain, nTerrain);
      p.setPipeline(plWater); p.setBindGroup(2, V.gMirror); p.draw(4);
    },
  };
};
