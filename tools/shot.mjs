// Headless renders and GPU timings with the page's own renderer, through Dawn for Node (npm package `webgpu`).
// `flight` instead of a shot list glides through all shots, prints per-frame times and writes flight.mp4.
// The lake by default; PAGE=sea renders the views of tools/sea-views.mjs instead, or @file.json, a saved state of the game.
// FIGURE=local/hikari puts the figure of tools/figure-pack.py (.bin and .raw) in the seaside. The list `film:<view>:<seconds>` writes <view>.mp4.
// Usage: WEBGPU=/path/to/node_modules/webgpu node tools/shot.mjs <out-dir> [shots, e.g. 0,2] [WxH] [time] [tier 0-2]
import fs from 'fs'; import zlib from 'zlib'; import { spawn } from 'child_process'; import path from 'path'; import { createRequire } from 'module'; import { pathToFileURL } from 'url';
const req = createRequire(import.meta.url), entry = process.env.WEBGPU ? path.join(process.env.WEBGPU, 'index.js') : req.resolve('webgpu');
const { create, globals } = await import(pathToFileURL(entry)); Object.assign(globalThis, globals);
const [dir = '.', list = '0,1,2,3,4,5', size = '1600x720', time = '20', tierN = '2'] = process.argv.slice(2), [W, H] = size.split('x').map(Number);
const src = path.join(path.dirname(new URL(import.meta.url).pathname), '../source/src');
const sea = process.env.PAGE === 'sea', files = sea ? ['quality', 'math', 'sea/world', 'sea/props', 'sea/train', 'shaders', 'sea/shaders', 'sea/motion', 'sea/figure', 'sea/scene', 'render'] : ['quality', 'math', 'lake/world', 'shaders', 'lake/shaders', 'lake/shots', 'lake/scene', 'render'];
const code = files.map(f => fs.readFileSync(path.join(decodeURIComponent(src), f + '.js'), 'utf8')).join('\n');
const { TIERS, createRenderer, shotCam, SHOTS } = new Function(code + `\nreturn { TIERS, createRenderer, ${sea ? 'shotCam: 0, SHOTS: 0' : 'shotCam, SHOTS'} };`)();

const gpu = create(['backend=vulkan']), adapter = await gpu.requestAdapter({ powerPreference: 'high-performance' });
const device = await adapter.requestDevice({ requiredFeatures: ['timestamp-query'], requiredLimits: { maxTextureDimension2D: 8192 } });
console.log('GPU:', adapter.info.device, adapter.info.description); let errors = 0;
device.addEventListener('uncapturederror', e => { if (errors++ < 4) console.log('GPU ERROR:', e.error.message.slice(0, 900)); });
let t0 = performance.now(); const R = await createRenderer(device, 'rgba8unorm', TIERS[+tierN]); console.log('load', (performance.now() - t0).toFixed(0), 'ms');
const t = device.createTexture({ size: [W, H], format: 'rgba8unorm', usage: 17 }), row = Math.ceil(W * 4 / 256) * 256, rb = device.createBuffer({ size: row * H, usage: 9 });
const crc = b => zlib.crc32(b) >>> 0, chunk = (n, d) => { const l = Buffer.alloc(4), c = Buffer.alloc(4), x = Buffer.concat([Buffer.from(n), d]); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(x)); return Buffer.concat([l, x, c]); };
const png = px => { const raw = Buffer.alloc((W * 3 + 1) * H); for (let y = 0; y < H; y++) for (let x = 0, o = y * (W * 3 + 1) + 1, i = y * row; x < W; x++, o += 3, i += 4) { raw[o] = px[i]; raw[o + 1] = px[i + 1]; raw[o + 2] = px[i + 2]; } const h = Buffer.alloc(13); h.writeUInt32BE(W); h.writeUInt32BE(H, 4); h[8] = 8; h[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]); };
fs.mkdirSync(dir, { recursive: true }); R.resize(W, H); const cam = new Float64Array(8), view = t.createView();
const grab = async name => { R.frame(view, cam, 1, e => e.copyTextureToBuffer({ texture: t }, { buffer: rb, bytesPerRow: row }, [W, H])); await rb.mapAsync(1); fs.writeFileSync(path.join(dir, name + '.png'), png(new Uint8Array(rb.getMappedRange()))); rb.unmap(); };
if (process.env.FIGURE) {
  const b = fs.readFileSync(process.env.FIGURE + '.bin'), raw = fs.readFileSync(process.env.FIGURE + '.raw'), H = JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0))), at = i => { let o = 0; for (let k = 0; k < i; k++) o += (H.size >> (k / H.layers | 0)) ** 2 * 4; return o; };
  await R.world.figure(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), async (_, i) => ({ raw: raw.subarray(at(i), at(i + 1)) }));
}
const film = async (file, frames, at, rate = 30) => {
  const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${row / 4}x${H}`, '-r', String(rate), '-i', '-', '-vf', `crop=${W}:${H}:0:0`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(dir, file)], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < frames; i++) { at(i); R.frame(view, cam, 1, e => e.copyTextureToBuffer({ texture: t }, { buffer: rb, bytesPerRow: row }, [W, H])); await rb.mapAsync(1); if (!ff.stdin.write(Buffer.from(rb.getMappedRange().slice(0)))) await new Promise(r => ff.stdin.once('drain', r)); rb.unmap(); }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
};
if (sea) {
  const { views } = await import('./sea-views.mjs');
  for (const n of list.split(',')) {
    if (n.startsWith('film:')) { const [, v, s] = n.split(':'); for (let i = -120; i < 0; i++) { views[v](cam, R.world, W / H, 0); cam[7] = +time + i / 60; R.frame(view, cam); } await film(v + '.mp4', s * 60, i => { views[v](cam, R.world, W / H, i / 60); cam[7] = +time + i / 60; }, 60); console.log(v + '.mp4'); continue; }
    if (n[0] === '@') { const s = JSON.parse(fs.readFileSync(n.slice(1))); cam.set(s.cam); Object.assign(R.world.state, s.st); } else views[n](cam, R.world, W / H); for (let i = -90; i <= 0; i++) { cam[7] = +time + i / 60; if (process.env.FIGURE || !i) R.frame(view, cam); } await device.queue.onSubmittedWorkDone();
    t0 = performance.now(); for (let i = 0; i < 40; i++) { cam[7] = +time + i / 60; R.frame(view, cam); } await device.queue.onSubmittedWorkDone(); const ms = (performance.now() - t0) / 40; if (!process.env.FIGURE) cam[7] = +time;
    await grab(n[0] === '@' ? path.basename(n, '.json') : n); console.log(`${n}: ${ms.toFixed(2)} ms/frame, ${R.stats.draws} cell draws`);
  }
} else if (list === 'flight') {
  const N = 600, a = new Float64Array(8), b = new Float64Array(8), ms = [];
  const at = i => { const k = i / N * (SHOTS.length - 1), j = Math.min(SHOTS.length - 2, k | 0), u = Math.min(1, Math.max(0, (k - j) * 1.5 - .25)), e = u * u * (3 - 2 * u); shotCam(j, a, W / H); shotCam(j + 1, b, W / H); for (let q = 0; q < 7; q++) cam[q] = a[q] + (b[q] - a[q]) * e; cam[7] = +time + i / 30; };
  for (let i = 0; i < 30; i++) { at(0); R.frame(view, cam); await device.queue.onSubmittedWorkDone(); }
  for (let i = 0; i < N; i++) { at(i); t0 = performance.now(); R.frame(view, cam); await device.queue.onSubmittedWorkDone(); ms.push(performance.now() - t0); }
  ms.sort((x, y) => x - y); console.log(`flight ${W}x${H}, ${N} frames: mean ${(ms.reduce((x, y) => x + y) / N).toFixed(2)} ms, p99 ${ms[N * .99 | 0].toFixed(2)} ms, max ${ms[N - 1].toFixed(2)} ms`);
  await film('flight.mp4', N, at);
} else for (const s of list.split(',').map(Number)) {
  shotCam(s, cam, W / H); cam[7] = +time; R.frame(view, cam); await device.queue.onSubmittedWorkDone();
  // Frame cost: submit 40 frames back to back and wait, so the GPU is never idle between them.
  t0 = performance.now(); for (let i = 0; i < 40; i++) { cam[7] = +time + i / 60; R.frame(view, cam); } await device.queue.onSubmittedWorkDone(); const ms = (performance.now() - t0) / 40;
  cam[7] = +time; R.frame(view, cam, 1, e => e.copyTextureToBuffer({ texture: t }, { buffer: rb, bytesPerRow: row }, [W, H])); await rb.mapAsync(1);
  fs.writeFileSync(path.join(dir, `shot${s}.png`), png(new Uint8Array(rb.getMappedRange()))); rb.unmap();
  console.log(`shot${s} ${SHOTS[s][0]}: ${ms.toFixed(2)} ms/frame, ${R.stats.tufts} tufts, ${R.stats.draws} cell draws`);
}
console.log('GPU errors:', errors); process.exit(errors ? 1 : 0);
