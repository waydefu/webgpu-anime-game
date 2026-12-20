// Draws the figure made by tools/figure-pack.py. The file is optional: without it the scene has nobody in it.
const FIGURE = (n, span, mid) => /*wgsl*/`
struct FV { @location(0) p:vec4f, @location(1) n:vec4f, @location(2) u:vec2f, @location(3) k:vec4u, @location(4) j:vec4u, @location(5) w:vec4f };
@group(GROUP) @binding(0) var<uniform> bones:array<vec4f,${n * 3 + 7}>;
fn pose(v:FV)->mat2x3f {
  let p=vec4f(v.p.xyz*${span.toFixed(4)}+vec3f(0.,${mid.toFixed(4)},0.),1.); var a=vec4f(0.); var b=vec4f(0.); var c=vec4f(0.);
  for(var i=0;i<4;i++){ let j=v.j[i]*3u; a+=bones[j]*v.w[i]; b+=bones[j+1u]*v.w[i]; c+=bones[j+2u]*v.w[i]; }
  var w=vec3f(dot(a,p),dot(b,p),dot(c,p)); let n=vec3f(dot(a.xyz,v.n.xyz),dot(b.xyz,v.n.xyz),dot(c.xyz,v.n.xyz)); let e=f32(v.k.y)/255.; let m=bones[${n * 3}];
  if(v.k.x==1u){
    // The skirt: six panels round it lead the cloth between them, more and more towards the hem.
    let az=atan2(p.x,p.z); var s=vec2f(0.); var t=0.; var at=array<f32,6>(.559,1.571,2.653,-2.653,-1.571,-.559);
    for(var i=0;i<6;i++){ var d=abs(az-at[i]); d=min(d,6.28319-d); let q=max(0.,1.15-d); s+=bones[${n * 3 + 1}+i].xy*q; t+=q; }
    s/=t; let h=e*e*(1.5-.5*e)*.544; w+=vec3f(s.x*h,0.,s.y*h);
  }
  if(v.k.x==2u){
    // The ends of the ribbons: a wave that runs down from the knot.
    let f=sin(m.x-e*5.2+sign(p.x)*1.1)*e; let g=sin(m.x*.62-e*3.1+p.x*9.)*e; w+=vec3f(m.z*.35,.25,-m.y*.0)*f*.011+vec3f(-m.w,0.,m.z)*g*.009+vec3f(.0045,.0022,.0006)*(m.y-2.)*e*e;
  }
  return mat2x3f(w+g.off.xyz,n);
}`;
const FIGURE_LOOK = /*wgsl*/`
@group(2) @binding(1) var skinT:texture_2d_array<f32>;
@group(2) @binding(2) var skinS:sampler;
struct FO { @builtin(position) p:vec4f, @location(0) w:vec3f, @location(1) n:vec3f, @location(2) u:vec2f, @location(3) @interpolate(flat) l:vec3f, @location(4) r:vec3f };
@vertex fn vs(v:FV)->FO { let m=pose(v); return FO(g.vp*vec4f(m[0],1.),m[0],m[1],v.u,vec3f(f32(v.k.z),v.n.w,BLUSH),v.p.xyz); }
fn paint(i:FO,t:vec4f)->vec3f {
  let face=i.l.y>.5; var n=normalize(i.n); let v=normalize(g.cam.xyz-i.w); if(dot(n,v)<0.&&!face){ n=-n; }
  // A drawn face has no shadow from its own nose: its normals are flattened towards the light.
  if(face){ n=normalize(vec3f(n.x,n.y*.3,n.z)+g.sun.xyz*.35); }
  var a=pow(t.rgb,vec3f(2.2));
  // The cheeks redden with a smile.
  if(face){ let q=(vec2f(abs(i.r.x),i.r.y)-vec2f(CHEEK))/vec2f(.026,.013); a*=mix(vec3f(1.),vec3f(1.,.70,.68),i.l.z*exp(-dot(q,q))*step(0.,i.r.z)); }
  let s=shadow(i.w+g.sun.xyz*.05+n*.02); let d=dot(n,g.sun.xyz);
  let lit=sst(-.02,.16,d)*s; let top=n.y*.5+.5;
  var c=mix(a*mix(vec3f(.60,.60,.80),vec3f(.80,.84,1.02),top),a*vec3f(1.16,1.08,.98),lit);
  let rim=pow(1.-sat(dot(n,v)),3.)*sat(dot(-v,g.sun.xyz)*.5+.6)*select(1.,.25,face); return c+a*C(1.,.93,.82)*rim*(.25+.55*s);
}
// Like the trees she stays out of the near blur: one looks at her, so she is never the blurred thing in front of the lens.
@fragment fn fs(i:FO)->@location(0) vec4f { let t=textureSample(skinT,skinS,i.u,i32(i.l.x)); if(t.a<.5){discard;} return outFar(i.w,paint(i,t)); }
@fragment fn soft(i:FO)->@location(0) vec4f { let t=textureSample(skinT,skinS,i.u,i32(i.l.x)); if(t.a<.02){discard;} return vec4f(out(i.w,paint(i,t)).rgb,t.a); }`;

// data: the file. pixels(bytes, size, level, layer): gives each picture as { image } for the browser or { raw } for tools.
const createFigure = async (K, data, pixels) => {
  const { device, tier, buf, mod, scene, layout, lG, lScene } = K, size = new DataView(data).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size))), part = ([o, l]) => new Uint8Array(data, 4 + size + o, l);
  const V = GPUBufferUsage.VERTEX, VF = GPUShaderStage.VERTEX, FR = GPUShaderStage.FRAGMENT, n = H.joints.length, motion = createMotion(H.joints, 11, H.moves), skip = tier.msaa > 1 ? 0 : 1; // the lowest quality leaves out the largest pictures
  const base = new Int16Array(part(H.pos).slice().buffer), live = base.slice(0, H.face * 4), sum = new Float32Array(H.face * 4), bPos = buf(base, V), bRest = buf(part(H.rest), V), bIx = buf(part(H.index), GPUBufferUsage.INDEX), bBones = device.createBuffer({ size: motion.out.skin.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const morphs = Object.entries(H.morphs).map(([key, m]) => ({ key, k: m.big / H.span / 32767 * 32767, at: new Uint16Array(part(m.at).slice().buffer), d: new Int16Array(part(m.d).slice().buffer) })), last = {};
  const tex = device.createTexture({ size: [H.size >> skip, H.size >> skip, H.layers], mipLevelCount: H.levels - skip, format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
  for (let m = skip; m < H.levels; m++) for (let l = 0; l < H.layers; l++) {
    const w = H.size >> m, i = m * H.layers + l, to = { texture: tex, mipLevel: m - skip, origin: [0, 0, l] }, p = await pixels(part(H.pictures[i]), i);
    if (p.raw) device.queue.writeTexture(to, p.raw, { bytesPerRow: w * 4 }, [w, w]); else {
      // Some browsers cannot copy a decoded picture straight to the GPU; then it goes through a plain canvas.
      try { device.queue.copyExternalImageToTexture({ source: p.image }, to, [w, w]); } catch { const c = new OffscreenCanvas(w, w).getContext('2d', { willReadFrequently: true }); c.drawImage(p.image, 0, 0); device.queue.writeTexture(to, c.getImageData(0, 0, w, w).data, { bytesPerRow: w * 4 }, [w, w]); }
      p.image.close();
    }
  }
  const lBones = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: VF, buffer: {} }] }), lSkin = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: VF, buffer: {} }, { binding: 1, visibility: FR, texture: { viewDimension: '2d-array' } }, { binding: 2, visibility: FR, sampler: {} }] });
  const sam = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: skip ? 1 : 4 }), gBones = device.createBindGroup({ layout: lBones, entries: [{ binding: 0, resource: { buffer: bBones } }] }), gSkin = device.createBindGroup({ layout: lSkin, entries: [{ binding: 0, resource: { buffer: bBones } }, { binding: 1, resource: tex.createView({ dimension: '2d-array' }) }, { binding: 2, resource: sam }] });
  const A = (shaderLocation, offset, format) => ({ shaderLocation, offset, format }), vb = [{ arrayStride: 8, attributes: [A(0, 0, 'snorm16x4')] }, { arrayStride: 20, attributes: [A(1, 0, 'snorm8x4'), A(2, 4, 'unorm16x2'), A(3, 8, 'uint8x4'), A(4, 12, 'uint8x4'), A(5, 16, 'unorm8x4')] }];
  const code = g => FIGURE(n, H.span, H.mid).replace('GROUP', g), look = mod(SCENE + code(2) + FIGURE_LOOK.replace('BLUSH', `bones[${n * 3 + 1}].z`).replace('CHEEK', `${(.046 / H.span).toFixed(4)},${((1.163 - H.mid) / H.span).toFixed(4)}`).replace('vec2f(.026,.013)', `vec2f(${(.026 / H.span).toFixed(4)},${(.013 / H.span).toFixed(4)})`)), lay = layout(lG, lScene, lSkin), see = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } };
  const [plSolid, plSoft, plShade] = await Promise.all([scene(look, vb, { layout: lay }), scene(look, vb, { layout: lay, fs: 'soft', blend: see, write: false }), K.depthOnly(mod(COMMON + code(1) + /*wgsl*/`@vertex fn vs(v:FV)->@builtin(position) vec4f { return g.svp*vec4f(pose(v)[0],1.); }`), vb, layout(lG, lBones))]);
  const bindMesh = p => { p.setVertexBuffer(0, bPos); p.setVertexBuffer(1, bRest); p.setIndexBuffer(bIx, 'uint16'); };
  return {
    motion, morphs: H.morphs,
    update(dt, wind, you, yaw) {
      const o = motion.update(dt, wind, you, yaw); device.queue.writeBuffer(bBones, 0, o.skin);
      let same = true; for (const m of morphs) if (Math.abs((last[m.key] ?? 0) - o.weights[m.key]) > 5e-4) same = false; if (same) return;
      for (let i = 0; i < sum.length; i++) sum[i] = base[i];
      for (const m of morphs) { const w = last[m.key] = o.weights[m.key]; if (Math.abs(w) < 1e-4) continue; const k = w * m.k; for (let i = 0, q = 0; i < m.at.length; i++, q += 3) { const j = m.at[i] * 4; sum[j] += m.d[q] * k; sum[j + 1] += m.d[q + 1] * k; sum[j + 2] += m.d[q + 2] * k; } }
      for (let i = 0; i < sum.length; i++) live[i] = sum[i]; device.queue.writeBuffer(bPos, 0, live);
    },
    shadow(p) { p.setPipeline(plShade); p.setBindGroup(1, gBones); bindMesh(p); p.drawIndexed(H.solid); },
    draw(p) { p.setBindGroup(2, gSkin); bindMesh(p); p.setPipeline(plSolid); p.drawIndexed(H.solid); p.setPipeline(plSoft); p.drawIndexed(H.clear, 1, H.solid); },
  };
};
