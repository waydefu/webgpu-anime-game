// Renderer: no DOM access, so tools/shot.mjs can run the same code outside a browser.
const HDR = 'rgba16float', DEPTH = 'depth32float', NEAR = .05;
const FLOAT_LAYOUT = (attrs, step) => {
  let o = 0; const a = attrs.map((n, i) => { const r = { shaderLocation: i, offset: o, format: n === 1 ? 'float32' : 'float32x' + n }; o += n * 4; return r; });
  return { arrayStride: o, stepMode: step, attributes: a };
};

// keepViews: never delete a view that was drawn to. See `mali` in main.js.
const createRenderer = async (device, outFormat, tier, progress = async () => {}, keepViews = false) => {
  const U = GPUTextureUsage, BU = GPUBufferUsage, VF = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, FR = GPUShaderStage.FRAGMENT;
  const buf = (data, usage) => { const b = device.createBuffer({ size: (data.byteLength + 3) & ~3, usage: usage | BU.COPY_DST }); device.queue.writeBuffer(b, 0, data); return b; };
  const tex = (w, h, format, usage, extra = {}) => device.createTexture({ size: [w, h, 1], format, usage, ...extra });
  const upload = (data, n, format, bytes, depth) => {
    const t = device.createTexture({ size: depth ? [n, n, n] : [n, n], dimension: depth ? '3d' : '2d', format, usage: U.TEXTURE_BINDING | U.COPY_DST });
    device.queue.writeTexture({ texture: t }, data, { bytesPerRow: n * bytes, rowsPerImage: n }, depth ? [n, n, n] : [n, n]); return t.createView();
  };
  const sRepeat = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' });
  const sClamp = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  const sCmp = device.createSampler({ magFilter: 'linear', minFilter: 'linear', compare: 'less' });
  const T2 = { sampleType: 'float' }, bgl = entries => device.createBindGroupLayout({ entries: entries.map((e, i) => ({ binding: i, ...e })) });
  const group = (layout, list) => device.createBindGroup({ layout, entries: list.map((resource, binding) => ({ binding, resource })) });

  const lG = bgl([{ visibility: VF, buffer: {} }]);
  const lScene = bgl([{ visibility: VF, sampler: {} }, { visibility: VF, sampler: {} }, { visibility: VF, sampler: { type: 'comparison' } }, { visibility: VF, texture: { sampleType: 'depth' } }, ...Array(4).fill({ visibility: VF, texture: T2 })]);
  const lMirror = bgl([{ visibility: FR, texture: T2 }]);
  const lBake = bgl([{ visibility: FR, sampler: {} }, { visibility: FR, sampler: {} }, { visibility: FR, texture: T2 }, { visibility: FR, texture: { ...T2, viewDimension: '3d' } }, { visibility: FR, texture: T2 }]);
  const lPost = bgl([{ visibility: FR, sampler: {} }, ...Array(4).fill({ visibility: FR, texture: T2 })]);
  const layout = (...l) => device.createPipelineLayout({ bindGroupLayouts: l });

  const uni = new Float32Array(60), uMain = device.createBuffer({ size: 240, usage: BU.UNIFORM | BU.COPY_DST }), uMir = device.createBuffer({ size: 240, usage: BU.UNIFORM | BU.COPY_DST });
  const gMain = group(lG, [{ buffer: uMain }]), gMir = group(lG, [{ buffer: uMir }]);

  // Content -------------------------------------------------------------------
  await progress(.05, '鋪草地');
  const noise = upload(noise2D(256), 256, 'rgba8unorm', 4), shore = upload(buildShoreMap(512), 512, 'rgba8unorm', 4);
  const terrain = buildTerrain(), grass = buildGrass(tier.keep), flowers = buildFlowers(tier.keep), trees = buildTrees(tier.keep);
  const V = BU.VERTEX, I = BU.INDEX;
  const bTerrain = buf(terrain.v, V), iTerrain = buf(terrain.ix, I), nTerrain = terrain.ix.length;
  const bBark = buf(trees.mesh.v, V), iBark = buf(trees.mesh.ix, I), nBark = trees.mesh.ix.length;
  const bLeaf = buf(trees.leaves, V), nLeaf = trees.n, bGrass = buf(grass.data, V), bFlower = buf(flowers.data, V);
  const quadIx = (count, verts, pattern, base = 0) => { const a = []; for (let i = 0; i < count; i++) for (const p of pattern) a.push(base + i * verts + p); return a; };
  const grassIx = [0, 1, 2, 2, 1, 3, 2, 3, 4], iGrass = buf(new Uint16Array([...quadIx(4, 5, grassIx), 0, 0]), I);
  const iLeaf = buf(new Uint16Array(quadIx(3, 4, [0, 1, 2, 2, 1, 3])), I);
  const iFlower = buf(new Uint16Array([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6, 6, 5, 7, ...quadIx(12, 4, [0, 1, 2, 2, 1, 3], 8), 56, 57, 58, 58, 57, 59]), I), iPetal = buf(new Uint16Array([0, 1, 2, 2, 1, 3, 2, 3, 5, 2, 5, 4]), I);

  // Pipelines -----------------------------------------------------------------
  await progress(.2, '調色');
  const pScene = layout(lG, lScene), pWater = layout(lG, lScene, lMirror), pPost = layout(lG, lPost), pBake = layout(lG, lBake), pShadow = layout(lG);
  const mod = code => device.createShaderModule({ code });
  const vb4 = FLOAT_LAYOUT([4, 4], 'instance');
  const scene = (code, buffers, l, samples, depthCompare = 'greater') => device.createRenderPipelineAsync({
    layout: l, vertex: { module: code, buffers }, fragment: { module: code, entryPoint: 'fs', targets: [{ format: HDR }] },
    primitive: { topology: 'triangle-list' }, depthStencil: { format: DEPTH, depthWriteEnabled: depthCompare === 'greater', depthCompare }, multisample: { count: samples },
  });
  const M = { terrain: mod(SCENE + TERRAIN), grass: mod(SCENE + GRASS), flower: mod(SCENE + FLOWER), bark: mod(SCENE + BARK), leaf: mod(SCENE + LEAF), petal: mod(SCENE + PETAL), sky: mod(SCENE + SKY), water: mod(SCENE + WATER) };
  const vTerrain = [FLOAT_LAYOUT([3, 3, 1], 'vertex')], vBark = [FLOAT_LAYOUT([3, 3, 3, 1], 'vertex')], S = tier.msaa;
  const [plTerrain, plGrass, plFlower, plBark, plLeaf, plPetal, plSky, mTerrain, mBark, mLeaf] = await Promise.all([
    scene(M.terrain, vTerrain, pScene, S), scene(M.grass, [vb4], pScene, S), scene(M.flower, [vb4], pScene, S), scene(M.bark, vBark, pScene, S), scene(M.leaf, [vb4], pScene, S), scene(M.petal, [], pScene, S), scene(M.sky, [], pScene, S, 'greater-equal'),
    scene(M.terrain, vTerrain, pScene, 1), scene(M.bark, vBark, pScene, 1), scene(M.leaf, [vb4], pScene, 1)]);
  const plWater = await device.createRenderPipelineAsync({ layout: pWater, vertex: { module: M.water }, fragment: { module: M.water, targets: [{ format: HDR }] }, primitive: { topology: 'triangle-strip' }, depthStencil: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater' }, multisample: { count: S } });
  const shadowMod = mod(COMMON + /*wgsl*/`@vertex fn vs(@location(0) p:vec3f)->@builtin(position) vec4f { return g.svp*vec4f(p,1.); }`);
  const shadowLeaf = mod(COMMON + /*wgsl*/`fn sway(p:vec2f,s:f32)->vec2f { return vec2f(0.); }` + LEAF.slice(0, LEAF.indexOf('@vertex')) + /*wgsl*/`@vertex fn vs(@builtin(vertex_index) vi:u32,@location(0) a:vec4f,@location(1) b:vec4f)->@builtin(position) vec4f { return g.svp*vec4f(pos(vi,a,b),1.); }`);
  const depthOnly = (module, buffers) => device.createRenderPipelineAsync({ layout: pShadow, vertex: { module, buffers }, primitive: { topology: 'triangle-list' }, depthStencil: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'less', depthBias: 2, depthBiasSlopeScale: 1.5 } });
  const [sBark, sLeaf] = await Promise.all([depthOnly(shadowMod, vBark), depthOnly(shadowLeaf, [vb4])]);
  const post = mod(POST), bake = mod(BAKE);
  const full = (module, entryPoint, format, l) => device.createRenderPipelineAsync({ layout: l, vertex: { module }, fragment: { module, entryPoint, targets: [{ format }] }, primitive: { topology: 'triangle-list' } });
  const addBlend = { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'one' } };
  const [qHalf, qDof, qBright, qDown, qRays, qFinal, bCloud, bPano] = await Promise.all([full(post, 'half', HDR, pPost), full(post, 'dof', HDR, pPost), full(post, 'bright', HDR, pPost), full(post, 'down', HDR, pPost), full(post, 'rays', HDR, pPost), full(post, 'finish', outFormat, pPost), full(bake, 'cloud', 'rgba8unorm', pBake), full(bake, 'pano', 'rgba8unorm', pBake)]);
  const qUp = await device.createRenderPipelineAsync({ layout: pPost, vertex: { module: post }, fragment: { module: post, entryPoint: 'up', targets: [{ format: HDR, blend: addBlend }] }, primitive: { topology: 'triangle-list' } });

  // Bakes ---------------------------------------------------------------------
  const sunR = norm(cross(SUN, [0, 1, 0])), sunU = cross(sunR, SUN), sunF = SUN.map(x => -x);
  mat.ortho(uni, 16, sunR, sunU, sunF, [-1.5, 1.5, 1], 17, 11, 40);
  uni.set(SUN, 48); device.queue.writeBuffer(uMain, 0, uni);
  const shadowT = tex(tier.shadow, tier.shadow, DEPTH, U.RENDER_ATTACHMENT | U.TEXTURE_BINDING), shadowV = shadowT.createView();
  {
    const e = device.createCommandEncoder(), p = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: shadowV, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' } });
    p.setBindGroup(0, gMain); p.setPipeline(sBark); p.setVertexBuffer(0, bBark); p.setIndexBuffer(iBark, 'uint32'); p.drawIndexed(nBark);
    p.setPipeline(sLeaf); p.setVertexBuffer(0, bLeaf); p.setIndexBuffer(iLeaf, 'uint16'); p.drawIndexed(18, nLeaf); p.end(); device.queue.submit([e.finish()]);
  }
  await progress(.35, '畫雲');
  const gBake = group(lBake, [sRepeat, sClamp, upload(buildCloudMap(512), 512, 'rgba16float', 8), upload(noise3D(64), 64, 'rgba8unorm', 4, true), noise]);
  const cloudT = tex(tier.cloud, tier.cloud * .21 | 0, 'rgba8unorm', U.RENDER_ATTACHMENT | U.TEXTURE_BINDING), panoT = tex(4096, 512, 'rgba8unorm', U.RENDER_ATTACHMENT | U.TEXTURE_BINDING), cloudV = cloudT.createView(), panoV = panoT.createView();
  // The cloud bake is cut into strips so that no single submit runs long enough to trip a driver watchdog.
  const strips = 16;
  for (let i = 0; i <= strips; i++) {
    const t = i < strips ? cloudT : panoT, e = device.createCommandEncoder(), p = e.beginRenderPass({ colorAttachments: [{ view: i < strips ? cloudV : panoV, loadOp: i % strips ? 'load' : 'clear', storeOp: 'store' }] });
    p.setBindGroup(0, gMain); p.setBindGroup(1, gBake); p.setPipeline(i < strips ? bCloud : bPano);
    if (i < strips) { const a = Math.floor(t.width * i / strips), b = Math.floor(t.width * (i + 1) / strips); p.setScissorRect(a, 0, b - a, t.height); }
    p.draw(3); p.end(); device.queue.submit([e.finish()]); await device.queue.onSubmittedWorkDone(); await progress(.35 + .6 * i / strips, '畫雲');
  }
  const gScene = group(lScene, [sRepeat, sClamp, sCmp, shadowV, cloudV, panoV, noise, shore]);

  // Render targets, recreated when the size changes ------------------------------
  let W = 0, H = 0, R = null; const kept = new Map();
  const resize = (w, h) => {
    if (w === W && h === H) return; W = w; H = h;
    const old = kept.get(w + 'x' + h); if (old) { R = old; return; }
    if (!keepViews || kept.size > 5) { for (const s of keepViews ? kept.values() : R ? [R] : []) for (const t of s.all) t.destroy(); kept.clear(); }
    const all = [], mk = (a, b, f, samples = 1, u = U.RENDER_ATTACHMENT | U.TEXTURE_BINDING) => { const t = tex(Math.max(1, a | 0), Math.max(1, b | 0), f, u, { sampleCount: samples }); all.push(t); return t.createView(); };
    const color = mk(w, h, HDR), ms = S > 1 ? mk(w, h, HDR, S, U.RENDER_ATTACHMENT) : null, depth = mk(w, h, DEPTH, S, U.RENDER_ATTACHMENT);
    const mir = mk(w / 2, h / 2, HDR), mirD = mk(w / 2, h / 2, DEPTH, 1, U.RENDER_ATTACHMENT), half = mk(w / 2, h / 2, HDR), dof = mk(w / 2, h / 2, HDR), rays = mk(w / 4, h / 4, HDR);
    const bl = []; for (let i = 0; i < 6; i++) bl.push(mk(w / 4 / 2 ** i, h / 4 / 2 ** i, HDR));
    const att = (view, load = 'clear') => ({ colorAttachments: [{ view, loadOp: load, storeOp: 'store', clearValue: [0, 0, 0, 0] }] }), pg = (a, b = a, c = a, d = a) => group(lPost, [sClamp, a, b, c, d]);
    R = {
      all, half,
      main: { colorAttachments: [{ view: ms || color, resolveTarget: ms ? color : undefined, loadOp: 'clear', storeOp: ms ? 'discard' : 'store', clearValue: [0, 0, 0, 0] }], depthStencilAttachment: { view: depth, depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'discard' } },
      mirror: { ...att(mir), depthStencilAttachment: { view: mirD, depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'discard' } }, gMirror: group(lMirror, [mir]),
      passes: [[att(half), qHalf, pg(color)], [att(dof), qDof, pg(half)], [att(bl[0]), qBright, pg(half)],
        ...bl.slice(1).map((v, i) => [att(v), qDown, pg(bl[i])]), ...bl.slice(0, -1).map((v, i) => [att(v, 'load'), qUp, pg(bl[i + 1])]).reverse(), [att(rays), qRays, pg(half, color)]],
      final: pg(color, dof, bl[0], rays),
    };
    if (keepViews) kept.set(w + 'x' + h, R);
  };

  // Per-frame state lives in preallocated arrays.
  const f = [0, 0, 0], r = [0, 0, 0], u = [0, 0, 0], out = { colorAttachments: [{ view: null, loadOp: 'clear', storeOp: 'store' }] };
  const stats = { tufts: 0, draws: 0 };
  const cells = (p, set, indices, tx, maxD, cam) => {
    const c = set.cells, rad = CELL * .75, k = Math.sqrt(1 + tx * tx);
    for (let i = 0; i < set.count * 4; i += 4) {
      const x = c[i] - cam[0], z = c[i + 1] - cam[2], fl = Math.hypot(f[0], f[2]) || 1, d = (x * f[0] + z * f[2]) / fl, s = Math.abs(x * r[0] + z * r[2]);
      if (d < -rad || d > maxD || (s - Math.max(d, 0) * tx) / k > rad + .5) continue;
      p.drawIndexed(indices, c[i + 3], 0, 0, c[i + 2]); stats.draws++; stats.tufts += c[i + 3];
    }
  };
  // cam = x, y, z, yaw, pitch, vertical fov (radians), focus distance, time.
  const frame = (target, cam, det = 1, query = null) => {
    const cy = Math.cos(cam[3]), sy = Math.sin(cam[3]), cp = Math.cos(cam[4]), sp = Math.sin(cam[4]);
    f[0] = sy * cp; f[1] = sp; f[2] = -cy * cp; r[0] = cy; r[1] = 0; r[2] = sy; u[0] = -sy * sp; u[1] = cp; u[2] = cy * sp;
    const ty = Math.tan(cam[5] / 2), tx = ty * W / H;
    mat.viewProj(uni, 0, r, u, f, cam, tx, ty, NEAR, false);
    uni[32] = cam[0]; uni[33] = cam[1]; uni[34] = cam[2]; uni[35] = cam[7];
    for (let i = 0; i < 3; i++) { uni[36 + i] = f[i]; uni[40 + i] = r[i] * tx; uni[44 + i] = u[i] * ty; uni[48 + i] = SUN[i]; }
    uni[52] = W; uni[53] = H; uni[54] = 1 / W; uni[55] = 1 / H; uni[56] = cam[6]; uni[57] = 0;
    device.queue.writeBuffer(uMain, 0, uni);
    // The lake reflection is drawn from a camera mirrored below the water.
    mat.viewProj(uni, 0, r, u, f, cam, tx, ty, NEAR, true); uni[33] = -cam[1]; uni[57] = 1;
    device.queue.writeBuffer(uMir, 0, uni);
    stats.tufts = stats.draws = 0;
    const e = device.createCommandEncoder();
    let p = e.beginRenderPass(R.mirror); p.setBindGroup(0, gMir); p.setBindGroup(1, gScene);
    p.setPipeline(mTerrain); p.setVertexBuffer(0, bTerrain); p.setIndexBuffer(iTerrain, 'uint32'); p.drawIndexed(nTerrain);
    p.setPipeline(mBark); p.setVertexBuffer(0, bBark); p.setIndexBuffer(iBark, 'uint32'); p.drawIndexed(nBark);
    p.setPipeline(mLeaf); p.setVertexBuffer(0, bLeaf); p.setIndexBuffer(iLeaf, 'uint16'); p.drawIndexed(18, nLeaf); p.end();

    p = e.beginRenderPass(R.main); p.setBindGroup(0, gMain); p.setBindGroup(1, gScene);
    p.setPipeline(plBark); p.setVertexBuffer(0, bBark); p.setIndexBuffer(iBark, 'uint32'); p.drawIndexed(nBark);
    p.setPipeline(plLeaf); p.setVertexBuffer(0, bLeaf); p.setIndexBuffer(iLeaf, 'uint16'); p.drawIndexed(18, nLeaf);
    p.setPipeline(plFlower); p.setVertexBuffer(0, bFlower); p.setIndexBuffer(iFlower, 'uint16'); cells(p, flowers, 96, tx, 60 * det, cam);
    p.setPipeline(plGrass); p.setVertexBuffer(0, bGrass); p.setIndexBuffer(iGrass, 'uint16'); cells(p, grass, 36, tx, 90 * det, cam);
    p.setPipeline(plPetal); p.setIndexBuffer(iPetal, 'uint16'); p.drawIndexed(12, 420);
    p.setPipeline(plTerrain); p.setVertexBuffer(0, bTerrain); p.setIndexBuffer(iTerrain, 'uint32'); p.drawIndexed(nTerrain);
    p.setPipeline(plWater); p.setBindGroup(2, R.gMirror); p.draw(4);
    p.setPipeline(plSky); p.draw(3); p.end();
    for (const [d, q, b] of R.passes) { p = e.beginRenderPass(d); p.setPipeline(q); p.setBindGroup(0, gMain); p.setBindGroup(1, b); p.draw(3); p.end(); }
    out.colorAttachments[0].view = target; p = e.beginRenderPass(out); p.setPipeline(qFinal); p.setBindGroup(0, gMain); p.setBindGroup(1, R.final); p.draw(3); p.end();
    if (query) query(e);
    device.queue.submit([e.finish()]);
  };
  await progress(1, '');
  return { resize, frame, stats };
};
