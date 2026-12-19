// Page: canvas, camera, input, adaptive resolution.
const $ = id => document.getElementById(id);
const fail = (title, text) => { $('load').hidden = true; $('err').hidden = false; $('errT').textContent = title; $('errP').textContent = text; };
const store = { get: k => { try { return localStorage.getItem('st.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('st.' + k, v); } catch { /* private mode */ } } };

if (!navigator.gpu) return fail('這個瀏覽器不支援 WebGPU', isSecureContext ? '請改用新版的 Chrome。' : '這個網址不是安全連線，請用 https 或 localhost 開啟。');
const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
if (!adapter) return fail('這個瀏覽器拿不到顯示晶片', '請改用手機的 Chrome 開啟，或在瀏覽器設定中打開硬體加速。');

// A load that never finished last time means this tier was too heavy: start one lower.
const touch = matchMedia('(pointer: coarse)').matches, mem = navigator.deviceMemory || 4;
let tierN = clamp(+(store.get('tier') ?? (touch ? (mem >= 8 ? 1 : 0) : (mem >= 8 ? 2 : 1))), 0, 2) | 0;
if (store.get('loading') === '1' && tierN > 0) tierN--;
tierN = Math.min(tierN, adapter.limits.maxTextureDimension2D >= 8192 ? 2 : 1);
store.set('tier', tierN); store.set('loading', '1');
const tier = TIERS[tierN];
const device = await adapter.requestDevice({ requiredLimits: { maxTextureDimension2D: Math.min(8192, adapter.limits.maxTextureDimension2D) } });
device.lost.then(i => { if (i.reason === 'destroyed') return; if (tierN > 0) store.set('tier', tierN - 1); store.set('loading', '0'); fail('顯示晶片中斷了', '重新整理頁面會用較低的畫質再試一次。'); });
let gpuErr = ''; device.addEventListener('uncapturederror', e => { if (!gpuErr) { gpuErr = e.error.message; console.error(gpuErr); } });

const canvas = $('c'), ctx = canvas.getContext('webgpu'), format = navigator.gpu.getPreferredCanvasFormat();
// Arm Mali drivers before r52p0 mix up render targets when the handle of a deleted view is used again (Arm erratum 3786926):
// flashes, stripes, missing parts. Chrome avoids it from version 161 on. Until then, draw to a texture of our own that stays
// alive and copy it to the canvas, whose view would otherwise be a new one every frame. 'opaque' would also cost a view per frame:
// Chrome then runs its own pass over the canvas to set alpha to 1. The last shader already writes 1, so 'premultiplied' looks the same.
const mali = adapter.info?.vendor === 'arm', shown = new Map(); let front = null, drawn = '', info = false;
ctx.configure({ device, format, alphaMode: mali ? 'premultiplied' : 'opaque', usage: mali ? GPUTextureUsage.COPY_DST : GPUTextureUsage.RENDER_ATTACHMENT });
const present = e => e.copyTextureToTexture({ texture: front.tex }, { texture: ctx.getCurrentTexture() }, [front.tex.width, front.tex.height]);
const R = await createRenderer(device, format, tier, async (t, text) => { $('bar').style.transform = `scaleX(${t})`; if (text) $('msg').textContent = text; await new Promise(r => setTimeout(r)); }, mali);
if (gpuErr) return fail('繪圖程式啟動失敗', gpuErr.slice(0, 300));

// Camera: a fixed shot plus the player's own look-around and zoom, eased every frame.
const cam = new Float64Array(8), goal = new Float64Array(8), from = new Float64Array(8), look = new Float64Array(6), sway = new Float64Array(3); // look: yaw, pitch, zoom, and their targets
let shot = 0, blend = 1;
const aspect = () => innerWidth > 0 && innerHeight > 0 ? innerWidth / innerHeight : 16 / 9; // a hidden page can report 0 x 0
const label = () => { info = false; $('name').textContent = `${shot + 1}／${SHOTS.length}　${SHOTS[shot][0]}`; };
const setShot = i => {
  shot = (i + SHOTS.length) % SHOTS.length; shotCam(shot, goal, aspect()); blend = 0;
  // Start from the view on screen: the look-around is now part of it, the idle sway is added again every frame.
  from.set(cam); from[0] -= sway[0]; from[3] -= sway[1]; from[4] -= sway[2]; look.fill(0);
  label();
};
shotCam(0, goal, aspect()); cam.set(goal); setShot(0); blend = 1;

// Render resolution follows the frame rate: shrink when slow, grow back carefully.
let scale = +(store.get('scale' + tierN) || 1), slow = 0, fast = 0, wait = 60, top = 1, patience = 120, tried = false; // top: highest scale worth trying; patience: calm checks before trying above it, doubled when a try fails
// How fast the screen itself runs: measured on a few frames without drawing, because it can be 50 Hz or capped at 30 FPS.
// It is measured again when frames get slow and, on a slow screen, now and then in case the cap is gone.
const gaps = new Float64Array(9), times = new Float64Array(256); let probe = 0, pace = 0, paceAt = -1e9, recheck = 120000, seen = 0;
const isSlow = () => seen > Math.max(18.5, pace * 1.12);
const setScale = v => { scale = v; slow = fast = 0; wait = 40; store.set('scale' + tierN, v); fit(); };
const cut = () => { top = Math.max(.5, scale * .95); setScale(Math.max(.5, scale * (seen > pace * 1.6 ? .8 : .9))); };
const measured = now => {
  const p = gaps.sort()[gaps.length >> 1]; recheck = Math.abs(p - pace) < pace * .1 ? Math.min(recheck * 2, 36e5) : 120000; pace = p; paceAt = now; slow = 0;
  if (isSlow() && scale > .5) { if (tried) patience = Math.min(patience * 2, 4000); tried = false; cut(); }
};
const fit = () => {
  const d = Math.min(devicePixelRatio || 1, 3), w = Math.max(1, Math.round(innerWidth * d)), h = Math.max(1, Math.round(innerHeight * d));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; probe = 0; }
  if (mali) {
    const key = w + 'x' + h; if (!shown.has(key) && shown.size > 3) { for (const s of shown.values()) s.tex.destroy(); shown.clear(); }
    if (!shown.has(key)) { const tex = device.createTexture({ size: [w, h], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC }); shown.set(key, { tex, view: tex.createView() }); }
    front = shown.get(key);
  }
  // Every size keeps its own set of targets on Mali, so only three steps are used there.
  const k = Math.min(1, Math.sqrt(tier.maxPix / (w * h))) * (!mali || scale === 1 ? scale : scale >= .75 ? .75 : .5); const rw = Math.max(2, Math.round(w * k / 2) * 2), rh = Math.max(2, Math.round(h * k / 2) * 2);
  R.resize(rw, rh); drawn = rw + 'x' + rh;
};
addEventListener('resize', () => { fit(); shotCam(shot, goal, aspect()); }); fit();

const ptr = new Map(); let pinch = 0;
canvas.addEventListener('pointerdown', e => { if (e.button) return; canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; });
canvas.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
  if (ptr.size === 1) { const k = goal[5] / innerHeight; look[3] = clamp(look[3] - dx * k, -.75 - goal[3], .75 - goal[3]); look[4] = clamp(look[4] + dy * k, -.28 - goal[4], .5 - goal[4]); }
  else if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) look[5] = clamp(look[5] + Math.log(d / pinch), -.25, .9); pinch = d; }
});
const lift = e => { ptr.delete(e.pointerId); pinch = 0; };
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift); canvas.addEventListener('lostpointercapture', lift);
canvas.addEventListener('wheel', e => { e.preventDefault(); look[5] = clamp(look[5] - e.deltaY * .001, -.25, .9); }, { passive: false });
const toggleUi = () => document.body.classList.toggle('clean');
$('prev').onclick = () => setShot(shot - 1); $('next').onclick = () => setShot(shot + 1); $('hide').onclick = toggleUi; $('show').onclick = toggleUi;
$('tier').textContent = `畫質：${tier.name}`;
// For bug reports: tap the FPS number to see the graphics chip and the size drawn, tap again for the name of the view.
$('fps').onclick = () => { const i = adapter.info || {}; if (info) return label(); info = true; $('name').textContent = [i.vendor, i.architecture, i.device, i.description, drawn].filter(Boolean).join(' '); };
$('tier').onclick = () => { store.set('tier', (tierN + 1) % 3); store.set('loading', '0'); location.reload(); };
addEventListener('keydown', e => { if (e.key === 'ArrowRight') setShot(shot + 1); else if (e.key === 'ArrowLeft') setShot(shot - 1); else if (e.key === 'h' || e.key === 'H') toggleUi(); else if (e.key >= '1' && e.key <= '6') setShot(+e.key - 1); });

let last = 0, time = 12, acc = 0, frames = 0, loaded = false;
const tick = now => {
  requestAnimationFrame(tick);
  const ms = now - last; last = now; if (ms > 1000 || ms <= 0) return; // over a second: the page was in the background
  if (probe > 0) {
    if (probe <= gaps.length) gaps[probe - 1] = ms;
    if (--probe === 0) measured(now);
    return;
  }
  const dt = Math.min(ms, 100) / 1000; time += dt;
  if (blend < 1) blend = Math.min(1, blend + dt / 2.2);
  const b = blend * blend * (3 - 2 * blend), e = 1 - Math.exp(-dt * 7);
  for (let i = 0; i < 3; i++) look[i] += (look[i + 3] - look[i]) * e;
  for (let i = 0; i < 7; i++) cam[i] = from[i] + (goal[i] - from[i]) * b;
  if (blend < 1) cam[1] = Math.max(cam[1], groundH(cam[0], cam[2]) + .4);
  cam[5] *= Math.exp(-look[2]);
  sway[0] = Math.sin(time * .13) * .05; sway[1] = Math.sin(time * .21) * .006; sway[2] = Math.sin(time * .17 + 1) * .004;
  cam[0] += sway[0]; cam[3] += look[0] + sway[1]; cam[4] += look[1] + sway[2]; cam[7] = time;
  if (mali) R.frame(front.view, cam, 1, present); else R.frame(ctx.getCurrentTexture().createView(), cam);
  if (!loaded) { loaded = true; store.set('loading', '0'); $('load').classList.add('gone'); document.body.classList.add('ready'); }

  acc += ms; times[Math.min(frames++, 255)] = ms;
  if (acc >= 500) {
    $('fps').textContent = `${Math.round(1000 * frames / acc)} FPS`;
    // Mean frame time without the slowest tenth, so that hitches do not count.
    const n = Math.min(frames, 256), keep = Math.max(1, n - Math.max(1, Math.round(n * .1))); times.subarray(0, n).sort(); seen = 0; for (let i = 0; i < keep; i++) seen += times[i] / keep;
    acc = frames = 0; if (wait > 0) { wait -= 20; return; }
    if (seen < pace * .9) pace = seen;
    if (isSlow()) { slow++; fast = 0; } else { slow = 0; fast++; }
    const age = now - paceAt;
    if (slow >= 2 && scale > .5 && age < 6000) cut();
    else if (slow >= 2 && (scale > .5 || age >= recheck) || pace > 18.5 && age >= recheck) probe = gaps.length + 3;
    else if (fast >= 24 && scale < top) setScale(Math.min(top, scale * 1.06));
    else if (fast >= patience) { tried = scale < 1; if (!tried) patience = 120; top = 1; }
  }
};
requestAnimationFrame(tick);
